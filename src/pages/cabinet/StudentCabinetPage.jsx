import { useCallback, useMemo, useState } from 'react'
import { ArrowRight, BookHeart, CalendarDays, Check, ChevronRight, Clock3, Heart, Settings2, Star, Trash2 } from 'lucide-react'
import { Link, useOutletContext } from 'react-router-dom'
import TutorAvatar from '../../components/TutorAvatar.jsx'
import TutorCard from '../../components/TutorCard.jsx'
import { statusLabels, tutors } from '../../data/tutors.js'
import { api } from '../../api/client.js'
import { useApiRequest } from '../../hooks/useApiRequest.js'
import { formatDate, formatSlotTime } from '../../utils/format.js'
import styles from './CabinetPage.module.css'

const filters = ['Все', 'Отправлена', 'Подтверждена', 'Отклонена', 'Истекла', 'Завершена']
const statusByFilter = { 'Отправлена': 'sent', 'Подтверждена': 'confirmed', 'Отклонена': 'declined', 'Истекла': 'expired', 'Завершена': 'completed' }

function StudentCabinetPage() {
  const loadBookings = useCallback(() => api.bookings(), [])
  const { data: bookingResponse, loading: bookingsLoading, error: bookingsError, reload: reloadBookings } = useApiRequest(loadBookings)
  const bookings = useMemo(() => bookingResponse?.items || [], [bookingResponse])
  const loadTutors = useCallback(() => api.tutors(), [])
  const { data: tutorResponse } = useApiRequest(loadTutors)
  const availableTutors = tutorResponse?.items || tutors
  const [activeTab, setActiveTab] = useState('requests')
  const [activeFilter, setActiveFilter] = useState('Все')
  const [reviewFor, setReviewFor] = useState(null)
  const [reviewText, setReviewText] = useState('')
  const [reviewRating, setReviewRating] = useState(5)
  const loadReviews = useCallback(() => api.reviews(), [])
  const { data: reviewResponse, loading: reviewsLoading, error: reviewsError, reload: reloadReviews } = useApiRequest(loadReviews)
  const [reviewsOverride, setReviewsOverride] = useState(null)
  const reviews = reviewsOverride || reviewResponse?.items || []
  const loadGoals = useCallback(() => api.goals(), [])
  const { data: goalResponse, loading: goalsLoading, error: goalsError, reload: reloadGoals } = useApiRequest(loadGoals)
  const [goalsOverride, setGoalsOverride] = useState(null)
  const savedGoals = goalsOverride || goalResponse?.items || []
  const [goalSaving, setGoalSaving] = useState(false)
  const [goalFeedback, setGoalFeedback] = useState(null)
  const [reviewSaving, setReviewSaving] = useState(false)
  const [reviewFeedback, setReviewFeedback] = useState('')
  const loadProfile = useCallback(() => api.me(), [])
  const { data: profileResponse, loading: profileLoading, error: profileError, reload: reloadProfile } = useApiRequest(loadProfile)
  const [profileOverride, setProfileOverride] = useState(null)
  const [profileSaving, setProfileSaving] = useState(false)
  const [profileFeedback, setProfileFeedback] = useState(null)
  const profile = profileOverride || profileResponse || { name: 'Александра', contact: '', preference: 'Онлайн' }
  const { favorites, toggleFavorite, compareIds, toggleCompare } = useOutletContext()

  const filteredBookings = useMemo(() => bookings.filter((booking) => !statusByFilter[activeFilter] || booking.status === statusByFilter[activeFilter]), [activeFilter, bookings])
  const favoriteTutors = availableTutors.filter((tutor) => favorites.includes(tutor.id))
  const completedCount = bookings.filter((booking) => booking.status === 'completed').length

  const submitReview = async (event) => {
    event.preventDefault()
    if (!reviewFor || !reviewText.trim()) return
    setReviewSaving(true)
    setReviewFeedback('')
    try {
      const review = await api.createReview({ bookingId: reviewFor, rating: reviewRating, text: reviewText.trim() })
      setReviewsOverride((current) => [...(current || reviews), review])
      setReviewFor(null)
      setReviewText('')
    } catch (error) {
      setReviewFeedback(error.message)
      await reloadReviews()
    } finally {
      setReviewSaving(false)
    }
  }

  const saveGoal = async (event) => {
    event.preventDefault()
    const form = event.currentTarget
    const goal = new FormData(form).get('goal').toString().trim()
    if (!goal) return
    setGoalSaving(true)
    setGoalFeedback(null)
    try {
      const savedGoal = await api.createGoal(goal)
      setGoalsOverride((current) => [...(current || savedGoals), savedGoal])
      setGoalFeedback({ type: 'success', message: 'Цель сохранена.' })
      form.reset()
    } catch (error) {
      setGoalFeedback({ type: 'error', message: error.message })
    } finally {
      setGoalSaving(false)
    }
  }

  const removeGoal = async (id) => {
    setGoalFeedback(null)
    try {
      await api.deleteGoal(id)
      setGoalsOverride((current) => (current || savedGoals).filter((goal) => goal.id !== id))
    } catch (error) {
      setGoalFeedback({ type: 'error', message: error.message })
    }
  }

  const saveProfile = async (event) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setProfileSaving(true)
    setProfileFeedback('')
    try {
      const updatedProfile = await api.updateMe({
        name: String(formData.get('name')).trim(),
        contact: String(formData.get('contact')).trim(),
        preference: String(formData.get('preference')),
      })
      setProfileOverride(updatedProfile)
      setProfileFeedback({ type: 'success', message: 'Изменения сохранены.' })
    } catch (error) {
      setProfileFeedback({ type: 'error', message: error.message })
    } finally {
      setProfileSaving(false)
    }
  }

  return (
    <div className={`${styles.page} container`}>
      <div className="breadcrumbs"><Link to="/">Главная</Link><span>/</span><span>Личный кабинет</span></div>
      <div className="cabinet-heading">
        <div><span className="eyebrow">Ваше пространство</span><h1>Привет, {profile.name || 'Александра'} <span className="wave-emoji">✳</span></h1><p>Здесь собраны ваши занятия и планы на будущее.</p></div>
        <div className="cabinet-profile-avatar">{(profile.name || 'А').slice(0, 1)}</div>
      </div>
      <div className="cabinet-layout">
        <aside className="cabinet-nav" aria-label="Разделы кабинета ученика">
          <button className={activeTab === 'requests' ? 'is-active' : ''} type="button" onClick={() => setActiveTab('requests')}><CalendarDays size={17} /> Мои заявки <span>{bookings.length}</span></button>
          <button className={activeTab === 'favorites' ? 'is-active' : ''} type="button" onClick={() => setActiveTab('favorites')}><Heart size={17} /> Избранное <span>{favorites.length}</span></button>
          <button className={activeTab === 'goals' ? 'is-active' : ''} type="button" onClick={() => setActiveTab('goals')}><BookHeart size={17} /> Мои цели</button>
          <button className={activeTab === 'settings' ? 'is-active' : ''} type="button" onClick={() => setActiveTab('settings')}><Settings2 size={17} /> Настройки</button>
          <div className="cabinet-nav-tip"><span>✦</span><p>Большая цель начинается с маленького шага.</p></div>
        </aside>
        <section className="cabinet-content">
          {activeTab === 'requests' && (
            <>
              <div className="cabinet-section-heading"><div><h2>Мои заявки</h2><p>Следите за занятиями и их статусом.</p></div><Link className="button button-outline button-small" to="/catalog">Найти репетитора <ArrowRight size={15} /></Link></div>
              <div className="cabinet-stat-strip">
                <div><span>{bookings.length}</span><small>всего заявок</small></div>
                <div><span>{bookings.filter((booking) => booking.status === 'confirmed').length}</span><small>подтверждено</small></div>
                <div><span>{completedCount}</span><small>занятий завершено</small></div>
              </div>
              <div className="status-filters" role="group" aria-label="Фильтр заявок">
                {filters.map((filter) => <button className={activeFilter === filter ? 'is-active' : ''} type="button" key={filter} aria-pressed={activeFilter === filter} onClick={() => setActiveFilter(filter)}>{filter}</button>)}
              </div>
              {reviewsLoading && <p role="status">Загружаем отзывы…</p>}
              {reviewsError && <div className="api-error" role="alert">{reviewsError}<button type="button" onClick={reloadReviews}>Повторить</button></div>}
              {bookingsLoading ? <div className="empty-state cabinet-empty" role="status"><h2>Загружаем заявки…</h2></div>
                : bookingsError ? <div className="empty-state cabinet-empty" role="alert"><h2>Не удалось загрузить заявки</h2><p>{bookingsError}</p><button className="button button-dark" type="button" onClick={reloadBookings}>Повторить загрузку</button></div>
                  : filteredBookings.length ? (
                <div className="booking-list">
                  {filteredBookings.map((booking) => {
                    const tutor = availableTutors.find((item) => item.id === booking.tutorId)
                    if (!tutor) return null
                    const review = reviews.find((item) => item.bookingId === booking.id)
                    return (
                      <article className="student-booking-card" key={booking.id}>
                        <div className="student-booking-top">
                          <div className="booking-person"><TutorAvatar tutor={tutor} size="small" /><div><strong>{tutor.name}</strong><span>{booking.subject} · {booking.goal}</span></div></div>
                          <span className={`status-pill status-${booking.status}`}>{statusLabels[booking.status]}</span>
                        </div>
                        <div className="student-booking-info"><span><CalendarDays size={15} /> {formatDate(booking.date)} в {formatSlotTime(booking.time)}</span><span><Clock3 size={15} /> {booking.format}</span></div>
                        <div className="student-booking-bottom"><span>№ {booking.id}</span>
                          {booking.status === 'completed' && !review && !reviewsLoading && !reviewsError && <button className="text-link" type="button" onClick={() => { setReviewFeedback(''); setReviewFor(booking.id) }}>Оставить отзыв <ArrowRight size={14} /></button>}
                          {review && <span className="review-pending"><Clock3 size={14} /> {review.status === 'pending' ? 'Отзыв на проверке' : 'Отзыв опубликован'}</span>}
                          {booking.status === 'expired' && <Link className="text-link" to={`/booking/${tutor.id}`}>Подать повторно <ArrowRight size={14} /></Link>}
                        </div>
                        {reviewFor === booking.id && (
                          <form className="review-form" onSubmit={submitReview}>
                            <label className="field-label">Ваша оценка</label>
                            <div className="rating-picker" role="radiogroup" aria-label="Оценка от 1 до 5">
                              {[1, 2, 3, 4, 5].map((rating) => <button type="button" key={rating} aria-label={`${rating} из 5`} aria-pressed={reviewRating === rating} onClick={() => setReviewRating(rating)}><Star size={20} fill={reviewRating >= rating ? 'currentColor' : 'none'} /></button>)}
                            </div>
                            <label className="field-label" htmlFor={`review-${booking.id}`}>Поделитесь впечатлением</label>
                            <textarea id={`review-${booking.id}`} className="text-input" value={reviewText} onChange={(event) => setReviewText(event.target.value)} minLength="3" required placeholder="Что вам понравилось на занятии?" />
                            <p className="privacy-note">После отправки отзыв появится в кабинете со статусом «На проверке».</p>
                            {reviewFeedback && <p role="alert">{reviewFeedback}</p>}
                            <div className="review-form-actions"><button className="button button-dark button-small" type="submit" disabled={reviewSaving}>{reviewSaving ? 'Отправляем…' : 'Отправить отзыв'} <ArrowRight size={14} /></button><button className="text-button" type="button" onClick={() => setReviewFor(null)}>Отмена</button></div>
                          </form>
                        )}
                      </article>
                    )
                  })}
                </div>
              ) : <div className="empty-state cabinet-empty"><span className="empty-illustration">◎</span><h2>Здесь пока пусто</h2><p>Как только появятся заявки, они будут собраны в этом разделе.</p><Link className="button button-dark" to="/catalog">Найти репетитора <ArrowRight size={15} /></Link></div>}
            </>
          )}
          {activeTab === 'favorites' && (
            <><div className="cabinet-section-heading"><div><h2>Избранное</h2><p>Преподаватели, к которым удобно вернуться.</p></div><span className="cabinet-count">{favoriteTutors.length} сохранено</span></div>
              {favoriteTutors.length ? <div className="tutor-grid">{favoriteTutors.map((tutor) => <TutorCard key={tutor.id} tutor={tutor} favorites={favorites} toggleFavorite={toggleFavorite} compareIds={compareIds} toggleCompare={toggleCompare} />)}</div> : <div className="empty-state cabinet-empty"><Heart size={25} /><h2>Пока никого нет</h2><p>Сохраняйте профили сердечком, чтобы сравнить их позже.</p><Link className="button button-dark" to="/catalog">Перейти в каталог <ArrowRight size={15} /></Link></div>}
            </>
          )}
          {activeTab === 'goals' && (
            <><div className="cabinet-section-heading"><div><h2>Мои цели</h2><p>Сохранённые направления для быстрого повторного подбора.</p></div><Link className="button button-dark button-small" to="/wizard">Новая цель <ArrowRight size={15} /></Link></div>
              {goalsLoading && <p role="status">Загружаем цели…</p>}
              {goalsError && <div className="api-error" role="alert">{goalsError}<button type="button" onClick={reloadGoals}>Повторить</button></div>}
              {!goalsLoading && !goalsError && <div className="saved-goal-list">
                {savedGoals.map((goal, index) => <div className="saved-goal-card" key={goal.id}><span className="saved-goal-symbol">{['↗', '∑', '✿'][index % 3]}</span><span><strong>{goal.goal}</strong><small>Сохранённая цель обучения</small></span><Link to={`/catalog?q=${encodeURIComponent(goal.goal)}`} aria-label={`Подобрать репетиторов: ${goal.goal}`}><ChevronRight size={18} /></Link><button className="text-button" type="button" aria-label={`Удалить цель: ${goal.goal}`} onClick={() => removeGoal(goal.id)}><Trash2 size={16} /></button></div>)}
                {!savedGoals.length && <div className="empty-state cabinet-empty"><h2>Пока нет сохранённых целей</h2><p>Добавьте цель, чтобы быстрее вернуться к подбору репетитора.</p></div>}
                {goalFeedback && <p role={goalFeedback.type === 'error' ? 'alert' : 'status'}>{goalFeedback.message}</p>}
                <form className="add-goal-form" onSubmit={saveGoal}>
                  <label className="visually-hidden" htmlFor="new-goal">Новая цель</label><input id="new-goal" name="goal" className="text-input" maxLength="120" minLength="2" required placeholder="Например, выучить испанский" /><button className="button button-outline button-small" type="submit" disabled={goalSaving}>{goalSaving ? 'Сохраняем…' : 'Сохранить цель'} <Check size={14} /></button>
                </form>
              </div>}
            </>
          )}
          {activeTab === 'settings' && (
            <><div className="cabinet-section-heading"><div><h2>Настройки профиля</h2><p>Обновите контакты и предпочтения для занятий.</p></div></div>
              {profileLoading && <p role="status">Загружаем настройки профиля…</p>}
              {profileError && <div className="api-error" role="alert">{profileError}<button type="button" onClick={reloadProfile}>Повторить</button></div>}
              {!profileLoading && !profileError && (
                <form className="settings-form" onSubmit={saveProfile}>
                  <label className="form-field">Имя<input className="text-input" name="name" defaultValue={profile.name} required /></label>
                  <label className="form-field">Контакт для связи<input className="text-input" name="contact" defaultValue={profile.contact} required /></label>
                  <label className="form-field">Предпочтительный формат<select className="text-input" name="preference" defaultValue={profile.preference}><option>Онлайн</option><option>Офлайн</option><option>Гибрид</option></select></label>
                  {profileFeedback && <p role={profileFeedback.type === 'error' ? 'alert' : 'status'}>{profileFeedback.message}</p>}
                  <button className="button button-dark" type="submit" disabled={profileSaving}>{profileSaving ? 'Сохраняем…' : 'Сохранить изменения'} <Check size={16} /></button>
                </form>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  )
}

export default StudentCabinetPage
