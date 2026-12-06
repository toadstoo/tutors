import crypto from 'node:crypto'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import express from 'express'
import cors from 'cors'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { all, get, run } from './db.js'
import { migrate } from './migrate.js'

const app = express()
const port = Number(process.env.PORT || 3001)
const jwtSecret = process.env.JWT_SECRET || 'course-demo-secret-change-in-production'

app.use(cors({ origin: true, credentials: true }))
app.use(express.json({ limit: '1mb' }))

migrate()

function parseJson(value, fallback) {
  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

function mapTutor(row) {
  const schedule = all('SELECT slot FROM slots WHERE tutor_id = $tutor AND is_available = 1 ORDER BY id', {
    $tutor: row.id,
  }).map((slot) => slot.slot)
  return {
    id: row.id,
    name: row.name,
    initials: row.initials,
    color: row.color,
    subject: row.subject,
    subjects: parseJson(row.subjects, []),
    goals: parseJson(row.goals, []),
    experience: row.experience,
    rating: row.rating,
    reviews: row.reviews,
    price: row.price,
    duration: row.duration,
    formats: parseJson(row.formats, []),
    level: row.level,
    languages: parseJson(row.languages, []),
    location: row.location,
    nextSlot: schedule[0] || row.next_slot,
    education: row.education,
    description: row.description,
    shortDescription: row.short_description,
    schedule,
    reviewsList: parseJson(row.reviews_list, []),
  }
}

function mapBooking(row) {
  return {
    id: row.id,
    tutorId: row.tutor_id,
    studentId: row.student_id,
    studentName: row.student_name,
    contact: row.contact,
    subject: row.subject,
    goal: row.goal,
    date: row.date,
    time: row.time,
    format: row.format,
    status: row.status,
    createdAt: row.created_at,
  }
}

function authenticate(req, res, next) {
  const authorization = req.headers.authorization || ''
  const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : ''
  if (!token) return res.status(401).json({ error: 'Требуется авторизация.' })
  try {
    req.user = jwt.verify(token, jwtSecret)
    return next()
  } catch {
    return res.status(401).json({ error: 'Недействительная сессия.' })
  }
}

function requireRole(role) {
  return (req, res, next) => {
    if (req.user?.role !== role) return res.status(403).json({ error: 'Недостаточно прав.' })
    return next()
  }
}

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

app.post('/api/auth/register', (req, res) => {
  const schema = z.object({
    name: z.string().trim().min(2),
    email: z.email(),
    password: z.string().min(6),
    role: z.enum(['student', 'tutor']),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Проверьте данные регистрации.', details: parsed.error.flatten() })

  const existing = get('SELECT id FROM users WHERE email = $email', { $email: parsed.data.email.toLowerCase() })
  if (existing) return res.status(409).json({ error: 'Пользователь с таким email уже существует.' })

  const id = crypto.randomUUID()
  const createdAt = new Date().toISOString()
  run(`INSERT INTO users (id,email,password_hash,name,role,created_at)
       VALUES ($id,$email,$hash,$name,$role,$created)`, {
    $id: id,
    $email: parsed.data.email.toLowerCase(),
    $hash: bcrypt.hashSync(parsed.data.password, 10),
    $name: parsed.data.name,
    $role: parsed.data.role,
    $created: createdAt,
  })

  const token = jwt.sign({ sub: id, role: parsed.data.role, name: parsed.data.name }, jwtSecret, { expiresIn: '7d' })
  return res.status(201).json({ token, user: { id, name: parsed.data.name, role: parsed.data.role } })
})

app.post('/api/auth/login', (req, res) => {
  const schema = z.object({
    email: z.email(),
    password: z.string().min(1),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Введите корректный email и пароль.' })

  const user = get('SELECT * FROM users WHERE email = $email', { $email: parsed.data.email.toLowerCase() })
  if (!user || !bcrypt.compareSync(parsed.data.password, user.password_hash)) {
    return res.status(401).json({ error: 'Неверный email или пароль.' })
  }

  const token = jwt.sign({ sub: user.id, role: user.role, name: user.name }, jwtSecret, { expiresIn: '7d' })
  return res.json({ token, user: { id: user.id, name: user.name, role: user.role } })
})

app.get('/api/tutors', (req, res) => {
  const query = String(req.query.q || '').trim().toLowerCase()
  const subject = String(req.query.subject || '')
  const goal = String(req.query.goal || '')
  const level = String(req.query.level || '')
  const format = String(req.query.format || '')
  const language = String(req.query.language || '')
  const budget = String(req.query.budget || '')
  const rating = Number(req.query.rating || 0)
  const experience = Number(req.query.experience || 0)
  const sort = String(req.query.sort || 'rating')
  const rows = all('SELECT * FROM tutors').map(mapTutor)
  const result = rows.filter((tutor) => {
    const searchable = [tutor.name, ...tutor.subjects, ...tutor.goals].join(' ').toLowerCase()
    return (!query || searchable.includes(query))
      && (!subject || tutor.subjects.includes(subject))
      && (!goal || tutor.goals.includes(goal))
      && (!level || tutor.level === level)
      && (!format || tutor.formats.includes(format))
      && (!language || tutor.languages.includes(language))
      && (!rating || tutor.rating >= rating)
      && (!experience || tutor.experience >= experience)
      && (!budget || (budget === 'under-1600' && tutor.price <= 1600)
        || (budget === 'under-2000' && tutor.price <= 2000)
        || (budget === 'over-2000' && tutor.price >= 2000))
  })
  result.sort((first, second) => {
    if (sort === 'price-asc') return first.price - second.price
    if (sort === 'price-desc') return second.price - first.price
    if (sort === 'experience') return second.experience - first.experience
    if (sort === 'reviews') return second.reviews - first.reviews
    return second.rating - first.rating
  })
  res.json({ items: result, total: result.length })
})

app.get('/api/tutors/:id', (req, res) => {
  const row = get('SELECT * FROM tutors WHERE id = $id', { $id: req.params.id })
  if (!row) return res.status(404).json({ error: 'Преподаватель не найден.' })
  res.json(mapTutor(row))
})

app.post('/api/bookings', authenticate, requireRole('student'), (req, res) => {
  const schema = z.object({
    tutorId: z.string().min(1),
    studentName: z.string().trim().min(2),
    contact: z.string().trim().min(5),
    subject: z.string().min(1),
    goal: z.string().trim().min(2),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    slot: z.string().min(1),
    format: z.enum(['Онлайн', 'Офлайн', 'Гибрид']),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Проверьте данные заявки.', details: parsed.error.flatten() })
  if (!get('SELECT id FROM tutors WHERE id = $id', { $id: parsed.data.tutorId })) {
    return res.status(404).json({ error: 'Преподаватель не найден.' })
  }
  const slot = get('SELECT id FROM slots WHERE tutor_id = $tutor AND slot = $slot AND is_available = 1', {
    $tutor: parsed.data.tutorId,
    $slot: parsed.data.slot,
  })
  if (!slot) return res.status(409).json({ error: 'Это время уже занято. Выберите другой свободный слот.' })

  const id = `TP-${Date.now()}-${crypto.randomInt(100, 999)}`
  run(`INSERT INTO bookings
    (id,tutor_id,student_id,student_name,contact,subject,goal,date,time,format,status,created_at)
    VALUES ($id,$tutor,$student,$name,$contact,$subject,$goal,$date,$time,$format,'sent',$created)`, {
    $id: id,
    $tutor: parsed.data.tutorId,
    $student: req.user.sub,
    $name: parsed.data.studentName,
    $contact: parsed.data.contact,
    $subject: parsed.data.subject,
    $goal: parsed.data.goal,
    $date: parsed.data.date,
    $time: parsed.data.slot,
    $format: parsed.data.format,
    $created: new Date().toISOString(),
  })
  run('UPDATE slots SET is_available = 0 WHERE id = $id', { $id: slot.id })
  res.status(201).json({ id, status: 'sent' })
})

app.get('/api/bookings', authenticate, (req, res) => {
  let rows
  if (req.user.role === 'tutor') {
    const account = get('SELECT tutor_id FROM tutor_accounts WHERE user_id = $user', { $user: req.user.sub })
    if (!account) return res.status(403).json({ error: 'К аккаунту не привязан профиль преподавателя.' })
    rows = all('SELECT * FROM bookings WHERE tutor_id = $tutor ORDER BY created_at DESC', { $tutor: account.tutor_id })
  } else {
    rows = all('SELECT * FROM bookings WHERE student_id = $student ORDER BY created_at DESC', { $student: req.user.sub })
  }
  res.json({ items: rows.map(mapBooking), total: rows.length })
})

app.patch('/api/bookings/:id/status', authenticate, requireRole('tutor'), (req, res) => {
  const schema = z.object({ status: z.enum(['confirmed', 'declined', 'completed']) })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Недопустимый статус заявки.' })
  const booking = get('SELECT * FROM bookings WHERE id = $id', { $id: req.params.id })
  if (!booking) return res.status(404).json({ error: 'Заявка не найдена.' })
  const account = get('SELECT tutor_id FROM tutor_accounts WHERE user_id = $user', { $user: req.user.sub })
  if (!account || account.tutor_id !== booking.tutor_id) return res.status(403).json({ error: 'Эта заявка принадлежит другому преподавателю.' })
  const allowedTransitions = {
    sent: ['confirmed', 'declined'],
    confirmed: ['completed'],
  }
  if (!allowedTransitions[booking.status]?.includes(parsed.data.status)) {
    return res.status(409).json({ error: `Нельзя изменить статус «${booking.status}» на «${parsed.data.status}».` })
  }
  run('UPDATE bookings SET status = $status WHERE id = $id', { $status: parsed.data.status, $id: req.params.id })
  if (parsed.data.status === 'declined') {
    run('UPDATE slots SET is_available = 1 WHERE tutor_id = $tutor AND slot = $slot', {
      $tutor: booking.tutor_id,
      $slot: booking.time,
    })
  }
  res.json({ id: req.params.id, status: parsed.data.status })
})

app.use((_req, res) => {
  res.status(404).json({ error: 'API-маршрут не найден.' })
})

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  app.listen(port, () => {
    console.log(`API started at http://localhost:${port}`)
  })
}

export { app }
