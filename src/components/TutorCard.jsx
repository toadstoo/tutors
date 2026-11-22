import { ArrowUpRight, Clock3, Heart, Scale, Star } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatPrice } from '../utils/format.js'
import TutorAvatar from './TutorAvatar.jsx'

function TutorCard({ tutor, favorites = [], toggleFavorite, compareIds = [], toggleCompare }) {
  const isFavorite = favorites.includes(tutor.id)
  const isCompared = compareIds.includes(tutor.id)

  return (
    <article className="tutor-card">
      <div className="tutor-card-top">
        <Link className="tutor-card-person" to={`/tutors/${tutor.id}`}>
          <TutorAvatar tutor={tutor} />
          <span className="tutor-name-wrap">
            <span className="tutor-name">{tutor.name}</span>
            <span className="tutor-subject">{tutor.subject}</span>
          </span>
        </Link>
        <button
          className={`card-icon-button${isFavorite ? ' is-favorite' : ''}`}
          type="button"
          aria-label={isFavorite ? `Убрать ${tutor.name} из избранного` : `Добавить ${tutor.name} в избранное`}
          aria-pressed={isFavorite}
          onClick={() => toggleFavorite?.(tutor.id)}
        >
          <Heart size={19} fill={isFavorite ? 'currentColor' : 'none'} />
        </button>
      </div>
      <div className="tutor-card-rating">
        <span className="rating"><Star size={15} fill="currentColor" /> {tutor.rating.toFixed(2)}</span>
        <span className="rating-reviews">{tutor.reviews} отзывов</span>
        <span className="rating-experience">{tutor.experience} лет опыта</span>
      </div>
      <p className="tutor-card-description">{tutor.shortDescription}</p>
      <div className="tutor-card-tags">
        {tutor.goals.slice(0, 2).map((goal) => <span className="soft-tag" key={goal}>{goal}</span>)}
      </div>
      <div className="tutor-card-bottom">
        <div>
          <p className="price-label">Занятие · {tutor.duration} мин</p>
          <p className="price-value">{formatPrice(tutor.price)} ₽ <span>/ урок</span></p>
        </div>
        <span className="next-slot"><Clock3 size={14} /> {tutor.nextSlot}</span>
      </div>
      <div className="tutor-card-actions">
        <Link className="button button-dark button-full" to={`/tutors/${tutor.id}`}>
          Смотреть профиль <ArrowUpRight size={16} />
        </Link>
        {toggleCompare && (
          <button
            className={`compare-button${isCompared ? ' is-selected' : ''}`}
            type="button"
            aria-pressed={isCompared}
            onClick={() => toggleCompare(tutor.id)}
          >
            <Scale size={15} /> {isCompared ? 'В сравнении' : 'Сравнить'}
          </button>
        )}
      </div>
    </article>
  )
}

export default TutorCard
