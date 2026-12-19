import { useCallback, useState } from 'react'
import { ArrowRight, CalendarDays, Check, Clock3, ImagePlus, Plus, Settings2, Star, UserRound, X } from 'lucide-react'
import { Link, useOutletContext } from 'react-router-dom'
import TutorAvatar from '../../components/TutorAvatar.jsx'
import { statusLabels } from '../../constants/bookingStatus.js'
import { usePersistentState } from '../../hooks/usePersistentState.js'
import { api } from '../../api/client.js'
import { useApiRequest } from '../../hooks/useApiRequest.js'
import { formatDate, formatSlot, formatSlotTime } from '../../utils/format.js'
import styles from './CabinetPage.module.css'

function TutorCabinetPage() {
  const [activeTab, setActiveTab] = useState('requests')
  const loadInbox = useCallback(() => api.bookings(), [])
  const { data: inboxResponse, loading: inboxLoading, error: inboxError, reload: reloadInbox } = useApiRequest(loadInbox)
  const inbox = inboxResponse?.items || []
  const loadTutor = useCallback(() => api.myTutor(), [])
  const { data: tutorResponse, loading: profileLoading, error: profileError, reload: reloadTutor } = useApiRequest(loadTutor)
  const { auth, tutorPhotoUrl, setTutorPhotoUrl } = useOutletContext()
  const profile = {
    name: auth?.name || '',
    initials: '',
    color: 'mint',
    subject: '',
    subjects: [],
    goals: [],
    experience: 0,
    rating: 0,
    reviews: 0,
    price: 500,
    duration: 60,
    formats: ['Онлайн'],
    level: '',
    languages: [],
    location: '',
    nextSlot: '',
    education: '',
    description: '',
    shortDescription: '',
    schedule: [],
    reviewsList: [],
    isPublished: false,
    ...(tutorResponse || {}),
  }
  const slots = tutorResponse?.slots || []
  const [reviewReplies, setReviewReplies] = usePersistentState('tutor-review-replies', {})
  const [notice, setNotice] = useState('')
  const [photoError, setPhotoError] = useState('')
  const [savingProfile, setSavingProfile] = useState(false)
  const tutor = profile
  const pendingCount = inbox.filter((request) => request.status === 'sent').length
  const confirmedCount = inbox.filter((request) => request.status === 'confirmed').length
  const completedCount = inbox.filter((request) => request.status === 'completed').length
  const notify = (message, type = 'success') => setNotice({ message, type })

  const updateRequest = async (id, status) => {
    try {
      await api.updateBookingStatus(id, status)
      if (!await reloadInbox()) throw new Error('Статус изменён, но обновить список не удалось.')
      notify(status === 'confirmed' ? 'Заявка подтверждена.' : status === 'declined' ? 'Заявка отклонена.' : 'Занятие отмечено как завершённое.')
    } catch (requestError) {
      notify(requestError instanceof Error ? requestError.message : 'Не удалось изменить заявку.', 'error')
    }
  }

  const addSlot = async (event) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    try {
      await api.addTutorSlot({
        date: String(formData.get('date')),
        time: String(formData.get('time')),
      })
      if (!await reloadTutor()) throw new Error('Слот добавлен, но обновить расписание не удалось.')
      notify('Свободное время добавлено.')
      event.currentTarget.reset()
    } catch (requestError) {
      notify(requestError instanceof Error ? requestError.message : 'Не удалось добавить слот.', 'error')
    }
  }

  const removeSlot = async (id) => {
    try {
      await api.removeTutorSlot(id)
      if (!await reloadTutor()) throw new Error('Слот удалён, но обновить расписание не удалось.')
      notify('Слот удалён из расписания.')
    } catch (requestError) {
      notify(requestError instanceof Error ? requestError.message : 'Не удалось удалить слот.', 'error')
    }
  }

  const saveProfile = async (event) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const subjects = String(formData.get('subjects')).split(',').map((item) => item.trim()).filter(Boolean)
    const tutorGoals = String(formData.get('goals')).split(',').map((item) => item.trim()).filter(Boolean)
    setSavingProfile(true)
    try {
      await api.updateTutor({
        name: String(formData.get('name')).trim(),
        description: String(formData.get('about')).trim(),
        subjects,
        goals: tutorGoals,
        education: String(formData.get('education')).trim(),
        experience: Number(formData.get('experience')),
        price: Number(formData.get('price')),
        duration: Number(formData.get('duration')),
        format: String(formData.get('format')),
      })
      if (!await reloadTutor()) throw new Error('Профиль сохранён, но обновить его данные не удалось.')
      notify('Изменения профиля сохранены.')
    } catch (requestError) {
      notify(requestError instanceof Error ? requestError.message : 'Не удалось сохранить профиль.', 'error')
    } finally {
      setSavingProfile(false)
    }
  }

  const saveReviewReply = (event, reviewId) => {
    event.preventDefault()
    const reply = String(new FormData(event.currentTarget).get('reply')).trim()
    if (!reply || reviewReplies[reviewId]) return
    setReviewReplies((current) => ({ ...current, [reviewId]: reply }))
    notify('Публичный ответ на отзыв сохранён.')
  }

  const previewPhoto = (event) => {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setPhotoError('Выберите файл изображения.')
      return
    }
    if (file.size > 5 * 1024 * 1024) {
      setPhotoError('Размер фотографии не должен превышать 5 МБ.')
      return
    }
    setPhotoError('')
    setTutorPhotoUrl(URL.createObjectURL(file))
  }

  return (
    <div className={`${styles.page} container tutor-cabinet-page`}>
      <div className="breadcrumbs"><Link to="/">Главная</Link><span>/</span><span>Кабинет преподавателя</span></div>
      <div className="cabinet-heading">
        <div><span className="eyebrow">Кабинет преподавателя</span><h1>Здравствуйте, {profile.name.split(' ')[0]} <span className="wave-emoji">✳</span></h1><p>Ваши ученики, расписание и развитие профиля — в одном месте.</p></div>
        {profile.isPublished
          ? <Link className="button button-outline" to={`/tutors/${tutor.id}`}>Посмотреть профиль <ArrowRight size={16} /></Link>
          : <span className="cabinet-count">Заполните профиль для публикации</span>}
      </div>
      <div className="cabinet-layout">
        <aside className="cabinet-nav tutor-cabinet-nav" aria-label="Разделы кабинета преподавателя">
          <button className={activeTab === 'requests' ? 'is-active' : ''} type="button" onClick={() => setActiveTab('requests')}><CalendarDays size={17} /> Входящие заявки <span>{pendingCount}</span></button>
          <button className={activeTab === 'schedule' ? 'is-active' : ''} type="button" onClick={() => setActiveTab('schedule')}><Clock3 size={17} /> Расписание</button>
          <button className={activeTab === 'profile' ? 'is-active' : ''} type="button" onClick={() => setActiveTab('profile')}><UserRound size={17} /> Мой профиль</button>
          <button className={activeTab === 'reviews' ? 'is-active' : ''} type="button" onClick={() => setActiveTab('reviews')}><Star size={17} /> Отзывы</button>
          <button className={activeTab === 'stats' ? 'is-active' : ''} type="button" onClick={() => setActiveTab('stats')}><Settings2 size={17} /> Статистика</button>
          <div className="tutor-mini-profile"><TutorAvatar tutor={tutor} size="small" photoUrl={tutorPhotoUrl} /><span><strong>{profile.name}</strong><small>{tutor.subject}</small></span></div>
        </aside>
        <section className="cabinet-content">
          {notice && <div className="inline-notice" role={notice.type === 'error' ? 'alert' : 'status'}>{notice.type === 'error' ? <X size={16} /> : <Check size={16} />} {notice.message}<button type="button" aria-label="Закрыть сообщение" onClick={() => setNotice(null)}><X size={15} /></button></div>}
          {activeTab === 'requests' && (
            <>
              <div className="cabinet-section-heading"><div><h2>Входящие заявки</h2><p>Выберите удобные занятия и подтвердите их.</p></div><span className="cabinet-count">{pendingCount} требуют ответа</span></div>
              {inboxLoading ? <div className="empty-state cabinet-empty" role="status"><h2>Загружаем заявки…</h2></div>
                : inboxError ? <div className="empty-state cabinet-empty" role="alert"><h2>Не удалось загрузить заявки</h2><p>{inboxError}</p><button className="button button-dark" type="button" onClick={reloadInbox}>Повторить загрузку</button></div>
                  : inbox.length ? <div className="tutor-inbox-list">
                {inbox.map((request) => (
                  <article className="tutor-request-card" key={request.id}>
                    <div className="student-request-person"><span className="student-initial">{request.studentName.slice(0, 1)}</span><div><strong>{request.studentName}</strong><span>Цель: {request.goal}</span></div><span className={`status-pill status-${request.status}`}>{statusLabels[request.status]}</span></div>
                    <div className="student-booking-info"><span><CalendarDays size={15} /> {formatDate(request.date)} в {formatSlotTime(request.time)}</span><span>{request.subject} · {request.format}</span></div>
                    <div className="request-contact">Контакт: <strong>{request.contact}</strong> <span>№ {request.id}</span></div>
                    {request.status === 'sent' && <div className="request-actions"><button className="button button-dark button-small" type="button" onClick={() => updateRequest(request.id, 'confirmed')}><Check size={14} /> Подтвердить</button><button className="button button-danger-outline button-small" type="button" onClick={() => updateRequest(request.id, 'declined')}>Отклонить</button></div>}
                    {request.status === 'confirmed' && <button className="text-link mark-complete" type="button" onClick={() => updateRequest(request.id, 'completed')}>Отметить занятие завершённым <ArrowRight size={14} /></button>}
                  </article>
                ))}
                  </div>
                    : <div className="empty-state cabinet-empty"><h2>Новых заявок пока нет</h2><p>Отправленные учениками заявки появятся здесь.</p></div>}
            </>
          )}
          {activeTab === 'schedule' && (
            <>
              <div className="cabinet-section-heading"><div><h2>Расписание</h2><p>Управляйте временем, доступным ученикам.</p></div><span className="cabinet-count">{slots.filter((slot) => slot.available).length} свободно</span></div>
              {profileLoading ? <div className="empty-state cabinet-empty" role="status"><h2>Загружаем расписание…</h2></div>
                : profileError ? <div className="empty-state cabinet-empty" role="alert"><h2>Не удалось загрузить расписание</h2><p>{profileError}</p><button className="button button-dark" type="button" onClick={reloadTutor}>Повторить загрузку</button></div>
                  : <>
                    <div className="tutor-slots-list">{slots.map((slot) => <div className="tutor-slot-row" key={slot.id}><span className="slot-calendar-icon"><CalendarDays size={17} /></span><strong>{formatSlot(slot.slot)}</strong><span className="slot-available">{slot.available ? 'Свободно' : 'Заявка'}</span>{slot.available && <button type="button" aria-label={`Удалить слот ${slot.slot}`} onClick={() => removeSlot(slot.id)}><X size={16} /></button>}</div>)}</div>
                    <form className="add-slot-form" onSubmit={addSlot}><span className="field-label">Добавить доступное время</span><div><input className="text-input" type="date" name="date" min={new Date().toISOString().slice(0, 10)} required aria-label="Дата" /><input className="text-input" type="time" name="time" required aria-label="Время" /><button className="button button-dark button-small" type="submit"><Plus size={15} /> Добавить</button></div></form>
                  </>}
            </>
          )}
          {activeTab === 'profile' && (
            <><div className="cabinet-section-heading"><div><h2>Профиль преподавателя</h2><p>Покажите ученикам ваш подход и опыт.</p></div></div>
              {!profile.isPublished && !profileLoading && !profileError && <p className="field-hint">Профиль пока скрыт из каталога. Заполните все обязательные поля и сохраните его для публикации.</p>}
              {profileLoading ? <div className="empty-state cabinet-empty" role="status"><h2>Загружаем профиль…</h2></div>
                : profileError ? <div className="empty-state cabinet-empty" role="alert"><h2>Не удалось загрузить профиль</h2><p>{profileError}</p><button className="button button-dark" type="button" onClick={reloadTutor}>Повторить загрузку</button></div>
                  : <form
                    className="settings-form"
                    onSubmit={saveProfile}
                    key={JSON.stringify([
                      profile.name,
                      profile.description,
                      profile.subjects,
                      profile.goals,
                      profile.education,
                      profile.experience,
                      profile.formats,
                      profile.price,
                      profile.duration,
                    ])}
                  >
                <div className="photo-upload-row">
                  {tutorPhotoUrl ? <img className="photo-upload-preview" src={tutorPhotoUrl} alt="Предварительный просмотр фотографии профиля" /> : <TutorAvatar tutor={tutor} />}
                  <label className="photo-upload-control"><input type="file" accept="image/*" onChange={previewPhoto} /><ImagePlus size={16} /> Загрузить фотографию</label>
                  {photoError && <span className="field-error" role="alert">{photoError}</span>}
                  <span className="privacy-note">Только локальный предпросмотр — файл не загружается на сервер.</span>
                </div>
                <label className="form-field">Имя<input className="text-input" name="name" defaultValue={profile.name} required /></label>
                <label className="form-field">Коротко о себе<textarea className="text-input" name="about" defaultValue={profile.description} required minLength="20" rows="4" /></label>
                <label className="form-field">Предметы, через запятую<input className="text-input" name="subjects" defaultValue={profile.subjects.join(', ')} required /></label>
                <label className="form-field">Цели обучения, через запятую<input className="text-input" name="goals" defaultValue={profile.goals.join(', ')} required /></label>
                <label className="form-field">Образование<input className="text-input" name="education" defaultValue={profile.education} required /></label>
                <div className="form-row">
                  <label className="form-field">Опыт преподавания, лет<input className="text-input" name="experience" type="number" min="0" defaultValue={profile.experience} required /></label>
                  <label className="form-field">Формат занятий<select className="text-input" name="format" defaultValue={profile.formats[0]}><option>Онлайн</option><option>Офлайн</option><option>Гибрид</option></select></label>
                </div>
                <div className="form-row"><label className="form-field">Стоимость за занятие, ₽<input className="text-input" name="price" type="number" min="500" step="100" defaultValue={profile.price} required /></label><label className="form-field">Длительность занятия<select className="text-input" name="duration" defaultValue={profile.duration}><option value="45">45 минут</option><option value="60">60 минут</option></select></label></div>
                <p className="privacy-note">Изменения сохраняются в базе данных платформы.</p>
                <button className="button button-dark" type="submit" disabled={savingProfile}>{savingProfile ? 'Сохраняем…' : 'Сохранить профиль'} <Check size={15} /></button>
              </form>}
            </>
          )}
          {activeTab === 'reviews' && (
            <><div className="cabinet-section-heading"><div><h2>Отзывы учеников</h2><p>Один публичный ответ помогает начать диалог.</p></div><span className="rating"><Star size={15} fill="currentColor" /> {tutor.rating.toFixed(2)} · {tutor.reviews} отзывов</span></div>
              <div className="tutor-review-list">{tutor.reviewsList.map((review, index) => {
                const reviewId = `${tutor.id}-${index}`
                return <article className="tutor-review-card" key={reviewId}><div className="review-top"><span className="review-avatar">{review.author.slice(0, 1)}</span><div><strong>{review.author}</strong><span className="review-stars" aria-label={`Оценка ${review.rating} из 5`}>{'★'.repeat(review.rating)}</span></div></div><p>{review.text}</p>{reviewReplies[reviewId] ? <div className="public-reply"><strong>Ваш ответ</strong><p>{reviewReplies[reviewId]}</p></div> : <form className="reply-form" onSubmit={(event) => saveReviewReply(event, reviewId)}><label className="visually-hidden" htmlFor={`reply-${reviewId}`}>Ответ на отзыв {review.author}</label><textarea className="text-input" id={`reply-${reviewId}`} name="reply" rows="2" required maxLength="500" placeholder="Напишите короткий ответ ученику" /><button className="button button-outline button-small" type="submit">Опубликовать ответ <ArrowRight size={14} /></button></form>}</article>
              })}</div>
            </>
          )}
          {activeTab === 'stats' && (
            <><div className="cabinet-section-heading"><div><h2>Статистика</h2><p>Показатели рассчитаны по заявкам из базы данных.</p></div><span className="cabinet-count">За всё время</span></div>
              {inboxLoading ? <p role="status">Загружаем статистику…</p>
                : inboxError ? <div className="api-error" role="alert">{inboxError}<button type="button" onClick={reloadInbox}>Повторить</button></div>
                  : <div className="tutor-stat-grid"><div><span>{inbox.length}</span><small>получено заявок</small></div><div><span>{confirmedCount}</span><small>подтверждено</small></div><div><span>{completedCount}</span><small>занятий завершено</small></div></div>}
            </>
          )}
        </section>
      </div>
      <p className="demo-footnote">Профиль, расписание и статусы заявок синхронизируются с сервером.</p>
    </div>
  )
}

export default TutorCabinetPage
