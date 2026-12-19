import { transaction } from './db.js'

const learningGoals = [
  { slug: 'ege', title: 'Подготовка к ЕГЭ', subject: 'Математика', sortOrder: 1 },
  { slug: 'english', title: 'Разговорный английский', subject: 'Английский язык', sortOrder: 2 },
  { slug: 'progress', title: 'Повышение успеваемости', subject: 'Школьные предметы', sortOrder: 3 },
  { slug: 'olympiad', title: 'Олимпиадная подготовка', subject: 'Математика', sortOrder: 4 },
]

export async function migrate() {
  await transaction(async (db) => {
    await db.run(`CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('student', 'tutor')),
      contact TEXT NOT NULL DEFAULT '',
      preference TEXT NOT NULL DEFAULT 'Онлайн',
      created_at TEXT NOT NULL
    )`)

    await db.run(`CREATE TABLE IF NOT EXISTS tutors (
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
      is_published BOOLEAN NOT NULL DEFAULT TRUE
    )`)

    await db.run(`CREATE TABLE IF NOT EXISTS slots (
      id TEXT PRIMARY KEY,
      tutor_id TEXT NOT NULL REFERENCES tutors(id) ON DELETE CASCADE,
      slot TEXT NOT NULL,
      is_available BOOLEAN NOT NULL DEFAULT TRUE,
      is_listed BOOLEAN NOT NULL DEFAULT TRUE,
      UNIQUE(tutor_id, slot)
    )`)

    await db.run(`CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      tutor_id TEXT NOT NULL REFERENCES tutors(id),
      slot_id TEXT REFERENCES slots(id),
      student_id TEXT REFERENCES users(id),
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

    await db.run(`CREATE TABLE IF NOT EXISTS favorites (
      student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      tutor_id TEXT NOT NULL REFERENCES tutors(id) ON DELETE CASCADE,
      PRIMARY KEY(student_id, tutor_id)
    )`)

    await db.run(`CREATE TABLE IF NOT EXISTS tutor_accounts (
      user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
      tutor_id TEXT NOT NULL UNIQUE REFERENCES tutors(id) ON DELETE CASCADE
    )`)

    await db.run(`CREATE TABLE IF NOT EXISTS reviews (
      id TEXT PRIMARY KEY,
      booking_id TEXT NOT NULL UNIQUE REFERENCES bookings(id) ON DELETE CASCADE,
      student_id TEXT REFERENCES users(id) ON DELETE SET NULL,
      tutor_id TEXT NOT NULL REFERENCES tutors(id),
      rating INTEGER NOT NULL CHECK(rating BETWEEN 1 AND 5),
      text TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      created_at TEXT NOT NULL
    )`)

    await db.run(`CREATE TABLE IF NOT EXISTS student_goals (
      id TEXT PRIMARY KEY,
      student_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      goal TEXT NOT NULL,
      created_at TEXT NOT NULL,
      UNIQUE(student_id, goal)
    )`)

    await db.run(`CREATE TABLE IF NOT EXISTS learning_goals (
      slug TEXT PRIMARY KEY,
      title TEXT NOT NULL UNIQUE,
      subject TEXT NOT NULL,
      sort_order INTEGER NOT NULL UNIQUE
    )`)

    await migrateBookingSlots(db)

    for (const goal of learningGoals) {
      await db.run(`INSERT INTO learning_goals (slug, title, subject, sort_order)
        VALUES ($slug, $title, $subject, $sortOrder)
        ON CONFLICT (slug) DO NOTHING`, {
        $slug: goal.slug,
        $title: goal.title,
        $subject: goal.subject,
        $sortOrder: goal.sortOrder,
      })
    }

    async function migrateBookingSlots(db) {
      const unlinkedBookings = await db.all('SELECT id, tutor_id, time FROM bookings WHERE slot_id IS NULL')
      for (const booking of unlinkedBookings) {
        const slot = await db.get('SELECT id FROM slots WHERE tutor_id = $tutor AND slot = $slot', {
          $tutor: booking.tutor_id,
          $slot: booking.time,
        })
        if (slot) {
          await db.run('UPDATE bookings SET slot_id = $slot WHERE id = $id AND slot_id IS NULL', {
            $slot: slot.id,
            $id: booking.id,
          })
        }
      }

      const pendingBookings = await db.all('SELECT slot_id FROM bookings WHERE status = $status AND slot_id IS NOT NULL', {
        $status: 'sent',
      })
      for (const booking of pendingBookings) {
        await db.run(`UPDATE slots SET is_available = TRUE
          WHERE id = $slot AND is_available = FALSE
          AND NOT EXISTS (
            SELECT 1 FROM bookings
            WHERE slot_id = $slot AND status IN ('confirmed', 'completed')
          )`, {
          $slot: booking.slot_id,
        })
      }
    }
  })
}