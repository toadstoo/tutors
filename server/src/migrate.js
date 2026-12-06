import bcrypt from 'bcryptjs'
import { tutors } from '../../src/data/tutors.js'
import { transaction } from './db.js'

export async function migrate({ seedDemo = process.env.SEED_DEMO_DATA !== 'false' } = {}) {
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
    await db.run('ALTER TABLE bookings ADD COLUMN IF NOT EXISTS slot_id TEXT REFERENCES slots(id)')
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
    await db.run('CREATE INDEX IF NOT EXISTS idx_bookings_tutor_created ON bookings(tutor_id, created_at DESC)')
    await db.run('CREATE INDEX IF NOT EXISTS idx_bookings_student_created ON bookings(student_id, created_at DESC)')
    await db.run('CREATE INDEX IF NOT EXISTS idx_bookings_slot_status ON bookings(slot_id, status)')

    await migrateBookingSlots(db)
    if (seedDemo) await seedDemoData(db)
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

async function seedDemoData(db) {
  for (const tutor of tutors) {
    await db.run(`INSERT INTO tutors (
      id,name,initials,color,subject,subjects,goals,experience,rating,reviews,price,duration,
      formats,level,languages,location,next_slot,education,description,short_description,schedule,reviews_list
    ) VALUES (
      $id,$name,$initials,$color,$subject,$subjects,$goals,$experience,$rating,$reviewCount,$price,$duration,
      $formats,$level,$languages,$location,$nextSlot,$education,$description,$shortDescription,$schedule,$reviewsList
    ) ON CONFLICT (id) DO NOTHING`, {
      $id: tutor.id,
      $name: tutor.name,
      $initials: tutor.initials,
      $color: tutor.color,
      $subject: tutor.subject,
      $subjects: JSON.stringify(tutor.subjects),
      $goals: JSON.stringify(tutor.goals),
      $experience: tutor.experience,
      $rating: tutor.rating,
      $reviewCount: tutor.reviews,
      $price: tutor.price,
      $duration: tutor.duration,
      $formats: JSON.stringify(tutor.formats),
      $level: tutor.level,
      $languages: JSON.stringify(tutor.languages),
      $location: tutor.location,
      $nextSlot: tutor.nextSlot,
      $education: tutor.education,
      $description: tutor.description,
      $shortDescription: tutor.shortDescription,
      $schedule: JSON.stringify(tutor.schedule),
      $reviewsList: JSON.stringify(tutor.reviewsList),
    })

    for (const [index, slot] of tutor.schedule.entries()) {
      await db.run(`INSERT INTO slots (id, tutor_id, slot)
        VALUES ($id, $tutor, $slot) ON CONFLICT (tutor_id, slot) DO NOTHING`, {
        $id: `slot-${tutor.id}-${index + 1}`,
        $tutor: tutor.id,
        $slot: slot,
      })
    }
  }

  const passwordHash = bcrypt.hashSync('demo1234', 10)
  await db.run(`INSERT INTO users (id,email,password_hash,name,role,created_at)
    VALUES ($id,$email,$hash,$name,$role,$created) ON CONFLICT (id) DO NOTHING`, {
    $id: 'student-demo',
    $email: 'student@example.com',
    $hash: passwordHash,
    $name: 'Александра',
    $role: 'student',
    $created: new Date().toISOString(),
  })
  await db.run(`INSERT INTO users (id,email,password_hash,name,role,created_at)
    VALUES ($id,$email,$hash,$name,$role,$created) ON CONFLICT (id) DO NOTHING`, {
    $id: 'tutor-demo',
    $email: 'tutor@example.com',
    $hash: passwordHash,
    $name: 'Мария Смирнова',
    $role: 'tutor',
    $created: new Date().toISOString(),
  })
  await db.run(`INSERT INTO tutor_accounts (user_id, tutor_id)
    VALUES ($user, $tutor) ON CONFLICT (user_id) DO NOTHING`, {
    $user: 'tutor-demo',
    $tutor: 'maria-smirnova',
  })
}
