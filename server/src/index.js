import crypto from 'node:crypto'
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
  return {
    ...row,
    subjects: parseJson(row.subjects, []),
    goals: parseJson(row.goals, []),
    formats: parseJson(row.formats, []),
    languages: parseJson(row.languages, []),
    schedule: parseJson(row.schedule, []),
    reviewsList: parseJson(row.reviews_list, []),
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
  const level = String(req.query.level || '')
  const format = String(req.query.format || '')
  const rows = all('SELECT * FROM tutors').map(mapTutor)
  const result = rows.filter((tutor) => {
    const searchable = [tutor.name, ...tutor.subjects, ...tutor.goals].join(' ').toLowerCase()
    return (!query || searchable.includes(query))
      && (!subject || tutor.subjects.includes(subject))
      && (!level || tutor.level === level)
      && (!format || tutor.formats.includes(format))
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
    time: z.string().min(1),
    format: z.enum(['Онлайн', 'Офлайн', 'Гибрид']),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Проверьте данные заявки.', details: parsed.error.flatten() })
  if (!get('SELECT id FROM tutors WHERE id = $id', { $id: parsed.data.tutorId })) {
    return res.status(404).json({ error: 'Преподаватель не найден.' })
  }

  const id = `TP-${crypto.randomInt(24000, 25000)}`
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
    $time: parsed.data.time,
    $format: parsed.data.format,
    $created: new Date().toISOString(),
  })
  res.status(201).json({ id, status: 'sent' })
})

app.get('/api/bookings', authenticate, (req, res) => {
  const rows = req.user.role === 'tutor'
    ? all('SELECT * FROM bookings WHERE tutor_id = $tutor ORDER BY created_at DESC', { $tutor: 'maria-smirnova' })
    : all('SELECT * FROM bookings WHERE student_id = $student ORDER BY created_at DESC', { $student: req.user.sub })
  res.json({ items: rows, total: rows.length })
})

app.patch('/api/bookings/:id/status', authenticate, requireRole('tutor'), (req, res) => {
  const schema = z.object({ status: z.enum(['confirmed', 'declined', 'completed']) })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Недопустимый статус заявки.' })
  const booking = get('SELECT * FROM bookings WHERE id = $id', { $id: req.params.id })
  if (!booking) return res.status(404).json({ error: 'Заявка не найдена.' })
  run('UPDATE bookings SET status = $status WHERE id = $id', { $status: parsed.data.status, $id: req.params.id })
  res.json({ id: req.params.id, status: parsed.data.status })
})

app.use((_req, res) => {
  res.status(404).json({ error: 'API-маршрут не найден.' })
})

app.listen(port, () => {
  console.log(`API started at http://localhost:${port}`)
})
