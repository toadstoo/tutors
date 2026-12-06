import { all, run } from './db.js'
import bcrypt from 'bcryptjs'
import { tutors } from '../../src/data/tutors.js'

export function migrate() {
  run(`CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE NOT NULL,
    password_hash TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL CHECK(role IN ('student', 'tutor')),
    contact TEXT NOT NULL DEFAULT '',
    preference TEXT NOT NULL DEFAULT 'Онлайн',
    created_at TEXT NOT NULL
  )`)
  const userColumns = all('PRAGMA table_info(users)').map((column) => column.name)
  if (!userColumns.includes('contact')) run("ALTER TABLE users ADD COLUMN contact TEXT NOT NULL DEFAULT ''")
  if (!userColumns.includes('preference')) run("ALTER TABLE users ADD COLUMN preference TEXT NOT NULL DEFAULT 'Онлайн'")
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
    reviews_list TEXT NOT NULL,
    is_published INTEGER NOT NULL DEFAULT 1
  )`)
  if (!all('PRAGMA table_info(tutors)').some((column) => column.name === 'is_published')) {
    run('ALTER TABLE tutors ADD COLUMN is_published INTEGER NOT NULL DEFAULT 1')
  }
  run(`CREATE TABLE IF NOT EXISTS slots (
    id TEXT PRIMARY KEY,
    tutor_id TEXT NOT NULL,
    slot TEXT NOT NULL,
    is_available INTEGER NOT NULL DEFAULT 1,
    UNIQUE(tutor_id, slot)
  )`)
  if (!all('PRAGMA table_info(slots)').some((column) => column.name === 'is_listed')) {
    run('ALTER TABLE slots ADD COLUMN is_listed INTEGER NOT NULL DEFAULT 1')
  }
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
  run(`CREATE TABLE IF NOT EXISTS tutor_accounts (
    user_id TEXT PRIMARY KEY,
    tutor_id TEXT NOT NULL UNIQUE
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
  run('CREATE UNIQUE INDEX IF NOT EXISTS idx_reviews_booking_id ON reviews(booking_id)')
  run(`CREATE TABLE IF NOT EXISTS student_goals (
    id TEXT PRIMARY KEY,
    student_id TEXT NOT NULL,
    goal TEXT NOT NULL,
    created_at TEXT NOT NULL,
    UNIQUE(student_id, goal)
  )`)

  seedDemoData()
}

function seedDemoData() {
  for (const tutor of tutors) {
    run(`INSERT OR IGNORE INTO tutors (
      id,name,initials,color,subject,subjects,goals,experience,rating,reviews,price,duration,
      formats,level,languages,location,next_slot,education,description,short_description,schedule,reviews_list
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, [
      tutor.id,
      tutor.name,
      tutor.initials,
      tutor.color,
      tutor.subject,
      JSON.stringify(tutor.subjects),
      JSON.stringify(tutor.goals),
      tutor.experience,
      tutor.rating,
      tutor.reviews,
      tutor.price,
      tutor.duration,
      JSON.stringify(tutor.formats),
      tutor.level,
      JSON.stringify(tutor.languages),
      tutor.location,
      tutor.nextSlot,
      tutor.education,
      tutor.description,
      tutor.shortDescription,
      JSON.stringify(tutor.schedule),
      JSON.stringify(tutor.reviewsList),
    ])

    tutor.schedule.forEach((slot, index) => {
      run(`INSERT OR IGNORE INTO slots (id, tutor_id, slot, is_available) VALUES ($id, $tutor, $slot, 1)`, {
        $id: `slot-${tutor.id}-${index + 1}`,
        $tutor: tutor.id,
        $slot: slot,
      })
    })
  }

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
  run('INSERT OR IGNORE INTO tutor_accounts (user_id, tutor_id) VALUES ($user, $tutor)', {
    $user: 'tutor-demo',
    $tutor: 'maria-smirnova',
  })
}
