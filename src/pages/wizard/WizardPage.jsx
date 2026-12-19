import { useMemo, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, RotateCcw, Sparkles } from 'lucide-react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import TutorCard from '../../components/TutorCard.jsx'
import { usePersistentState } from '../../hooks/usePersistentState.js'
import { matchesText } from '../../utils/matchesText.js'
import styles from './WizardPage.module.css'

const emptyDraft = { step: 0, goal: '', subject: '', level: '', format: '', budget: '' }

function WizardPage() {
  const [searchParams] = useSearchParams()
  const [draft, setDraft] = usePersistentState('tutor-wizard-draft', {
    ...emptyDraft,
    goal: searchParams.get('goal') || '',
  })
  const [error, setError] = useState('')
  const {
    favorites,
    toggleFavorite,
    compareIds,
    toggleCompare,
    goals,
    goalsLoading,
    goalsError,
    reloadGoals,
    tutors,
    tutorsLoading,
    tutorsError,
    reloadTutors,
  } = useOutletContext()
  const currentStep = Math.min(draft.step, 3)
  const stepIsValid = currentStep === 0
    ? Boolean(draft.goal.trim())
    : currentStep === 1
      ? Boolean(draft.subject && draft.level)
      : currentStep === 2
        ? Boolean(draft.format && draft.budget)
        : true
  const validationMessage = error || (!stepIsValid
    ? currentStep === 0
      ? 'Укажите цель обучения, чтобы продолжить.'
      : currentStep === 1
        ? 'Выберите предмет и уровень подготовки.'
        : 'Выберите формат занятий и бюджет.'
    : '')
  const validationHintId = validationMessage ? 'wizard-step-hint' : undefined

  const recommendations = useMemo(() => tutors
    .filter((tutor) => {
      const goalMatches = !draft.goal || matchesText([...tutor.goals, ...tutor.subjects].join(' '), draft.goal)
      const subjectMatches = !draft.subject || tutor.subjects.includes(draft.subject)
      const formatMatches = !draft.format || tutor.formats.includes(draft.format)
      const budgetMatches = !draft.budget || tutor.price <= Number(draft.budget)
      return goalMatches && subjectMatches && formatMatches && budgetMatches
    })
    .sort((a, b) => b.rating - a.rating), [draft, tutors])

  const updateDraft = (key, value) => {
    setDraft((current) => ({ ...current, [key]: value }))
    setError('')
  }

  const goNext = () => {
    if (currentStep === 0 && !draft.goal.trim()) return setError('Расскажите, к чему хотите прийти.')
    if (currentStep === 1 && (!draft.subject || !draft.level)) return setError('Выберите предмет и уровень подготовки.')
    if (currentStep === 2 && (!draft.format || !draft.budget)) return setError('Выберите формат занятий и бюджет.')
    setDraft((current) => ({ ...current, step: currentStep + 1 }))
    setError('')
  }

  const goBack = () => {
    setDraft((current) => ({ ...current, step: Math.max(0, currentStep - 1) }))
    setError('')
  }

  const startOver = () => {
    setDraft(emptyDraft)
    setError('')
  }

  return (
    <div className={`${styles.page} container`}>
      <div className="breadcrumbs"><Link to="/">Главная</Link><span>/</span><span>Подбор по цели</span></div>
      <div className="wizard-shell">
        <aside className="wizard-sidebar">
          <span className="eyebrow">Персональный подбор</span>
          <h1>Начнём<br />с вашей цели</h1>
          <p>Ответьте на несколько вопросов — мы покажем преподавателей, которые подходят именно вам.</p>
          <div className="wizard-progress">
            {['Цель обучения', 'Предмет и уровень', 'Формат и бюджет', 'Ваши совпадения'].map((step, index) => (
              <div className={`wizard-progress-step${index === currentStep ? ' is-current' : ''}${index < currentStep ? ' is-done' : ''}`} key={step}>
                <span>{index < currentStep ? <Check size={14} /> : `0${index + 1}`}</span><strong>{step}</strong>
              </div>
            ))}
          </div>
          <div className="wizard-sidebar-note"><Sparkles size={18} /><span>Здесь нет неправильных ответов. Можно менять выбор на каждом шаге.</span></div>
        </aside>
        <section className="wizard-content" aria-live="polite">
          {currentStep < 3 ? (
            <>
              <div className="wizard-step-label">Шаг 0{currentStep + 1} из 03</div>
              {currentStep === 0 && (
                <div className="wizard-step">
                  <h2>Чего хочется достичь?</h2><p>Можно выбрать готовую цель или написать свою.</p>
                  <label className="field-label" htmlFor="wizard-goal">Ваша цель</label>
                  <input className="text-input" id="wizard-goal" value={draft.goal} onChange={(event) => updateDraft('goal', event.target.value)} placeholder="Например, сдать ЕГЭ на 85 баллов" aria-invalid={!stepIsValid} aria-describedby={validationHintId} required />
                  {goalsLoading && <p role="status">Загружаем варианты целей…</p>}
                  {goalsError && <p className="api-error" role="alert">{goalsError}<button type="button" onClick={reloadGoals}>Повторить</button></p>}
                  <div className="wizard-quick-picks"><span>Или выберите популярное</span><div>{goals.map((goal) => <button className={draft.goal === goal.title ? 'is-selected' : ''} type="button" key={goal.slug} onClick={() => updateDraft('goal', goal.title)}>{goal.title}</button>)}</div></div>
                </div>
              )}
              {currentStep === 1 && (
                <div className="wizard-step">
                  <h2>С чем будем разбираться?</h2><p>Выберите предмет и текущий уровень — так подбор будет точнее.</p>
                  <label className="field-label" htmlFor="wizard-subject">Предмет</label>
                  <select className="text-input" id="wizard-subject" value={draft.subject} onChange={(event) => updateDraft('subject', event.target.value)} aria-invalid={!draft.subject} aria-describedby={validationHintId} required>
                    <option value="">Выберите предмет</option>{Array.from(new Set(tutors.flatMap((tutor) => tutor.subjects))).sort().map((subject) => <option key={subject}>{subject}</option>)}
                  </select>
                  <span className="field-label">Уровень подготовки</span>
                  <div className="choice-grid">
                    {['Начинаю с нуля', 'Есть база, хочу выше', 'Готовлюсь к экзамену'].map((level) => <button className={`choice-card${draft.level === level ? ' is-selected' : ''}`} type="button" key={level} aria-pressed={draft.level === level} aria-describedby={validationHintId} onClick={() => updateDraft('level', level)}>{level}{draft.level === level && <Check size={16} />}</button>)}
                  </div>
                </div>
              )}
              {currentStep === 2 && (
                <div className="wizard-step">
                  <h2>Как вам удобно заниматься?</h2><p>Условия можно будет обсудить с преподавателем после заявки.</p>
                  <span className="field-label">Формат занятий</span>
                  <div className="choice-grid choice-grid-two">
                    {['Онлайн', 'Офлайн', 'Гибрид'].map((format) => <button className={`choice-card${draft.format === format ? ' is-selected' : ''}`} type="button" key={format} aria-pressed={draft.format === format} aria-describedby={validationHintId} onClick={() => updateDraft('format', format)}>{format}{draft.format === format && <Check size={16} />}</button>)}
                  </div>
                  <label className="field-label" htmlFor="wizard-budget">Комфортный бюджет за занятие</label>
                  <select className="text-input" id="wizard-budget" value={draft.budget} onChange={(event) => updateDraft('budget', event.target.value)} aria-invalid={!draft.budget} aria-describedby={validationHintId} required>
                    <option value="">Выберите диапазон</option><option value="1600">До 1 600 ₽</option><option value="2000">До 2 000 ₽</option><option value="3000">До 3 000 ₽</option><option value="99999">Бюджет не важен</option>
                  </select>
                </div>
              )}
              {validationMessage && <p className={error ? 'form-error' : 'field-hint'} id="wizard-step-hint" role={error ? 'alert' : 'status'}>{validationMessage}</p>}
              <div className="wizard-actions">
                {currentStep > 0 ? <button className="button button-outline" type="button" onClick={goBack}><ArrowLeft size={16} /> Назад</button> : <span />}
                <button className="button button-dark" type="button" onClick={goNext} disabled={!stepIsValid}>Продолжить <ArrowRight size={16} /></button>
              </div>
              <div className="wizard-save-note"><Check size={14} /> Ваш прогресс сохраняется автоматически</div>
            </>
          ) : (
            <div className="wizard-results">
              <div className="wizard-result-title"><span className="result-sparkle"><Sparkles size={19} /></span><span className="eyebrow">Подбор готов</span><h2>Кажется, мы нашли пару</h2><p>Совпадения по цели «{draft.goal}» и выбранным условиям.</p></div>
              <div className="match-criteria"><span><Check size={14} /> {draft.subject}</span><span><Check size={14} /> {draft.format}</span><span><Check size={14} /> До {Number(draft.budget).toLocaleString('ru-RU')} ₽</span></div>
              {tutorsLoading ? (
                <p role="status">Загружаем преподавателей…</p>
              ) : tutorsError ? (
                <div className="api-error" role="alert">{tutorsError}<button type="button" onClick={reloadTutors}>Повторить</button></div>
              ) : recommendations.length ? (
                <div className="tutor-grid wizard-tutor-grid">{recommendations.map((tutor) => <TutorCard key={tutor.id} tutor={tutor} favorites={favorites} toggleFavorite={toggleFavorite} compareIds={compareIds} toggleCompare={toggleCompare} />)}</div>
              ) : (
                <div className="empty-state wizard-empty"><h2>Нужно чуть больше вариантов</h2><p>Попробуйте изменить формат или бюджет — возможно, так найдётся идеальное совпадение.</p><button className="button button-outline" type="button" onClick={goBack}><ArrowLeft size={15} /> Изменить условия</button></div>
              )}
              <button className="wizard-reset" type="button" onClick={startOver}><RotateCcw size={15} /> Начать подбор заново</button>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

export default WizardPage
