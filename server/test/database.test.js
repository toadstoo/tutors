import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { tutors } from '../../src/data/tutors.js'

test('полный путь заявки работает через REST API и защищает занятый слот', async () => {
  const dbPath = path.resolve(process.cwd(), 'server', 'data', 'tutors.test.sqlite')
  process.env.DATABASE_PATH = dbPath
  if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath)

  const { migrate } = await import('../src/migrate.js')
  const { all, get, close } = await import('../src/db.js')

  migrate()

  assert.equal(get('SELECT COUNT(*) AS count FROM tutors').count, tutors.length)
  assert.equal(get('SELECT COUNT(*) AS count FROM users').count, 2)
  const expectedSlots = tutors.reduce((count, tutor) => count + tutor.schedule.length, 0)
  assert.equal(get('SELECT COUNT(*) AS count FROM slots').count, expectedSlots)
  assert.equal(all('SELECT * FROM slots WHERE tutor_id = $tutor', { $tutor: 'maria-smirnova' }).length, tutors[0].schedule.length)

  const { app } = await import('../src/index.js')
  const server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))

  try {
    const baseUrl = `http://127.0.0.1:${server.address().port}`
    const tutorResponse = await fetch(`${baseUrl}/api/tutors/maria-smirnova`)
    const tutor = await tutorResponse.json()
    assert.equal(tutorResponse.status, 200)
    assert.equal(tutor.name, 'Мария Смирнова')
    assert.deepEqual(tutor.schedule, tutors[0].schedule)

    const loginResponse = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'student@example.com', password: 'demo1234' }),
    })
    const { token: studentToken } = await loginResponse.json()
    assert.equal(loginResponse.status, 200)

    const emptyGoalsResponse = await fetch(`${baseUrl}/api/goals/mine`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    })
    assert.deepEqual((await emptyGoalsResponse.json()).items, [])
    const createGoalResponse = await fetch(`${baseUrl}/api/goals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify({ goal: 'Подготовка к экзамену' }),
    })
    assert.equal(createGoalResponse.status, 201)
    const createdGoal = await createGoalResponse.json()
    const secondStudentRegistrationResponse = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Другой ученик',
        email: 'another-student@example.com',
        password: 'secure-demo-password',
        role: 'student',
      }),
    })
    const secondStudent = await secondStudentRegistrationResponse.json()
    assert.equal(secondStudentRegistrationResponse.status, 201)
    const otherStudentHeaders = { Authorization: `Bearer ${secondStudent.token}` }
    const otherStudentGoalsResponse = await fetch(`${baseUrl}/api/goals/mine`, { headers: otherStudentHeaders })
    assert.deepEqual((await otherStudentGoalsResponse.json()).items, [])
    const otherStudentDeleteGoalResponse = await fetch(`${baseUrl}/api/goals/${createdGoal.id}`, {
      method: 'DELETE',
      headers: otherStudentHeaders,
    })
    assert.equal(otherStudentDeleteGoalResponse.status, 404)
    const duplicateGoalResponse = await fetch(`${baseUrl}/api/goals`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify({ goal: 'Подготовка к экзамену' }),
    })
    assert.equal(duplicateGoalResponse.status, 409)
    const deleteGoalResponse = await fetch(`${baseUrl}/api/goals/${createdGoal.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${studentToken}` },
    })
    assert.equal(deleteGoalResponse.status, 204)

    const profileHeaders = { Authorization: `Bearer ${studentToken}`, 'Content-Type': 'application/json' }
    const studentProfileResponse = await fetch(`${baseUrl}/api/users/me`, {
      method: 'PUT',
      headers: profileHeaders,
      body: JSON.stringify({ name: 'Александра Тест', contact: 'test@example.com', preference: 'Гибрид' }),
    })
    assert.equal(studentProfileResponse.status, 200)
    assert.deepEqual(await studentProfileResponse.json(), {
      id: 'student-demo',
      email: 'student@example.com',
      name: 'Александра Тест',
      role: 'student',
      contact: 'test@example.com',
      preference: 'Гибрид',
    })
    const savedProfileResponse = await fetch(`${baseUrl}/api/users/me`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    })
    assert.equal((await savedProfileResponse.json()).name, 'Александра Тест')
    const invalidProfileResponse = await fetch(`${baseUrl}/api/users/me`, {
      method: 'PUT',
      headers: profileHeaders,
      body: JSON.stringify({ name: 'А', contact: '', preference: 'Любой' }),
    })
    assert.equal(invalidProfileResponse.status, 400)

    const unauthenticatedResponse = await fetch(`${baseUrl}/api/bookings`)
    assert.equal(unauthenticatedResponse.status, 401)
    const emptyFavoritesResponse = await fetch(`${baseUrl}/api/favorites`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    })
    assert.deepEqual((await emptyFavoritesResponse.json()).items, [])
    const addFavoriteResponse = await fetch(`${baseUrl}/api/favorites/maria-smirnova`, {
      method: 'PUT',
      headers: { Authorization: `Bearer ${studentToken}` },
    })
    assert.equal(addFavoriteResponse.status, 204)
    const favoritesResponse = await fetch(`${baseUrl}/api/favorites`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    })
    assert.deepEqual((await favoritesResponse.json()).items, ['maria-smirnova'])

    const bookingRequest = {
      tutorId: tutor.id,
      studentName: 'Тестовый ученик',
      contact: 'student-test@example.com',
      subject: tutor.subject,
      goal: 'Проверка API заявки',
      date: new Date().toISOString().slice(0, 10),
      slot: tutor.schedule[0],
      format: tutor.formats[0],
    }
    const invalidBookingResponse = await fetch(`${baseUrl}/api/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify({ ...bookingRequest, date: '2026-02-30' }),
    })
    assert.equal(invalidBookingResponse.status, 400)

    const bookingResponse = await fetch(`${baseUrl}/api/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify(bookingRequest),
    })
    const booking = await bookingResponse.json()
    assert.equal(bookingResponse.status, 201)
    assert.equal(booking.status, 'sent')

    const duplicateResponse = await fetch(`${baseUrl}/api/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify(bookingRequest),
    })
    assert.equal(duplicateResponse.status, 409)
    const reservedTutorResponse = await fetch(`${baseUrl}/api/tutors/maria-smirnova`)
    const reservedTutor = await reservedTutorResponse.json()
    assert.equal(reservedTutor.schedule.includes(bookingRequest.slot), false)

    const tutorLoginResponse = await fetch(`${baseUrl}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'tutor@example.com', password: 'demo1234' }),
    })
    const { token: tutorToken } = await tutorLoginResponse.json()
    const tutorReviewsResponse = await fetch(`${baseUrl}/api/reviews/mine`, {
      headers: { Authorization: `Bearer ${tutorToken}` },
    })
    assert.equal(tutorReviewsResponse.status, 403)
    const tutorFavoritesResponse = await fetch(`${baseUrl}/api/favorites`, {
      headers: { Authorization: `Bearer ${tutorToken}` },
    })
    assert.equal(tutorFavoritesResponse.status, 403)
    const invalidSlotResponse = await fetch(`${baseUrl}/api/tutors/mine/slots`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tutorToken}` },
      body: JSON.stringify({ date: new Date(Date.now() + 86400000).toISOString().slice(0, 10), time: '26:89' }),
    })
    assert.equal(invalidSlotResponse.status, 400)
    const secondBookingRequest = { ...bookingRequest, slot: tutor.schedule[1] }
    const secondBookingResponse = await fetch(`${baseUrl}/api/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify(secondBookingRequest),
    })
    const secondBooking = await secondBookingResponse.json()
    assert.equal(secondBookingResponse.status, 201)

    const statusResponse = await fetch(`${baseUrl}/api/bookings/${booking.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tutorToken}` },
      body: JSON.stringify({ status: 'confirmed' }),
    })
    assert.equal(statusResponse.status, 200)
    const prematureReviewResponse = await fetch(`${baseUrl}/api/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify({ bookingId: booking.id, rating: 5, text: 'Хорошее занятие' }),
    })
    assert.equal(prematureReviewResponse.status, 409)
    const invalidReviewResponse = await fetch(`${baseUrl}/api/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify({ bookingId: booking.id, rating: 6, text: 'Хорошее занятие' }),
    })
    assert.equal(invalidReviewResponse.status, 400)
    const completedResponse = await fetch(`${baseUrl}/api/bookings/${booking.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tutorToken}` },
      body: JSON.stringify({ status: 'completed' }),
    })
    assert.equal(completedResponse.status, 200)
    const reviewResponse = await fetch(`${baseUrl}/api/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify({ bookingId: booking.id, rating: 5, text: 'Хорошее занятие' }),
    })
    assert.equal(reviewResponse.status, 201)
    const review = await reviewResponse.json()
    assert.equal(review.status, 'pending')
    const otherStudentReviewResponse = await fetch(`${baseUrl}/api/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${secondStudent.token}` },
      body: JSON.stringify({ bookingId: booking.id, rating: 5, text: 'Не моё занятие' }),
    })
    assert.equal(otherStudentReviewResponse.status, 409)
    const duplicateReviewResponse = await fetch(`${baseUrl}/api/reviews`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${studentToken}` },
      body: JSON.stringify({ bookingId: booking.id, rating: 4, text: 'Ещё один отзыв' }),
    })
    assert.equal(duplicateReviewResponse.status, 409)
    const studentReviewsResponse = await fetch(`${baseUrl}/api/reviews/mine`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    })
    assert.deepEqual((await studentReviewsResponse.json()).items.map((item) => item.bookingId), [booking.id])

    const declinedResponse = await fetch(`${baseUrl}/api/bookings/${secondBooking.id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tutorToken}` },
      body: JSON.stringify({ status: 'declined' }),
    })
    assert.equal(declinedResponse.status, 200)
    const reopenedTutorResponse = await fetch(`${baseUrl}/api/tutors/maria-smirnova`)
    const reopenedTutor = await reopenedTutorResponse.json()
    assert.equal(reopenedTutor.schedule.includes(secondBookingRequest.slot), true)

    const studentBookingsResponse = await fetch(`${baseUrl}/api/bookings`, {
      headers: { Authorization: `Bearer ${studentToken}` },
    })
    const studentBookings = await studentBookingsResponse.json()
    assert.equal(studentBookings.items.find((item) => item.id === booking.id).status, 'completed')
    assert.equal(studentBookings.items.find((item) => item.id === secondBooking.id).status, 'declined')

    const mineResponse = await fetch(`${baseUrl}/api/tutors/mine`, {
      headers: { Authorization: `Bearer ${tutorToken}` },
    })
    const mine = await mineResponse.json()
    assert.equal(mineResponse.status, 200)
    assert.equal(mine.id, tutor.id)

    const profileUpdate = {
      name: 'Мария Смирнова',
      description: 'Объясняю математику спокойно и понятно, помогая ученикам уверенно достигать их учебных целей.',
      subjects: tutor.subjects,
      goals: tutor.goals,
      education: tutor.education,
      experience: tutor.experience,
      price: tutor.price,
      duration: tutor.duration,
      format: tutor.formats[0],
    }
    const profileUpdateResponse = await fetch(`${baseUrl}/api/tutors/mine`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tutorToken}` },
      body: JSON.stringify(profileUpdate),
    })
    assert.equal(profileUpdateResponse.status, 200)
    const updatedPublicProfile = await fetch(`${baseUrl}/api/tutors/${tutor.id}`)
    assert.equal((await updatedPublicProfile.json()).description, profileUpdate.description)

    const nextDate = new Date(Date.now() + 86400000).toISOString().slice(0, 10)
    const addSlotResponse = await fetch(`${baseUrl}/api/tutors/mine/slots`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tutorToken}` },
      body: JSON.stringify({ date: nextDate, time: '14:30' }),
    })
    assert.equal(addSlotResponse.status, 201)
    const createdSlot = await addSlotResponse.json()
    const slotsResponse = await fetch(`${baseUrl}/api/tutors/mine`, {
      headers: { Authorization: `Bearer ${tutorToken}` },
    })
    const ownedSlots = await slotsResponse.json()
    const createdSlotRecord = ownedSlots.slots.find((slot) => slot.slot === createdSlot.slot)
    assert.ok(createdSlotRecord)

    const removeSlotResponse = await fetch(`${baseUrl}/api/tutors/mine/slots/${createdSlotRecord.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tutorToken}` },
    })
    assert.equal(removeSlotResponse.status, 204)
    const publicProfileResponse = await fetch(`${baseUrl}/api/tutors/${tutor.id}`)
    const publicProfile = await publicProfileResponse.json()
    assert.equal(publicProfile.schedule.includes(createdSlot.slot), false)

    const registrationResponse = await fetch(`${baseUrl}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Новый преподаватель',
        email: 'new-tutor@example.com',
        password: 'secure-demo-password',
        role: 'tutor',
      }),
    })
    const registration = await registrationResponse.json()
    assert.equal(registrationResponse.status, 201)
    const draftResponse = await fetch(`${baseUrl}/api/tutors/mine`, {
      headers: { Authorization: `Bearer ${registration.token}` },
    })
    const draft = await draftResponse.json()
    assert.equal(draftResponse.status, 200)
    assert.equal(draft.isPublished, false)

    const publishedProfile = await fetch(`${baseUrl}/api/tutors/mine`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${registration.token}` },
      body: JSON.stringify({
        name: 'Новый преподаватель',
        description: 'Помогаю ученикам освоить предмет и уверенно достигать поставленных учебных целей.',
        subjects: ['Физика'],
        goals: ['Подготовка к ЕГЭ'],
        education: 'Московский государственный университет',
        experience: 4,
        price: 1500,
        duration: 60,
        format: 'Онлайн',
      }),
    })
    assert.equal(publishedProfile.status, 200)
    assert.equal((await publishedProfile.json()).isPublished, true)
    const publicTutorsResponse = await fetch(`${baseUrl}/api/tutors`)
    const publicTutors = await publicTutorsResponse.json()
    assert.equal(publicTutors.items.some((item) => item.id === draft.id), true)
    const removeFavoriteResponse = await fetch(`${baseUrl}/api/favorites/maria-smirnova`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${studentToken}` },
    })
    assert.equal(removeFavoriteResponse.status, 204)
  } finally {
    await new Promise((resolve) => server.close(resolve))
    close()
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath)
    delete process.env.DATABASE_PATH
  }
})
