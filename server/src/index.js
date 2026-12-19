import 'dotenv/config'
import crypto from 'node:crypto'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import express from 'express'
import cors from 'cors'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { all, get, run, transaction } from './db.js'
import { migrate } from './migrate.js'

const app = express()
const port = Number(process.env.PORT || 3001)
if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32)) {
  throw new Error('Set JWT_SECRET to a value of at least 32 characters in production.')
}
const jwtSecret = process.env.JWT_SECRET || 'local-development-secret-do-not-use-in-production'

app.use(cors({ origin: true, credentials: true }))
app.use(express.json({ limit: '1mb' }))

function parseJson(value, fallback) {
  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

async function mapTutor(row) {
  const schedule = (await all('SELECT slot FROM slots WHERE tutor_id = $tutor AND is_available = TRUE AND is_listed = TRUE ORDER BY id', {
    $tutor: row.id,
  })).map((slot) => slot.slot)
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
    isPublished: Boolean(row.is_published),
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

function parseLocalDate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const [, yearText, monthText, dayText] = match
  const year = Number(yearText)
  const month = Number(monthText)
  const day = Number(dayText)
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null
  date.setHours(0, 0, 0, 0)
  return date
}

function isValidTime(value) {
  const match = /^(\d{2}):(\d{2})$/.exec(value)
  return Boolean(match && Number(match[1]) <= 23 && Number(match[2]) <= 59)
}

function isPastDate(date) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return date < today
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

app.get('/api/health', async (_req, res) => {
  await get('SELECT 1 AS connected')
  res.json({ status: 'ok', timestamp: new Date().toISOString() })
})

app.post('/api/auth/register', async (req, res) => {
  const schema = z.object({
    name: z.string().trim().min(2),
    email: z.email(),
    password: z.string().min(6),
    role: z.enum(['student', 'tutor']),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Проверьте данные регистрации.', details: parsed.error.flatten() })

  const id = crypto.randomUUID()
  const createdAt = new Date().toISOString()
  const createdUser = await transaction(async (db) => {
    const user = await db.get(`INSERT INTO users (id,email,password_hash,name,role,created_at)
      VALUES ($id,$email,$hash,$name,$role,$created) ON CONFLICT (email) DO NOTHING RETURNING id`, {
      $id: id,
      $email: parsed.data.email.toLowerCase(),
      $hash: bcrypt.hashSync(parsed.data.password, 10),
      $name: parsed.data.name,
      $role: parsed.data.role,
      $created: createdAt,
    })
    if (!user || user.id !== id) return null

    if (parsed.data.role === 'tutor') {
      const tutorId = `tutor-${id}`
      const initials = parsed.data.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toLocaleUpperCase('ru')
      await db.run(`INSERT INTO tutors (
        id,name,initials,color,subject,subjects,goals,experience,rating,reviews,price,duration,
        formats,level,languages,location,next_slot,education,description,short_description,schedule,reviews_list,is_published
      ) VALUES (
        $id,$name,$initials,'mint','','[]','[]',0,0,0,500,60,
        '["Онлайн"]','Школьники','["Русский"]','Россия','','','','','[]','[]',FALSE
      )`, {
        $id: tutorId,
        $name: parsed.data.name,
        $initials: initials,
      })
      await db.run('INSERT INTO tutor_accounts (user_id,tutor_id) VALUES ($user,$tutor)', {
        $user: id,
        $tutor: tutorId,
      })
    }

    return user
  })

  if (!createdUser) return res.status(409).json({ error: 'Пользователь с таким email уже существует.' })

  const token = jwt.sign({ sub: id, role: parsed.data.role, name: parsed.data.name }, jwtSecret, { expiresIn: '7d' })
  return res.status(201).json({ token, user: { id, name: parsed.data.name, role: parsed.data.role } })
})

app.post('/api/auth/login', async (req, res) => {
  const schema = z.object({
    email: z.email(),
    password: z.string().min(1),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Введите корректный email и пароль.' })

  const user = await get('SELECT * FROM users WHERE email = $email', { $email: parsed.data.email.toLowerCase() })
  if (!user || !bcrypt.compareSync(parsed.data.password, user.password_hash)) {
    return res.status(401).json({ error: 'Неверный email или пароль.' })
  }

  const token = jwt.sign({ sub: user.id, role: user.role, name: user.name }, jwtSecret, { expiresIn: '7d' })
  return res.json({ token, user: { id: user.id, name: user.name, role: user.role } })
})

app.get('/api/users/me', authenticate, async (req, res) => {
  const user = await get('SELECT id,email,name,role,contact,preference FROM users WHERE id = $id', {
    $id: req.user.sub,
  })
  if (!user) return res.status(404).json({ error: 'Пользователь не найден.' })
  res.json(user)
})

app.put('/api/users/me', authenticate, async (req, res) => {
  const schema = z.object({
    name: z.string().trim().min(2),
    contact: z.string().trim().max(200),
    preference: z.enum(['Онлайн', 'Офлайн', 'Гибрид']),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Проверьте данные профиля.', details: parsed.error.flatten() })
  await run('UPDATE users SET name=$name,contact=$contact,preference=$preference WHERE id=$id', {
    $name: parsed.data.name,
    $contact: parsed.data.contact,
    $preference: parsed.data.preference,
    $id: req.user.sub,
  })
  const user = await get('SELECT id,email,name,role,contact,preference FROM users WHERE id = $id', {
    $id: req.user.sub,
  })
  res.json(user)
})

app.get('/api/goals', async (_req, res) => {
  const items = await all('SELECT slug, title, subject FROM learning_goals ORDER BY sort_order')
  res.json({ items })
})

app.get('/api/tutors', async (req, res) => {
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
  const rows = await all('SELECT * FROM tutors WHERE is_published = TRUE')
  const tutorsWithSchedule = await Promise.all(rows.map(mapTutor))
  const result = tutorsWithSchedule.filter((tutor) => {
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

app.get('/api/tutors/mine', authenticate, requireRole('tutor'), async (req, res) => {
  const account = await get('SELECT tutor_id FROM tutor_accounts WHERE user_id = $user', { $user: req.user.sub })
  if (!account) return res.status(404).json({ error: 'К аккаунту не привязан профиль преподавателя.' })
  const tutor = await get('SELECT * FROM tutors WHERE id = $id', { $id: account.tutor_id })
  if (!tutor) return res.status(404).json({ error: 'Профиль преподавателя не найден.' })
  const slots = (await all('SELECT id, slot, is_available, is_listed FROM slots WHERE tutor_id = $tutor AND is_listed = TRUE ORDER BY id', {
    $tutor: account.tutor_id,
  })).map((slot) => ({
    id: slot.id,
    slot: slot.slot,
    available: Boolean(slot.is_available),
  }))
  res.json({ ...(await mapTutor(tutor)), slots })
})

app.put('/api/tutors/mine', authenticate, requireRole('tutor'), async (req, res) => {
  const schema = z.object({
    name: z.string().trim().min(2),
    description: z.string().trim().min(20),
    subjects: z.array(z.string().trim().min(1)).min(1),
    goals: z.array(z.string().trim().min(1)).min(1),
    education: z.string().trim().min(2),
    experience: z.number().int().min(0).max(80),
    price: z.number().int().min(500).max(100000),
    duration: z.union([z.literal(45), z.literal(60)]),
    format: z.enum(['Онлайн', 'Офлайн', 'Гибрид']),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Проверьте данные профиля.', details: parsed.error.flatten() })
  const account = await get('SELECT tutor_id FROM tutor_accounts WHERE user_id = $user', { $user: req.user.sub })
  if (!account) return res.status(404).json({ error: 'К аккаунту не привязан профиль преподавателя.' })
  const initials = parsed.data.name.split(/\s+/).slice(0, 2).map((part) => part[0]).join('').toLocaleUpperCase('ru')
  await run(`UPDATE tutors SET
    name=$name, initials=$initials, subject=$subject, subjects=$subjects, goals=$goals,
    description=$description, short_description=$description, education=$education,
    experience=$experience, price=$price, duration=$duration, formats=$formats, is_published=TRUE
    WHERE id=$id`, {
    $name: parsed.data.name,
    $initials: initials,
    $subject: parsed.data.subjects[0],
    $subjects: JSON.stringify(parsed.data.subjects),
    $goals: JSON.stringify(parsed.data.goals),
    $description: parsed.data.description,
    $education: parsed.data.education,
    $experience: parsed.data.experience,
    $price: parsed.data.price,
    $duration: parsed.data.duration,
    $formats: JSON.stringify([parsed.data.format]),
    $id: account.tutor_id,
  })
  res.json(await mapTutor(await get('SELECT * FROM tutors WHERE id = $id', { $id: account.tutor_id })))
})

app.post('/api/tutors/mine/slots', authenticate, requireRole('tutor'), async (req, res) => {
  const schema = z.object({
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    time: z.string().regex(/^\d{2}:\d{2}$/),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Укажите корректные дату и время.' })
  const requestedDate = parseLocalDate(parsed.data.date)
  if (!requestedDate || isPastDate(requestedDate) || !isValidTime(parsed.data.time)) {
    return res.status(400).json({ error: 'Укажите корректные дату и время, не относящиеся к прошлому.' })
  }
  const account = await get('SELECT tutor_id FROM tutor_accounts WHERE user_id = $user', { $user: req.user.sub })
  if (!account) return res.status(404).json({ error: 'К аккаунту не привязан профиль преподавателя.' })
  const slot = `${parsed.data.date}, ${parsed.data.time}`
  const existing = await get(`INSERT INTO slots (id,tutor_id,slot,is_available,is_listed)
    VALUES ($id,$tutor,$slot,TRUE,TRUE)
    ON CONFLICT (tutor_id,slot) DO UPDATE SET is_listed=TRUE
    WHERE slots.is_available=TRUE
    RETURNING id, is_available`, {
    $id: `slot-${crypto.randomUUID()}`,
    $tutor: account.tutor_id,
    $slot: slot,
  })
  if (!existing) return res.status(409).json({ error: 'Этот слот уже зарезервирован.' })
  res.status(201).json({ slot, available: true })
})

app.delete('/api/tutors/mine/slots/:slotId', authenticate, requireRole('tutor'), async (req, res) => {
  const account = await get('SELECT tutor_id FROM tutor_accounts WHERE user_id = $user', { $user: req.user.sub })
  if (!account) return res.status(404).json({ error: 'К аккаунту не привязан профиль преподавателя.' })
  const removalResult = await transaction(async (db) => {
    const slot = await db.get(`SELECT * FROM slots
      WHERE id = $id AND tutor_id = $tutor AND is_listed = TRUE
      FOR UPDATE`, {
      $id: req.params.slotId,
      $tutor: account.tutor_id,
    })
    if (!slot) return 'not-found'
    if (!slot.is_available) return 'unavailable'
    if (await db.get('SELECT id FROM bookings WHERE slot_id = $slot AND status = $status LIMIT 1', {
      $slot: slot.id,
      $status: 'sent',
    })) {
      return 'pending-bookings'
    }
    await db.run('UPDATE slots SET is_listed = FALSE WHERE id = $id', { $id: slot.id })
    return 'removed'
  })
  if (removalResult === 'not-found') return res.status(404).json({ error: 'Свободный слот не найден.' })
  if (removalResult === 'unavailable') {
    return res.status(409).json({ error: 'Нельзя удалить слот, на который отправлена или подтверждена заявка.' })
  }
  if (removalResult === 'pending-bookings') {
    return res.status(409).json({ error: 'Сначала обработайте заявки на это время.' })
  }
  res.status(204).end()
})

app.get('/api/tutors/:id', async (req, res) => {
  const row = await get('SELECT * FROM tutors WHERE id = $id', { $id: req.params.id })
  if (!row || !row.is_published) return res.status(404).json({ error: 'Преподаватель не найден.' })
  res.json(await mapTutor(row))
})

app.get('/api/favorites', authenticate, requireRole('student'), async (req, res) => {
  const rows = await all('SELECT tutor_id FROM favorites WHERE student_id = $student ORDER BY tutor_id', {
    $student: req.user.sub,
  })
  res.json({ items: rows.map((row) => row.tutor_id), total: rows.length })
})

app.put('/api/favorites/:tutorId', authenticate, requireRole('student'), async (req, res) => {
  if (!await get('SELECT id FROM tutors WHERE id = $id AND is_published = TRUE', { $id: req.params.tutorId })) {
    return res.status(404).json({ error: 'Преподаватель не найден.' })
  }
  await run(`INSERT INTO favorites (student_id,tutor_id) VALUES ($student,$tutor)
    ON CONFLICT (student_id,tutor_id) DO NOTHING`, {
    $student: req.user.sub,
    $tutor: req.params.tutorId,
  })
  res.status(204).end()
})

app.delete('/api/favorites/:tutorId', authenticate, requireRole('student'), async (req, res) => {
  await run('DELETE FROM favorites WHERE student_id = $student AND tutor_id = $tutor', {
    $student: req.user.sub,
    $tutor: req.params.tutorId,
  })
  res.status(204).end()
})

app.get('/api/reviews/mine', authenticate, requireRole('student'), async (req, res) => {
  const items = (await all('SELECT id,booking_id,tutor_id,rating,text,status,created_at FROM reviews WHERE student_id = $student ORDER BY created_at DESC', {
    $student: req.user.sub,
  })).map((row) => ({
    id: row.id,
    bookingId: row.booking_id,
    tutorId: row.tutor_id,
    rating: row.rating,
    text: row.text,
    status: row.status,
    createdAt: row.created_at,
  }))
  res.json({ items, total: items.length })
})

app.post('/api/reviews', authenticate, requireRole('student'), async (req, res) => {
  const schema = z.object({
    bookingId: z.string().min(1),
    rating: z.number().int().min(1).max(5),
    text: z.string().trim().min(3).max(2000),
  })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Укажите оценку от 1 до 5 и текст отзыва от 3 до 2000 символов.' })

  const booking = await get('SELECT id,tutor_id FROM bookings WHERE id = $id AND student_id = $student AND status = $status', {
    $id: parsed.data.bookingId,
    $student: req.user.sub,
    $status: 'completed',
  })
  if (!booking) return res.status(409).json({ error: 'Оставить отзыв можно только о завершённом занятии.' })
  if (await get('SELECT id FROM reviews WHERE booking_id = $booking', { $booking: booking.id })) {
    return res.status(409).json({ error: 'Для этого занятия отзыв уже отправлен.' })
  }

  const review = {
    id: crypto.randomUUID(),
    bookingId: booking.id,
    tutorId: booking.tutor_id,
    rating: parsed.data.rating,
    text: parsed.data.text,
    status: 'pending',
    createdAt: new Date().toISOString(),
  }
  const savedReview = await get(`INSERT INTO reviews (id,booking_id,student_id,tutor_id,rating,text,status,created_at)
       VALUES ($id,$booking,$student,$tutor,$rating,$text,$status,$created)
       ON CONFLICT (booking_id) DO NOTHING RETURNING id`, {
    $id: review.id,
    $booking: review.bookingId,
    $student: req.user.sub,
    $tutor: review.tutorId,
    $rating: review.rating,
    $text: review.text,
    $status: review.status,
    $created: review.createdAt,
  })
  if (!savedReview || savedReview.id !== review.id) return res.status(409).json({ error: 'Для этого занятия отзыв уже отправлен.' })
  res.status(201).json(review)
})

app.get('/api/goals/mine', authenticate, requireRole('student'), async (req, res) => {
  const items = (await all('SELECT id,goal,created_at FROM student_goals WHERE student_id = $student ORDER BY created_at', {
    $student: req.user.sub,
  })).map((row) => ({ id: row.id, goal: row.goal, createdAt: row.created_at }))
  res.json({ items, total: items.length })
})

app.post('/api/goals', authenticate, requireRole('student'), async (req, res) => {
  const parsed = z.object({ goal: z.string().trim().min(2).max(120) }).safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Цель должна содержать от 2 до 120 символов.' })

  const goal = {
    id: crypto.randomUUID(),
    goal: parsed.data.goal,
    createdAt: new Date().toISOString(),
  }
  const savedGoal = await get(`INSERT INTO student_goals (id,student_id,goal,created_at)
    VALUES ($id,$student,$goal,$created) ON CONFLICT (student_id,goal) DO NOTHING RETURNING id`, {
    $id: goal.id,
    $student: req.user.sub,
    $goal: goal.goal,
    $created: goal.createdAt,
  })
  if (!savedGoal || savedGoal.id !== goal.id) return res.status(409).json({ error: 'Такая цель уже сохранена.' })
  res.status(201).json(goal)
})

app.delete('/api/goals/:id', authenticate, requireRole('student'), async (req, res) => {
  const goal = await get('SELECT id FROM student_goals WHERE id = $id AND student_id = $student', {
    $id: req.params.id,
    $student: req.user.sub,
  })
  if (!goal) return res.status(404).json({ error: 'Сохранённая цель не найдена.' })
  await run('DELETE FROM student_goals WHERE id = $id', { $id: goal.id })
  res.status(204).end()
})

app.post('/api/bookings', authenticate, requireRole('student'), async (req, res) => {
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
  const bookingDate = parseLocalDate(parsed.data.date)
  if (!bookingDate || isPastDate(bookingDate)) return res.status(400).json({ error: 'Укажите корректную будущую дату занятия.' })
  if (!await get('SELECT id FROM tutors WHERE id = $id AND is_published = TRUE', { $id: parsed.data.tutorId })) {
    return res.status(404).json({ error: 'Преподаватель не найден.' })
  }

  const id = `TP-${Date.now()}-${crypto.randomInt(100, 999)}`
  const bookingResult = await transaction(async (db) => {
    const slot = await db.get(`SELECT id FROM slots
      WHERE tutor_id=$tutor AND slot=$slot AND is_available=TRUE AND is_listed=TRUE
      FOR UPDATE`, {
      $tutor: parsed.data.tutorId,
      $slot: parsed.data.slot,
    })
    if (!slot) return 'unavailable'
    if (await db.get(`SELECT id FROM bookings
      WHERE slot_id=$slot AND student_id=$student AND status IN ('sent', 'confirmed', 'completed')
      LIMIT 1`, {
      $slot: slot.id,
      $student: req.user.sub,
    })) {
      return 'duplicate'
    }

    await db.run(`INSERT INTO bookings
      (id,tutor_id,slot_id,student_id,student_name,contact,subject,goal,date,time,format,status,created_at)
      VALUES ($id,$tutor,$slot,$student,$name,$contact,$subject,$goal,$date,$time,$format,'sent',$created)`, {
      $id: id,
      $tutor: parsed.data.tutorId,
      $slot: slot.id,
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
    return 'created'
  })
  if (bookingResult === 'unavailable') {
    return res.status(409).json({ error: 'Это время уже занято. Выберите другой свободный слот.' })
  }
  if (bookingResult === 'duplicate') {
    return res.status(409).json({ error: 'У вас уже есть активная заявка на это время.' })
  }
  res.status(201).json({ id, status: 'sent' })
})

app.get('/api/bookings', authenticate, async (req, res) => {
  let rows
  if (req.user.role === 'tutor') {
    const account = await get('SELECT tutor_id FROM tutor_accounts WHERE user_id = $user', { $user: req.user.sub })
    if (!account) return res.status(403).json({ error: 'К аккаунту не привязан профиль преподавателя.' })
    rows = await all('SELECT * FROM bookings WHERE tutor_id = $tutor ORDER BY created_at DESC', { $tutor: account.tutor_id })
  } else {
    rows = await all('SELECT * FROM bookings WHERE student_id = $student ORDER BY created_at DESC', { $student: req.user.sub })
  }
  res.json({ items: rows.map(mapBooking), total: rows.length })
})

app.patch('/api/bookings/:id/status', authenticate, requireRole('tutor'), async (req, res) => {
  const schema = z.object({ status: z.enum(['confirmed', 'declined', 'completed']) })
  const parsed = schema.safeParse(req.body)
  if (!parsed.success) return res.status(400).json({ error: 'Недопустимый статус заявки.' })
  const booking = await get('SELECT * FROM bookings WHERE id = $id', { $id: req.params.id })
  if (!booking) return res.status(404).json({ error: 'Заявка не найдена.' })
  const account = await get('SELECT tutor_id FROM tutor_accounts WHERE user_id = $user', { $user: req.user.sub })
  if (!account || account.tutor_id !== booking.tutor_id) return res.status(403).json({ error: 'Эта заявка принадлежит другому преподавателю.' })
  const allowedTransitions = {
    sent: ['confirmed', 'declined'],
    confirmed: ['completed'],
  }
  if (!allowedTransitions[booking.status]?.includes(parsed.data.status)) {
    return res.status(409).json({ error: `Нельзя изменить статус «${booking.status}» на «${parsed.data.status}».` })
  }
  const updated = await transaction(async (db) => {
    const current = await db.get(`SELECT id, tutor_id, slot_id, status FROM bookings
      WHERE id=$id AND tutor_id=$tutor FOR UPDATE`, {
      $id: req.params.id,
      $tutor: account.tutor_id,
    })
    if (!current || !allowedTransitions[current.status]?.includes(parsed.data.status)) return 'status-conflict'

    if (parsed.data.status === 'confirmed') {
      const reservedSlot = await db.get(`UPDATE slots SET is_available=FALSE
        WHERE id=$slot AND tutor_id=$tutor AND is_available=TRUE AND is_listed=TRUE
        RETURNING id`, {
        $slot: current.slot_id,
        $tutor: account.tutor_id,
      })
      if (!reservedSlot) return 'slot-unavailable'
    }

    await db.run('UPDATE bookings SET status=$status WHERE id=$id AND status=$previous', {
      $status: parsed.data.status,
      $id: req.params.id,
      $previous: current.status,
    })
    return 'updated'
  })
  if (updated === 'slot-unavailable') {
    return res.status(409).json({ error: 'Это время уже подтверждено по другой заявке или удалено из расписания.' })
  }
  if (updated !== 'updated') return res.status(409).json({ error: 'Статус заявки уже изменился. Обновите страницу.' })
  res.json({ id: req.params.id, status: parsed.data.status })
})

if (process.env.NODE_ENV === 'production') {
  const distDir = path.resolve(process.cwd(), 'dist')
  app.use(express.static(distDir))
  app.use((req, res, next) => {
    if (req.method === 'GET' && !req.path.startsWith('/api/')) {
      return res.sendFile(path.join(distDir, 'index.html'))
    }
    return next()
  })
}

app.use((_req, res) => {
  res.status(404).json({ error: 'API-маршрут не найден.' })
})

await migrate()

if (process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url) {
  app.listen(port, () => {
    console.log(`API started at http://localhost:${port}`)
  })
}

export { app }
