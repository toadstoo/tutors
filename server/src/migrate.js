import { get, run } from './db.js'
import bcrypt from 'bcryptjs'

export function migrate() {
  run(`CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('student', 'tutor')),
    created_at TEXT NOT NULL
  )`)
  run(`CREATE TABLE IF NOT EXISTS tutors (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    initials TEXT NOT NULL,
    color TEXT NOT NULL,
    subject TEXT NOT NULL,
    subjects TEXT NOT NULL,
    goals TEXT NOT NULL,
    experience INTEGER NOT NULL,
    rating REAL NOT NULL,
    reviews INTEGER NOT NULL,
    price INTEGER NOT NULL,
    duration INTEGER NOT NULL,
    formats TEXT NOT NULL,
    level TEXT NOT NULL,
    languages TEXT NOT NULL,
    location TEXT NOT NULL,
    next_slot TEXT NOT NULL,
    education TEXT NOT NULL,
    description TEXT NOT NULL,
    short_description TEXT NOT NULL,
    schedule TEXT NOT NULL,
    reviews_list TEXT NOT NULL
  )`)
  run(`CREATE TABLE IF NOT EXISTS slots (
    id TEXT PRIMARY KEY,
    tutor_id TEXT NOT NULL,
    slot TEXT NOT NULL,
    is_available INTEGER NOT NULL DEFAULT 1,
    UNIQUE(tutor_id, slot)
  )`)
  run(`CREATE TABLE IF NOT EXISTS bookings (
    id TEXT PRIMARY KEY,
    tutor_id TEXT NOT NULL,
    student_id TEXT,
    student_name TEXT NOT NULL,
    contact TEXT,
    subject TEXT NOT NULL,
    goal TEXT NOT NULL,
    date TEXT NOT NULL,
    time TEXT NOT NULL,
    format TEXT NOT NULL,
    status TEXT NOT NULL CHECK(status IN ('sent', 'confirmed', 'declined', 'expired', 'completed')),
    created_at TEXT NOT NULL
  )`)
  run(`CREATE TABLE IF NOT EXISTS favorites (
    student_id TEXT NOT NULL,
    tutor_id TEXT NOT NULL,
    PRIMARY KEY(student_id, tutor_id)
  )`)
  run(`CREATE TABLE IF NOT EXISTS reviews (
    id TEXT PRIMARY KEY,
    booking_id TEXT NOT NULL,
    student_id TEXT,
    tutor_id TEXT NOT NULL,
    rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
    text TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL
  )`)

  seedDemoData()
}

function seedDemoData() {
  if (get('SELECT id FROM tutors LIMIT 1')) return

  const tutorRows = [
    ['maria-smirnova', 'Мария Смирнова', 'МС', 'lavender', 'Математика', '["Математика","Алгебра","Геометрия"]', '["Подготовка к ЕГЭ","Повышение успеваемости","Олимпиадная математика"]', 8, 4.98, 124, 1800, 60, '["Онлайн","Офлайн"]', 'Школьники', '["Русский"]', 'Москва', 'Сегодня, 18:30', 'МГУ им. М. В. Ломоносова, механико-математический факультет', 'Помогаю подружиться с математикой и поступить туда, куда действительно хочется.', 'Объясняю сложное простым языком. Готовлю к ЕГЭ на 80+ баллов.', '["Сегодня, 18:30","Завтра, 16:00","Ср, 19:00"]', '[]'],
  ]

  const insertTutor = `INSERT INTO tutors VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  tutorRows.forEach((row) => run(insertTutor, row))

  run(`INSERT OR IGNORE INTO slots (id, tutor_id, slot, is_available) VALUES ($id, $tutor, $slot, 1)`, {
    $id: 'slot-maria-1',
    $tutor: 'maria-smirnova',
    $slot: 'Сегодня, 18:30',
  })
  run(`INSERT OR IGNORE INTO slots (id, tutor_id, slot, is_available) VALUES ($id, $tutor, $slot, 1)`, {
    $id: 'slot-maria-2',
    $tutor: 'maria-smirnova',
    $slot: 'Завтра, 16:00',
  })

  const passwordHash = bcrypt.hashSync('demo1234', 10)
  run(`INSERT OR IGNORE INTO users (id,email,password_hash,name,role,created_at) VALUES ($id,$email,$hash,$name,$role,$created)`, {
    $id: 'student-demo',
    $email: 'student@example.com',
    $hash: passwordHash,
    $name: 'Александра',
    $role: 'student',
    $created: new Date().toISOString(),
  })
  run(`INSERT OR IGNORE INTO users (id,email,password_hash,name,role,created_at) VALUES ($id,$email,$hash,$name,$role,$created)`, {
    $id: 'tutor-demo',
    $email: 'tutor@example.com',
    $hash: passwordHash,
    $name: 'Мария Смирнова',
    $role: 'tutor',
    $created: new Date().toISOString(),
  })
}
