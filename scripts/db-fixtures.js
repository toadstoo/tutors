import bcrypt from 'bcryptjs'

export const testTutor = {
  id: 'maria-smirnova',
  name: 'Мария Смирнова',
  initials: 'МС',
  color: 'lavender',
  subject: 'Математика',
  subjects: ['Математика'],
  goals: ['Подготовка к ЕГЭ'],
  experience: 8,
  rating: 4.98,
  reviews: 1,
  price: 1800,
  duration: 60,
  formats: ['Онлайн'],
  level: 'Школьники',
  languages: ['Русский'],
  location: 'Москва',
  nextSlot: '',
  education: 'МГУ',
  description: 'Тестовый профиль преподавателя для проверки API.',
  shortDescription: 'Тестовый профиль.',
  schedule: ['2027-01-19, 18:30', '2027-01-20, 16:00', '2027-01-21, 19:00'],
  reviewsList: [],
}

export async function seedTestDatabase(db) {
  await db.run(`INSERT INTO tutors (
    id,name,initials,color,subject,subjects,goals,experience,rating,reviews,price,duration,
    formats,level,languages,location,next_slot,education,description,short_description,schedule,reviews_list
  ) VALUES (
    $id,$name,$initials,$color,$subject,$subjects,$goals,$experience,$rating,$reviews,$price,$duration,
    $formats,$level,$languages,$location,$nextSlot,$education,$description,$shortDescription,$schedule,$reviewsList
  )`, {
    $id: testTutor.id,
    $name: testTutor.name,
    $initials: testTutor.initials,
    $color: testTutor.color,
    $subject: testTutor.subject,
    $subjects: JSON.stringify(testTutor.subjects),
    $goals: JSON.stringify(testTutor.goals),
    $experience: testTutor.experience,
    $rating: testTutor.rating,
    $reviews: testTutor.reviews,
    $price: testTutor.price,
    $duration: testTutor.duration,
    $formats: JSON.stringify(testTutor.formats),
    $level: testTutor.level,
    $languages: JSON.stringify(testTutor.languages),
    $location: testTutor.location,
    $nextSlot: testTutor.nextSlot,
    $education: testTutor.education,
    $description: testTutor.description,
    $shortDescription: testTutor.shortDescription,
    $schedule: JSON.stringify(testTutor.schedule),
    $reviewsList: JSON.stringify(testTutor.reviewsList),
  })

  for (const [index, slot] of testTutor.schedule.entries()) {
    await db.run('INSERT INTO slots (id,tutor_id,slot) VALUES ($id,$tutor,$slot)', {
      $id: `test-slot-${index + 1}`,
      $tutor: testTutor.id,
      $slot: slot,
    })
  }

  const passwordHash = bcrypt.hashSync('demo1234', 10)
  for (const user of [
    { id: 'student-demo', email: 'student@example.com', name: 'Тестовый ученик', role: 'student' },
    { id: 'tutor-demo', email: 'tutor@example.com', name: testTutor.name, role: 'tutor' },
  ]) {
    await db.run(`INSERT INTO users (id,email,password_hash,name,role,created_at)
      VALUES ($id,$email,$hash,$name,$role,$created)`, {
      $id: user.id,
      $email: user.email,
      $hash: passwordHash,
      $name: user.name,
      $role: user.role,
      $created: new Date().toISOString(),
    })
  }
  await db.run('INSERT INTO tutor_accounts (user_id,tutor_id) VALUES ($user,$tutor)', {
    $user: 'tutor-demo',
    $tutor: testTutor.id,
  })
}
