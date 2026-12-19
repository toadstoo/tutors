import { useState } from 'react'
import { ArrowDownRight, ArrowRight, ArrowUpRight, Check, ChevronRight, Search, Sparkles } from 'lucide-react'
import { Link, useNavigate, useOutletContext } from 'react-router-dom'
import SectionHeading from '../../components/SectionHeading.jsx'
import TutorCard from '../../components/TutorCard.jsx'
import styles from './HomePage.module.css'

function HomePage() {
  const [goal, setGoal] = useState('')
  const [suggestionsOpen, setSuggestionsOpen] = useState(false)
  const navigate = useNavigate()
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
  const normalizedGoal = goal.trim().toLocaleLowerCase('ru')
  const suggestions = normalizedGoal
    ? goals.filter((item) => `${item.title} ${item.subject}`.toLocaleLowerCase('ru').includes(normalizedGoal))
    : goals.slice(0, 3)

  const submitGoal = (event) => {
    event.preventDefault()
    navigate(`/wizard${goal.trim() ? `?goal=${encodeURIComponent(goal.trim())}` : ''}`)
  }

  const chooseGoal = (value) => {
    setGoal(value)
    setSuggestionsOpen(false)
    navigate(`/wizard?goal=${encodeURIComponent(value)}`)
  }

  return (
    <div className={styles.page}>
      <section className="home-hero">
        <div className="hero-grid">
          <div className="hero-copy">
            <span className="hero-note"><span className="note-star">✳</span> Учёба, которая подходит именно вам</span>
            <h1>Найдём того,<br />с кем <span className="highlight-word">получится</span></h1>
            <p className="hero-description">Подберём репетитора под вашу цель, темп и характер. Без долгих поисков — только те, кто правда подходит.</p>
            <form className="hero-search" onSubmit={submitGoal}>
              <label className="visually-hidden" htmlFor="goal-search">Какую цель хотите достичь?</label>
              <Search size={20} aria-hidden="true" />
              <input
                id="goal-search"
                value={goal}
                onChange={(event) => {
                  setGoal(event.target.value)
                  setSuggestionsOpen(true)
                }}
                onFocus={() => setSuggestionsOpen(true)}
                onBlur={() => window.setTimeout(() => setSuggestionsOpen(false), 120)}
                placeholder="Например, подготовка к ЕГЭ"
                autoComplete="off"
                aria-autocomplete="list"
                aria-expanded={suggestionsOpen && suggestions.length > 0}
                aria-controls="goal-suggestions"
              />
              <button className="button button-dark hero-search-button" type="submit">
                Подобрать <ArrowRight size={17} />
              </button>
              {suggestionsOpen && suggestions.length > 0 && (
                <ul className="goal-suggestions" id="goal-suggestions" role="listbox" aria-label="Популярные цели">
                  {suggestions.map((item) => (
                    <li key={item.slug}>
                      <button type="button" role="option" onMouseDown={() => chooseGoal(item.title)}>
                        <Search size={15} /><span>{item.title}<small>{item.subject}</small></span><ArrowUpRight size={15} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </form>
            <div className="hero-under-search">
              <span>Популярное:</span>
              {goals.slice(0, 2).map((item) => (
                <button key={item.slug} type="button" onClick={() => chooseGoal(item.title)}>{item.title}</button>
              ))}
            </div>
            {tutors.length > 0 && <div className="hero-proof">
              <div className="mini-avatars" aria-hidden="true">
                {tutors.slice(0, 3).map((tutor) => <span key={tutor.id}>{tutor.initials}</span>)}
                {tutors.length > 3 && <span>+{tutors.length - 3}</span>}
              </div>
              <p><strong>{tutors.length}</strong> преподавателей в каталоге</p>
            </div>}
          </div>
          <div className="hero-art" aria-label="Иллюстрация к подбору репетитора">
            <div className="hero-orbit orbit-one" />
            <div className="hero-orbit orbit-two" />
            <div className="hero-sun"><span>учимся<br />с интересом</span><Sparkles size={20} /></div>
            <div className="hero-note-card note-card-top">
              <span className="note-icon note-icon-green"><Check size={16} /></span>
              <span><strong>Цель найдена</strong><small>План уже готов</small></span>
            </div>
            <div className="hero-note-card note-card-bottom">
              <span className="note-icon note-icon-peach"><span>★</span></span>
              <span><strong>4.9 из 5</strong><small>средняя оценка учеников</small></span>
            </div>
            <div className="hero-art-caption">Маленькие шаги<br />ведут к большим целям <ArrowDownRight size={18} /></div>
            <div className="hero-shape shape-main"><span className="shape-face">☺</span></div>
            <div className="hero-shape shape-small"><span>✦</span></div>
            <div className="hero-shape shape-leaf"><span>✳</span></div>
          </div>
        </div>
      </section>

      <section className="goal-section container">
        <SectionHeading
          eyebrow="С чего начнём?"
          title="Цель задаёт направление"
          description="Выберите задачу — мы покажем преподавателей, которые помогут её решить."
          action={<Link className="text-link" to="/wizard">Подобрать по шагам <ArrowRight size={16} /></Link>}
        />
        {goalsLoading && <p role="status">Загружаем цели обучения…</p>}
        {goalsError && <div className="api-error" role="alert">{goalsError}<button type="button" onClick={reloadGoals}>Повторить</button></div>}
        {!goalsLoading && !goalsError && <div className="goal-grid">
          {goals.map((item, index) => (
            <Link className={`goal-card goal-card-${index + 1}`} to={`/goals/${item.slug}`} key={item.slug}>
              <span className="goal-index">0{index + 1}</span>
              <span className="goal-card-copy"><strong>{item.title}</strong><small>{item.subject}</small></span>
              <span className="goal-arrow"><ArrowUpRight size={17} /></span>
              <span className="goal-decoration" aria-hidden="true">{['↗', 'Aa', '✿', '∑'][index % 4]}</span>
            </Link>
          ))}
        </div>}
      </section>

      <section className="featured-section">
        <div className="container">
          <SectionHeading
            eyebrow="Уже рядом"
            title="Преподаватели, которых выбирают"
            description="Опытные, внимательные и с отзывами от настоящих учеников."
            action={<Link className="text-link" to="/catalog">Все преподаватели <ArrowRight size={16} /></Link>}
          />
          {tutorsLoading ? (
            <p role="status">Загружаем преподавателей…</p>
          ) : tutorsError ? (
            <div className="api-error" role="alert">{tutorsError}<button type="button" onClick={reloadTutors}>Повторить</button></div>
          ) : tutors.length ? (
            <div className="tutor-grid">
              {tutors.slice(0, 3).map((tutor) => (
              <TutorCard
                key={tutor.id}
                tutor={tutor}
                favorites={favorites}
                toggleFavorite={toggleFavorite}
                compareIds={compareIds}
                toggleCompare={toggleCompare}
              />
              ))}
            </div>
          ) : (
            <div className="empty-state"><p>Пока нет опубликованных преподавателей.</p></div>
          )}
        </div>
      </section>

      <section className="how-section container">
        <div className="how-heading">
          <span className="eyebrow">Всё просто</span>
          <h2>Три шага до<br />своего преподавателя</h2>
          <Link className="button button-outline" to="/wizard">Начать подбор <ArrowRight size={16} /></Link>
        </div>
        <div className="steps-list">
          <article className="step-card">
            <span className="step-number">01</span><span className="step-icon step-icon-yellow">◎</span>
            <h3>Расскажите о цели</h3><p>Экзамен, новый навык или желание разобраться в теме — подойдёт любая задача.</p>
            <ChevronRight className="step-arrow" size={18} />
          </article>
          <article className="step-card">
            <span className="step-number">02</span><span className="step-icon step-icon-pink">⌕</span>
            <h3>Выберите своего</h3><p>Сравните подход, отзывы и расписание. Решение всегда за вами.</p>
            <ChevronRight className="step-arrow" size={18} />
          </article>
          <article className="step-card">
            <span className="step-number">03</span><span className="step-icon step-icon-green">↗</span>
            <h3>Сделайте первый шаг</h3><p>Оставьте заявку — преподаватель подтвердит удобное время.</p>
          </article>
        </div>
      </section>

      <section className="bottom-cta container">
        <div><span className="eyebrow">Ваш следующий шаг</span><h2>У вас всё получится.<br /><span>Начнём?</span></h2></div>
        <div className="bottom-cta-action"><p>Подбор займёт всего пару минут.</p><Link className="button button-dark" to="/wizard">Найти своего репетитора <ArrowRight size={17} /></Link></div>
        <span className="cta-flower" aria-hidden="true">✿</span>
      </section>
    </div>
  )
}

export default HomePage
