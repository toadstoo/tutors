import { useCallback, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, ShieldCheck } from 'lucide-react'
import { Link, useLocation, useOutletContext, useParams, useSearchParams } from 'react-router-dom'
import { api } from '../../api/client.js'
import TutorAvatar from '../../components/TutorAvatar.jsx'
import { useApiRequest } from '../../hooks/useApiRequest.js'
import { formatDate, formatPrice, formatSlot, formatSlotTime } from '../../utils/format.js'
import styles from './BookingPage.module.css'
import notFoundStyles from '../not-found/NotFoundPage.module.css'

function BookingPage() {
  const { tutorId } = useParams()
  const loadTutor = useCallback(() => api.tutor(tutorId), [tutorId])
  const { data: tutor, loading, error: tutorError, reload } = useApiRequest(loadTutor)
  const { auth } = useOutletContext()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const [slot, setSlot] = useState(searchParams.get('slot') || '')
  const [contactError, setContactError] = useState('')
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submittedBooking, setSubmittedBooking] = useState(null)
  const activeSlot = tutor?.schedule.includes(slot) ? slot : tutor?.schedule[0] || ''

  if (loading) {
    return <div className={`${styles.page} container empty-state`} role="status"><h1>Загружаем форму заявки…</h1></div>
  }

  if (tutorError) {
    return <div className={`${styles.page} container empty-state`} role="alert"><h1>Не удалось загрузить данные</h1><p>{tutorError}</p><button className="button button-dark" type="button" onClick={reload}>Повторить загрузку</button></div>
  }

  if (!tutor) {
    return <div className={`${notFoundStyles.page} container`}><h1>Не удалось найти преподавателя</h1><Link className="button button-dark" to="/catalog">Вернуться в каталог <ArrowRight size={16} /></Link></div>
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setContactError('')
    setSubmitError('')
    const formData = new FormData(event.currentTarget)
    const contact = String(formData.get('contact') || '').trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact) && !/^[+()\d\s-]{7,}$/.test(contact)) {
      setContactError('Введите корректный телефон или e-mail.')
      return
    }

    setSubmitting(true)
    try {
      const request = {
        tutorId: tutor.id,
        studentName: String(formData.get('name')).trim(),
        contact,
        subject: String(formData.get('subject')),
        goal: String(formData.get('goal')).trim(),
        date: String(formData.get('date')),
        slot: activeSlot,
        format: String(formData.get('format')),
      }
      const response = await api.createBooking(request)
      const booking = { ...request, id: response.id, time: activeSlot, status: response.status }
      setSubmittedBooking(booking)
    } catch (requestError) {
      setSubmitError(requestError instanceof Error ? requestError.message : 'Не удалось отправить заявку.')
    } finally {
      setSubmitting(false)
    }
  }

  if (submittedBooking) {
    return (
      <div className={`${styles.success} container`}>
        <div className="success-mark"><Check size={30} /></div>
        <span className="eyebrow">Заявка отправлена</span>
        <h1>Первый шаг уже сделан!</h1>
        <p>Мы сохранили заявку <strong>№ {submittedBooking.id}</strong> к преподавателю {tutor.name}. Её статус можно посмотреть в личном кабинете.</p>
        <div className="success-summary"><TutorAvatar tutor={tutor} size="small" /><span><strong>{tutor.name}</strong><small>{submittedBooking.subject} · {formatDate(submittedBooking.date)} в {formatSlotTime(submittedBooking.time)}</small></span><span className="status-pill status-sent">Отправлена</span></div>
        <div className="success-actions"><Link className="button button-dark" to="/cabinet/student">Перейти к заявкам <ArrowRight size={16} /></Link><Link className="text-link" to="/catalog">Вернуться к поиску</Link></div>
      </div>
    )
  }

  return (
    <div className={`${styles.page} container`}>
      <div className="breadcrumbs"><Link to="/">Главная</Link><span>/</span><Link to={`/tutors/${tutor.id}`}>{tutor.name}</Link><span>/</span><span>Заявка</span></div>
      <Link className="back-link" to={`/tutors/${tutor.id}`}><ArrowLeft size={16} /> Вернуться в профиль</Link>
      <div className="booking-layout">
        <section className="booking-form-panel">
          <span className="eyebrow">Остался один шаг</span>
          <h1>Заявка на занятие</h1>
          <p className="booking-lead">Расскажите немного о себе — преподаватель свяжется с вами и подтвердит удобное время.</p>
          {!auth.isAuthenticated && <p className="field-hint">Для отправки заявки <Link to="/login" state={{ from: `${location.pathname}${location.search}` }}>войдите в аккаунт ученика</Link>.</p>}
          <form className="booking-form" onSubmit={handleSubmit}>
            <div className="form-row">
              <label className="form-field">Как к вам обращаться
                <input className="text-input" name="name" required minLength="2" placeholder="Ваше имя" autoComplete="name" />
              </label>
              <label className="form-field">Телефон или e-mail
                <input className="text-input" name="contact" required placeholder="+7 900 000-00-00 или email" autoComplete="email" aria-invalid={Boolean(contactError)} aria-describedby={contactError ? 'contact-error' : undefined} />
                {contactError && <span className="field-error" id="contact-error" role="alert">{contactError}</span>}
              </label>
            </div>
            <div className="form-row">
              <label className="form-field">Предмет
                <select className="text-input" name="subject" defaultValue={tutor.subjects[0]}>{tutor.subjects.map((subject) => <option key={subject}>{subject}</option>)}</select>
              </label>
              <label className="form-field">Формат занятия
                <select className="text-input" name="format" defaultValue={tutor.formats[0]}>{tutor.formats.map((format) => <option key={format}>{format}</option>)}</select>
              </label>
            </div>
            <label className="form-field">Ваша цель
              <input className="text-input" name="goal" required placeholder="Например, подготовка к ЕГЭ" />
            </label>
            <div className="form-row">
              <label className="form-field">Желаемая дата
                <input className="text-input" name="date" type="date" min={new Date().toISOString().slice(0, 10)} required />
              </label>
              <label className="form-field">Удобное время
                <select className="text-input" value={slot} onChange={(event) => setSlot(event.target.value)} aria-label="Выберите удобное время" required>
                  {tutor.schedule.length ? tutor.schedule.map((item) => <option key={item} value={item}>{formatSlot(item)}</option>) : <option value="">Нет свободных слотов</option>}
                </select>
              </label>
            </div>
            <label className="consent-check"><input type="checkbox" required /><span>Я согласен(на) на обработку персональных данных и принимаю <a href="#privacy-note">условия обработки</a>.</span></label>
            <p className="privacy-note" id="privacy-note">Данные используются только для связи по заявке. Заявка сохраняется на сервере платформы.</p>
            {submitError && <p className="field-error" role="alert">{submitError}</p>}
            <button className="button button-dark booking-submit" type="submit" disabled={!tutor.schedule.length || !auth.isAuthenticated || submitting}>
              {submitting ? 'Отправляем…' : 'Отправить заявку'} <ArrowRight size={16} />
            </button>
          </form>
        </section>
        <aside className="booking-aside">
          <div className="booking-aside-card">
            <span className="eyebrow">Вы выбрали</span>
            <div className="booking-tutor-summary"><TutorAvatar tutor={tutor} /><span><strong>{tutor.name}</strong><small>{tutor.subjects.join(' · ')}</small></span></div>
            <div className="booking-aside-row"><span>Занятие</span><strong>{formatPrice(tutor.price)} ₽ / {tutor.duration} мин</strong></div>
            <div className="booking-aside-row"><span>Время</span><strong>{formatSlotTime(activeSlot)}</strong></div>
            <div className="booking-aside-divider" />
            <p className="booking-aside-reassure"><ShieldCheck size={17} /> Заявка не резервирует слот и ни к чему не обязывает. Время подтвердит преподаватель.</p>
          </div>
          <div className="booking-help"><span>Есть вопросы?</span><p>Можно написать преподавателю после подтверждения занятия.</p></div>
        </aside>
      </div>
    </div>
  )
}

export default BookingPage
