import { transaction } from './db.js'

const learningGoals = [
  { slug: 'ege', title: 'Подготовка к ЕГЭ', subject: 'Математика', sortOrder: 1 },
  { slug: 'english', title: 'Разговорный английский', subject: 'Английский язык', sortOrder: 2 },
  { slug: 'progress', title: 'Повышение успеваемости', subject: 'Школьные предметы', sortOrder: 3 },
  { slug: 'olympiad', title: 'Олимпиадная подготовка', subject: 'Математика', sortOrder: 4 },
]

const users = [
  { id: 'u-student-1', email: 'student1@example.com', passwordHash: '$2b$10$jDsJiVuh7S1kUJo6hKOUC.o2vpu657LtJ17zbQ4ZPQ4lwvHsJ/i3C', name: 'Анна Студентова', role: 'student', contact: '+7 900 111-22-33', preference: 'Онлайн', createdAt: '2026-01-01T10:00:00.000Z' },
  { id: 'u-student-2', email: 'student2@example.com', passwordHash: '$2b$10$jDsJiVuh7S1kUJo6hKOUC.o2vpu657LtJ17zbQ4ZPQ4lwvHsJ/i3C', name: 'Иван Учеников', role: 'student', contact: '+7 900 222-33-44', preference: 'Офлайн', createdAt: '2026-01-02T10:00:00.000Z' },
  { id: 'u-tutor-1', email: 'tutor1@example.com', passwordHash: '$2b$10$jDsJiVuh7S1kUJo6hKOUC.o2vpu657LtJ17zbQ4ZPQ4lwvHsJ/i3C', name: 'Мария Иванова', role: 'tutor', contact: '+7 900 333-44-55', preference: 'Онлайн', createdAt: '2026-01-03T10:00:00.000Z' },
  { id: 'u-tutor-2', email: 'tutor2@example.com', passwordHash: '$2b$10$jDsJiVuh7S1kUJo6hKOUC.o2vpu657LtJ17zbQ4ZPQ4lwvHsJ/i3C', name: 'Пётр Петров', role: 'tutor', contact: '+7 900 444-55-66', preference: 'Гибрид', createdAt: '2026-01-04T10:00:00.000Z' },
  { id: 'u-tutor-3', email: 'tutor3@example.com', passwordHash: '$2b$10$jDsJiVuh7S1kUJo6hKOUC.o2vpu657LtJ17zbQ4ZPQ4lwvHsJ/i3C', name: 'Елена Соколова', role: 'tutor', contact: '+7 900 555-66-77', preference: 'Онлайн', createdAt: '2026-01-05T10:00:00.000Z' },
  { id: 'u-tutor-4', email: 'tutor4@example.com', passwordHash: '$2b$10$jDsJiVuh7S1kUJo6hKOUC.o2vpu657LtJ17zbQ4ZPQ4lwvHsJ/i3C', name: 'Дмитрий Волков', role: 'tutor', contact: '+7 900 666-77-88', preference: 'Гибрид', createdAt: '2026-01-06T10:00:00.000Z' },
  { id: 'u-tutor-5', email: 'tutor5@example.com', passwordHash: '$2b$10$jDsJiVuh7S1kUJo6hKOUC.o2vpu657LtJ17zbQ4ZPQ4lwvHsJ/i3C', name: 'Ольга Морозова', role: 'tutor', contact: '+7 900 777-88-99', preference: 'Офлайн', createdAt: '2026-01-07T10:00:00.000Z' },
]

const tutors = [
  {
    id: 'tutor-1', name: 'Мария Иванова', initials: 'МИ', color: 'mint', subject: 'Математика',
    subjects: JSON.stringify(['Математика', 'Физика']), goals: JSON.stringify(['Подготовка к ЕГЭ', 'Олимпиадная подготовка']),
    experience: 12, rating: 4.8, reviews: 24, price: 1800, duration: 60,
    formats: JSON.stringify(['Онлайн', 'Гибрид']), level: 'Школьники', languages: JSON.stringify(['Русский', 'Английский']),
    location: 'Москва', nextSlot: '2026-02-10, 14:00', education: 'МГУ, мехмат, 2012',
    description: 'Готовлю к ЕГЭ и олимпиадам по математике и физике.', shortDescription: 'Подготовка к ЕГЭ и олимпиадам',
    schedule: '[]', reviewsList: '[]', isPublished: true,
  },
  {
    id: 'tutor-2', name: 'Пётр Петров', initials: 'ПП', color: 'peach', subject: 'Английский язык',
    subjects: JSON.stringify(['Английский язык']), goals: JSON.stringify(['Разговорный английский', 'Повышение успеваемости']),
    experience: 8, rating: 4.6, reviews: 15, price: 1500, duration: 45,
    formats: JSON.stringify(['Онлайн']), level: 'Взрослые', languages: JSON.stringify(['Русский', 'Английский']),
    location: 'Санкт-Петербург', nextSlot: '2026-02-10, 16:00', education: 'СПбГУ, филфак, 2016',
    description: 'Разговорный английский для взрослых.', shortDescription: 'Разговорный английский',
    schedule: '[]', reviewsList: '[]', isPublished: true,
  },
  {
    id: 'tutor-3', name: 'Елена Соколова', initials: 'ЕС', color: 'sky', subject: 'Биология',
    subjects: JSON.stringify(['Биология', 'Химия']), goals: JSON.stringify(['Подготовка к ЕГЭ', 'Повышение успеваемости']),
    experience: 10, rating: 4.9, reviews: 32, price: 1700, duration: 60,
    formats: JSON.stringify(['Онлайн']), level: 'Школьники', languages: JSON.stringify(['Русский']),
    location: 'Казань', nextSlot: '2026-02-10, 15:00', education: 'КФУ, биолого-почвенный, 2014',
    description: 'Готовлю к ЕГЭ по биологии и химии.', shortDescription: 'Подготовка к ЕГЭ по биологии',
    schedule: '[]', reviewsList: '[]', isPublished: true,
  },
  {
    id: 'tutor-4', name: 'Дмитрий Волков', initials: 'ДВ', color: 'sand', subject: 'Физика',
    subjects: JSON.stringify(['Физика', 'Математика']), goals: JSON.stringify(['Олимпиадная подготовка', 'Подготовка к ЕГЭ']),
    experience: 7, rating: 4.7, reviews: 18, price: 2000, duration: 60,
    formats: JSON.stringify(['Онлайн', 'Гибрид']), level: 'Школьники', languages: JSON.stringify(['Русский', 'Английский']),
    location: 'Новосибирск', nextSlot: '2026-02-10, 17:00', education: 'НГУ, физфак, 2018',
    description: 'Олимпиадная подготовка по физике.', shortDescription: 'Олимпиадная подготовка',
    schedule: '[]', reviewsList: '[]', isPublished: true,
  },
  {
    id: 'tutor-5', name: 'Ольга Морозова', initials: 'ОМ', color: 'rose', subject: 'Русский язык',
    subjects: JSON.stringify(['Русский язык', 'Литература']), goals: JSON.stringify(['Подготовка к ЕГЭ', 'Повышение успеваемости']),
    experience: 15, rating: 4.8, reviews: 41, price: 1600, duration: 45,
    formats: JSON.stringify(['Онлайн', 'Офлайн']), level: 'Школьники', languages: JSON.stringify(['Русский']),
    location: 'Екатеринбург', nextSlot: '2026-02-10, 13:00', education: 'УрФУ, филфак, 2010',
    description: 'Подготовка к ЕГЭ по русскому и литературе.', shortDescription: 'Подготовка к ЕГЭ по русскому',
    schedule: '[]', reviewsList: '[]', isPublished: true,
  },
]

const tutorAccounts = [
  { userId: 'u-tutor-1', tutorId: 'tutor-1' },
  { userId: 'u-tutor-2', tutorId: 'tutor-2' },
  { userId: 'u-tutor-3', tutorId: 'tutor-3' },
  { userId: 'u-tutor-4', tutorId: 'tutor-4' },
  { userId: 'u-tutor-5', tutorId: 'tutor-5' },
]

const slots = [
  { id: 'slot-1-1', tutorId: 'tutor-1', slot: '2026-02-10, 14:00', isAvailable: true, isListed: true },
  { id: 'slot-1-2', tutorId: 'tutor-1', slot: '2026-02-10, 16:00', isAvailable: true, isListed: true },
  { id: 'slot-1-3', tutorId: 'tutor-1', slot: '2026-02-11, 14:00', isAvailable: false, isListed: true },
  { id: 'slot-2-1', tutorId: 'tutor-2', slot: '2026-02-10, 16:00', isAvailable: true, isListed: true },
  { id: 'slot-3-1', tutorId: 'tutor-3', slot: '2026-02-10, 15:00', isAvailable: true, isListed: true },
  { id: 'slot-4-1', tutorId: 'tutor-4', slot: '2026-02-10, 17:00', isAvailable: true, isListed: true },
  { id: 'slot-5-1', tutorId: 'tutor-5', slot: '2026-02-10, 13:00', isAvailable: true, isListed: true },
]

const bookings = [
  { id: 'TP-001', tutorId: 'tutor-1', slotId: 'slot-1-3', studentId: 'u-student-1', studentName: 'Анна Студентова', contact: '+7 900 111-22-33', subject: 'Математика', goal: 'Подготовка к ЕГЭ', date: '2026-02-11', time: '14:00', format: 'Онлайн', status: 'confirmed', createdAt: '2026-02-05T10:00:00.000Z' },
  { id: 'TP-002', tutorId: 'tutor-2', slotId: 'slot-2-1', studentId: 'u-student-2', studentName: 'Иван Учеников', contact: '+7 900 222-33-44', subject: 'Английский язык', goal: 'Разговорный английский', date: '2026-02-10', time: '16:00', format: 'Онлайн', status: 'sent', createdAt: '2026-02-06T11:00:00.000Z' },
  { id: 'TP-003', tutorId: 'tutor-1', slotId: 'slot-1-1', studentId: 'u-student-1', studentName: 'Анна Студентова', contact: '+7 900 111-22-33', subject: 'Математика', goal: 'Олимпиадная подготовка', date: '2026-02-10', time: '14:00', format: 'Онлайн', status: 'completed', createdAt: '2026-02-01T09:00:00.000Z' },
]

const favorites = [
  { studentId: 'u-student-1', tutorId: 'tutor-1' },
  { studentId: 'u-student-1', tutorId: 'tutor-2' },
  { studentId: 'u-student-2', tutorId: 'tutor-1' },
]

const studentGoals = [
  { id: 'g-1', studentId: 'u-student-1', goal: 'Сдать ЕГЭ по математике на 90+', createdAt: '2026-01-10T10:00:00.000Z' },
  { id: 'g-2', studentId: 'u-student-1', goal: 'Разобраться с олимпиадными задачами', createdAt: '2026-01-11T10:00:00.000Z' },
  { id: 'g-3', studentId: 'u-student-2', goal: 'Научиться свободно говорить по-английски', createdAt: '2026-01-12T10:00:00.000Z' },
]

const reviews = [
  { id: 'r-1', bookingId: 'TP-003', studentId: 'u-student-1', tutorId: 'tutor-1', rating: 5, text: 'Отличный преподаватель! Всё объяснила доходчиво.', status: 'pending', createdAt: '2026-02-02T12:00:00.000Z' },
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

    for (const user of users) {
      await db.run(`INSERT INTO users (id, email, password_hash, name, role, contact, preference, created_at)
        VALUES ($id, $email, $hash, $name, $role, $contact, $preference, $createdAt)
        ON CONFLICT (id) DO NOTHING`, {
        $id: user.id,
        $email: user.email,
        $hash: user.passwordHash,
        $name: user.name,
        $role: user.role,
        $contact: user.contact,
        $preference: user.preference,
        $createdAt: user.createdAt,
      })
    }

    for (const tutor of tutors) {
      await db.run(`INSERT INTO tutors (
        id, name, initials, color, subject, subjects, goals,
        experience, rating, reviews, price, duration,
        formats, level, languages, location, next_slot,
        education, description, short_description,
        schedule, reviews_list, is_published
      ) VALUES (
        $id, $name, $initials, $color, $subject, $subjects, $goals,
        $experience, $rating, $reviews, $price, $duration,
        $formats, $level, $languages, $location, $nextSlot,
        $education, $description, $shortDescription,
        $schedule, $reviewsList, $isPublished
      ) ON CONFLICT (id) DO NOTHING`, {
        $id: tutor.id,
        $name: tutor.name,
        $initials: tutor.initials,
        $color: tutor.color,
        $subject: tutor.subject,
        $subjects: tutor.subjects,
        $goals: tutor.goals,
        $experience: tutor.experience,
        $rating: tutor.rating,
        $reviews: tutor.reviews,
        $price: tutor.price,
        $duration: tutor.duration,
        $formats: tutor.formats,
        $level: tutor.level,
        $languages: tutor.languages,
        $location: tutor.location,
        $nextSlot: tutor.nextSlot,
        $education: tutor.education,
        $description: tutor.description,
        $shortDescription: tutor.shortDescription,
        $schedule: tutor.schedule,
        $reviewsList: tutor.reviewsList,
        $isPublished: tutor.isPublished,
      })
    }

    for (const account of tutorAccounts) {
      await db.run(`INSERT INTO tutor_accounts (user_id, tutor_id)
        VALUES ($userId, $tutorId)
        ON CONFLICT (user_id) DO NOTHING`, {
        $userId: account.userId,
        $tutorId: account.tutorId,
      })
    }

    for (const slot of slots) {
      await db.run(`INSERT INTO slots (id, tutor_id, slot, is_available, is_listed)
        VALUES ($id, $tutorId, $slot, $isAvailable, $isListed)
        ON CONFLICT (id) DO NOTHING`, {
        $id: slot.id,
        $tutorId: slot.tutorId,
        $slot: slot.slot,
        $isAvailable: slot.isAvailable,
        $isListed: slot.isListed,
      })
    }

    for (const booking of bookings) {
      await db.run(`INSERT INTO bookings (
        id, tutor_id, slot_id, student_id, student_name, contact,
        subject, goal, date, time, format, status, created_at
      ) VALUES (
        $id, $tutorId, $slotId, $studentId, $studentName, $contact,
        $subject, $goal, $date, $time, $format, $status, $createdAt
      ) ON CONFLICT (id) DO NOTHING`, {
        $id: booking.id,
        $tutorId: booking.tutorId,
        $slotId: booking.slotId,
        $studentId: booking.studentId,
        $studentName: booking.studentName,
        $contact: booking.contact,
        $subject: booking.subject,
        $goal: booking.goal,
        $date: booking.date,
        $time: booking.time,
        $format: booking.format,
        $status: booking.status,
        $createdAt: booking.createdAt,
      })
    }

    for (const favorite of favorites) {
      await db.run(`INSERT INTO favorites (student_id, tutor_id)
        VALUES ($studentId, $tutorId)
        ON CONFLICT (student_id, tutor_id) DO NOTHING`, {
        $studentId: favorite.studentId,
        $tutorId: favorite.tutorId,
      })
    }

    for (const goal of studentGoals) {
      await db.run(`INSERT INTO student_goals (id, student_id, goal, created_at)
        VALUES ($id, $studentId, $goal, $createdAt)
        ON CONFLICT (id) DO NOTHING`, {
        $id: goal.id,
        $studentId: goal.studentId,
        $goal: goal.goal,
        $createdAt: goal.createdAt,
      })
    }

    for (const review of reviews) {
      await db.run(`INSERT INTO reviews (id, booking_id, student_id, tutor_id, rating, text, status, created_at)
        VALUES ($id, $bookingId, $studentId, $tutorId, $rating, $text, $status, $createdAt)
        ON CONFLICT (id) DO NOTHING`, {
        $id: review.id,
        $bookingId: review.bookingId,
        $studentId: review.studentId,
        $tutorId: review.tutorId,
        $rating: review.rating,
        $text: review.text,
        $status: review.status,
        $createdAt: review.createdAt,
      })
    }
  })
}