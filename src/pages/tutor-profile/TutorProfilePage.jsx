import { useCallback, useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, BadgeCheck, CalendarDays, Check, Clock3, MapPin, MessageCircle, Star } from 'lucide-react'
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom'
import TutorAvatar from '../../components/TutorAvatar.jsx'
import { api } from '../../api/client.js'
import { useApiRequest } from '../../hooks/useApiRequest.js'
import { formatPrice } from '../../utils/format.js'
import styles from './TutorProfilePage.module.css'
import notFoundStyles from '../not-found/NotFoundPage.module.css'

function TutorProfilePage() {
  const { id } = useParams()
  const { favorites, toggleFavorite, tutorProfile, tutorSlots, tutorPhotoUrl } = useOutletContext()
  const loadTutor = useCallback(() => api.tutor(id), [id])
  const { data: selectedTutor, loading, error, reload } = useApiRequest(loadTutor)
  const tutor = useMemo(() => selectedTutor?.id === 'maria-smirnova'
    ? { ...selectedTutor, ...tutorProfile, schedule: tutorSlots }
    : selectedTutor, [selectedTutor, tutorProfile, tutorSlots])
  const [selectedSlot, setSelectedSlot] = useState('')
  const activeSlot = tutor?.schedule.includes(selectedSlot) ? selectedSlot : tutor?.schedule[0] || ''
  const [reviewPage, setReviewPage] = useState(1)
  const navigate = useNavigate()
  const reviewsPerPage = 2
  const reviewPageCount = Math.max(1, Math.ceil((tutor?.reviewsList.length || 0) / reviewsPerPage))
  const visibleReviews = tutor?.reviewsList.slice((Math.min(reviewPage, reviewPageCount) - 1) * reviewsPerPage, Math.min(reviewPage, reviewPageCount) * reviewsPerPage) || []

  if (loading) {
    return <div className={`${styles.page} container empty-state`} role="status"><h1>Загружаем профиль…</h1></div>
  }

  if (error) {
    return <div className={`${styles.page} container empty-state`} role="alert"><h1>Не удалось загрузить профиль</h1><p>{error}</p><button className="button button-dark" type="button" onClick={reload}>Повторить загрузку</button></div>
  }

  if (!tutor) {
    return (
      <div className={`${notFoundStyles.page} container`}>
        <span className="eyebrow">Профиль не найден</span>
        <h1>Кажется, эта страница потерялась</h1>
        <Link className="button button-dark" to="/catalog">Вернуться в каталог <ArrowRight size={16} /></Link>
      </div>
    )
  }

  const handleBooking = () => {
    navigate(`/booking/${tutor.id}?slot=${encodeURIComponent(activeSlot)}`)
  }

  return (
    <div className={`${styles.page} container`}>
      <div className="breadcrumbs"><Link to="/">Главная</Link><span>/</span><Link to="/catalog">Преподаватели</Link><span>/</span><span>{tutor.name}</span></div>
      <Link className="back-link" to="/catalog"><ArrowLeft size={16} /> Все преподаватели</Link>
      <section className="profile-hero">
        <div className="profile-main">
          <div className="profile-person">
            <TutorAvatar tutor={tutor} size="large" photoUrl={tutorPhotoUrl} />
            <div>
              <span className="profile-status"><span /> Открыт к новым ученикам</span>
              <h1>{tutor.name}</h1>
              <p>{tutor.subjects.join(' · ')}</p>
              <div className="profile-meta">
                <span><Star size={16} fill="currentColor" /> <strong>{tutor.rating.toFixed(2)}</strong> <a href="#reviews">{tutor.reviews} отзывов</a></span>
                <span><BadgeCheck size={16} /> Проверенный преподаватель</span>
                <span><MapPin size={16} /> {tutor.location}</span>
              </div>
            </div>
          </div>
          <div className="profile-intro">
            <span className="eyebrow">Давайте знакомиться</span>
            <h2>Учёба может быть спокойной — и результативной</h2>
            <p>{tutor.description}</p>
            <div className="profile-subjects">
              {tutor.goals.map((goal) => <span className="soft-tag" key={goal}>{goal}</span>)}
            </div>
          </div>
          <div className="profile-details-grid">
            <div className="profile-detail"><span>Опыт преподавания</span><strong>{tutor.experience} лет</strong></div>
            <div className="profile-detail"><span>Формат занятий</span><strong>{tutor.formats.join(', ')}</strong></div>
            <div className="profile-detail"><span>Язык занятий</span><strong>{tutor.languages.join(', ')}</strong></div>
            <div className="profile-detail"><span>Образование</span><strong>{tutor.education}</strong></div>
          </div>
          <section className="profile-reviews" id="reviews">
            <div className="profile-reviews-heading"><div><span className="eyebrow">Слова учеников</span><h2>Отзывы <span>({tutor.reviews})</span></h2></div><span className="rating"><Star size={16} fill="currentColor" /> {tutor.rating.toFixed(2)}</span></div>
            <div className="reviews-list">
              {visibleReviews.map((review) => (
                <article className="review-card" key={review.author}>
                  <div className="review-top"><span className="review-avatar">{review.author.slice(0, 1)}</span><div><strong>{review.author}</strong><span className="review-stars" aria-label={`Оценка ${review.rating} из 5`}>{'★'.repeat(review.rating)}</span></div></div>
                  <p>{review.text}</p>
                </article>
              ))}
            </div>
            {reviewPageCount > 1 && <nav className="review-pagination" aria-label="Страницы отзывов"><button type="button" disabled={reviewPage <= 1} onClick={() => setReviewPage((current) => current - 1)}>Назад</button><span aria-live="polite">Страница {Math.min(reviewPage, reviewPageCount)} из {reviewPageCount}</span><button type="button" disabled={reviewPage >= reviewPageCount} onClick={() => setReviewPage((current) => current + 1)}>Дальше</button></nav>}
            <p className="review-note"><MessageCircle size={15} /> Отзывы оставляют только ученики, завершившие занятия.</p>
          </section>
        </div>
        <aside className="booking-card">
          <div className="booking-card-price"><span>Стоимость занятия</span><strong>{formatPrice(tutor.price)} ₽</strong><small>за {tutor.duration} минут</small></div>
          <div className="booking-card-divider" />
          <div className="slots-heading"><strong>Ближайшее время</strong><span><Clock3 size={14} /> мест немного</span></div>
          {tutor.schedule.length ? <div className="slot-options" role="radiogroup" aria-label="Выберите время занятия">
            {tutor.schedule.map((slot) => (
              <button
                type="button"
                className={`slot-option${activeSlot === slot ? ' is-selected' : ''}`}
                key={slot}
                aria-pressed={activeSlot === slot}
                onClick={() => setSelectedSlot(slot)}
              >
                <CalendarDays size={15} /> {slot}{activeSlot === slot && <Check size={15} />}
              </button>
            ))}
          </div> : <p className="no-slots-note">Сейчас нет свободного времени. Загляните позже.</p>}
          <button className="button button-dark button-full booking-submit" type="button" onClick={handleBooking} disabled={!tutor.schedule.length}>Оставить заявку <ArrowRight size={16} /></button>
          <button className={`favorite-profile${favorites.includes(tutor.id) ? ' is-favorite' : ''}`} type="button" aria-pressed={favorites.includes(tutor.id)} onClick={() => toggleFavorite(tutor.id)}>
            <span>{favorites.includes(tutor.id) ? 'В избранном' : 'Добавить в избранное'}</span><span>{favorites.includes(tutor.id) ? '♥' : '♡'}</span>
          </button>
          <div className="booking-reassurance"><Check size={15} /> Заявка не обязывает к оплате</div>
        </aside>
      </section>
    </div>
  )
}

export default TutorProfilePage
