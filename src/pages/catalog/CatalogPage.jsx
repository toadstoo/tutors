import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ArrowDownUp, ArrowRight, Check, ChevronDown, Heart, Search, SlidersHorizontal, X } from 'lucide-react'
import { Link, useNavigate, useOutletContext, useParams, useSearchParams } from 'react-router-dom'
import TutorAvatar from '../../components/TutorAvatar.jsx'
import TutorCard from '../../components/TutorCard.jsx'
import { api } from '../../api/client.js'
import { useApiRequest } from '../../hooks/useApiRequest.js'
import { formatPrice } from '../../utils/format.js'
import { matchesText } from '../../utils/matchesText.js'
import styles from './CatalogPage.module.css'

function CatalogPage() {
  const renderPhase = useRef('mount')
  const { slug } = useParams()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const {
    favorites,
    toggleFavorite,
    compareIds,
    toggleCompare,
    goals,
    goalsLoading,
    goalsError,
    reloadGoals,
  } = useOutletContext()
  const loadTutors = useCallback(() => api.tutors(), [])
  const { data: tutorResponse, loading, error, reload } = useApiRequest(loadTutors)
  const availableTutors = useMemo(() => tutorResponse?.items || [], [tutorResponse])
  const slugGoal = goals.find((item) => item.slug === slug)
  const [queryText, setQueryText] = useState(searchParams.get('q') || '')
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false)
  const selectedGoal = slugGoal?.title || searchParams.get('goal') || ''
  const isFavoritesOnly = searchParams.get('favorites') === 'true'
  const comparedTutors = availableTutors.filter((tutor) => compareIds.includes(tutor.id))
  const pageSize = 4
  const currentPage = Math.max(1, Number(searchParams.get('page') || 1))

  useEffect(() => {
    if (!import.meta.env.DEV) return
    const metrics = window.__tutorsCatalogProfiler || { mounts: 0, updates: 0 }
    if (renderPhase.current === 'mount') {
      metrics.mounts += 1
      renderPhase.current = 'update'
    } else {
      metrics.updates += 1
    }
    window.__tutorsCatalogProfiler = metrics
  })

  useEffect(() => {
    const currentQuery = searchParams.get('q') || ''
    if (queryText.trim() === currentQuery) return undefined

    const timer = window.setTimeout(() => {
      setSearchParams((current) => {
        const next = new URLSearchParams(current)
        if (queryText.trim()) next.set('q', queryText.trim())
        else next.delete('q')
        next.delete('page')
        return next
      }, { replace: true })
    }, 250)
    return () => window.clearTimeout(timer)
  }, [queryText, searchParams, setSearchParams])

  const updateFilter = (key, value) => {
    if (key === 'goal' && slug) {
      const next = new URLSearchParams(searchParams)
      next.delete('favorites')
      if (value) next.set('goal', value)
      else next.delete('goal')
      next.delete('page')
      navigate(`/catalog${next.size ? `?${next.toString()}` : ''}`)
      return
    }

    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      next.delete('favorites')
      next.delete('page')
      if (value) next.set(key, value)
      else next.delete(key)
      return next
    })
  }

  const clearFilters = () => {
    setQueryText('')
    if (slug) navigate('/catalog')
    else setSearchParams({})
  }

  const filteredTutors = useMemo(() => {
    const query = (searchParams.get('q') || queryText).toLocaleLowerCase('ru')
    const subject = searchParams.get('subject') || ''
    const format = searchParams.get('format') || ''
    const budget = searchParams.get('budget') || ''
    const minimumRating = searchParams.get('rating') || ''
    const level = searchParams.get('level') || ''
    const minimumExperience = searchParams.get('experience') || ''
    const language = searchParams.get('language') || ''
    const sort = searchParams.get('sort') || 'rating'

    const result = availableTutors.filter((tutor) => {
      const searchable = [tutor.name, ...tutor.subjects, ...tutor.goals].join(' ')
      const hasGoal = !selectedGoal || tutor.goals.some((goal) => matchesText(goal, selectedGoal, true))
      const hasQuery = !query || matchesText(searchable, query)
      const hasSubject = !subject || tutor.subjects.includes(subject)
      const hasFormat = !format || tutor.formats.includes(format)
      const hasLevel = !level || tutor.level === level
      const hasBudget = !budget || (budget === 'under-1600' && tutor.price <= 1600) || (budget === 'under-2000' && tutor.price <= 2000) || (budget === 'over-2000' && tutor.price >= 2000)
      const hasRating = !minimumRating || tutor.rating >= Number(minimumRating)
      const hasExperience = !minimumExperience || tutor.experience >= Number(minimumExperience)
      const hasLanguage = !language || tutor.languages.includes(language)
      const isFavorite = !isFavoritesOnly || favorites.includes(tutor.id)
      return hasGoal && hasQuery && hasSubject && hasFormat && hasLevel && hasBudget && hasRating && hasExperience && hasLanguage && isFavorite
    })

    return result.sort((first, second) => {
      if (sort === 'price-asc') return first.price - second.price
      if (sort === 'price-desc') return second.price - first.price
      if (sort === 'experience') return second.experience - first.experience
      if (sort === 'reviews') return second.reviews - first.reviews
      return second.rating - first.rating
    })
  }, [availableTutors, favorites, isFavoritesOnly, queryText, searchParams, selectedGoal])

  const title = isFavoritesOnly ? 'Избранные преподаватели' : selectedGoal ? `Репетиторы: ${selectedGoal}` : 'Найдите своего преподавателя'
  const hasFilters = Boolean(searchParams.get('subject') || searchParams.get('format') || searchParams.get('budget') || searchParams.get('rating') || searchParams.get('q') || searchParams.get('level') || searchParams.get('experience') || searchParams.get('language') || selectedGoal || isFavoritesOnly)
  const pageCount = Math.max(1, Math.ceil(filteredTutors.length / pageSize))
  const pageTutors = filteredTutors.slice((currentPage - 1) * pageSize, currentPage * pageSize)

  const goToPage = (page) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current)
      if (page > 1) next.set('page', String(page))
      else next.delete('page')
      return next
    })
  }

  return (
    <div className={`${styles.page} container`}>
      <div className="breadcrumbs"><Link to="/">Главная</Link><span>/</span><span>{isFavoritesOnly ? 'Избранное' : 'Каталог'}</span></div>
      <section className="catalog-intro">
        <div>
          <span className="eyebrow">{selectedGoal ? 'Подбор по вашей цели' : 'Все преподаватели'}</span>
          <h1>{title}</h1>
          <p>Проверенные специалисты, которые помогут двигаться к цели в вашем темпе.</p>
        </div>
        <div className="catalog-stamp"><span>В своём<br />темпе</span><span className="stamp-star">✳</span></div>
      </section>

      <div className="catalog-toolbar">
        <label className="catalog-search">
          <Search size={18} />
          <span className="visually-hidden">Поиск по имени, предмету или цели</span>
          <input value={queryText} onChange={(event) => setQueryText(event.target.value)} placeholder="Имя, предмет или цель" />
          {queryText && <button className="search-clear" type="button" aria-label="Очистить поиск" onClick={() => setQueryText('')}><X size={15} /></button>}
        </label>
        <button className="button button-outline filter-toggle" type="button" aria-expanded={mobileFiltersOpen} onClick={() => setMobileFiltersOpen((open) => !open)}>
          <SlidersHorizontal size={16} /> Фильтры <ChevronDown size={15} />
        </button>
        <label className="sort-control">
          <ArrowDownUp size={16} />
          <span className="visually-hidden">Сортировка</span>
          <select value={searchParams.get('sort') || 'rating'} onChange={(event) => updateFilter('sort', event.target.value)}>
            <option value="rating">Сначала лучшие</option>
            <option value="price-asc">Сначала дешевле</option>
            <option value="price-desc">Сначала дороже</option>
            <option value="experience">Больше опыта</option>
            <option value="reviews">Больше отзывов</option>
          </select>
        </label>
      </div>

      <div className={`catalog-layout${mobileFiltersOpen ? ' filters-open' : ''}`}>
        <aside className="filters-panel" aria-label="Фильтры поиска">
          <div className="filters-title"><h2><SlidersHorizontal size={18} /> Фильтры</h2>{hasFilters && <button type="button" onClick={clearFilters}>Сбросить</button>}</div>
          <label className="filter-field">Предмет
            <select value={searchParams.get('subject') || ''} onChange={(event) => updateFilter('subject', event.target.value)}>
              <option value="">Любой предмет</option>
              {Array.from(new Set(availableTutors.flatMap((tutor) => tutor.subjects))).sort().map((subject) => <option key={subject} value={subject}>{subject}</option>)}
            </select>
          </label>
          <label className="filter-field">Цель обучения
            <select value={slugGoal ? slugGoal.title : searchParams.get('goal') || ''} onChange={(event) => updateFilter('goal', event.target.value)}>
              <option value="">Любая цель</option>
              {goalsLoading && <option disabled>Загружаем цели…</option>}
              {goals.map((goal) => <option key={goal.slug} value={goal.title}>{goal.title}</option>)}
            </select>
          </label>
          {goalsError && <p className="field-error" role="alert">{goalsError} <button type="button" onClick={reloadGoals}>Повторить</button></p>}
          <label className="filter-field">Формат занятий
            <select value={searchParams.get('format') || ''} onChange={(event) => updateFilter('format', event.target.value)}>
              <option value="">Любой формат</option><option>Онлайн</option><option>Офлайн</option><option>Гибрид</option>
            </select>
          </label>
          <label className="filter-field">Уровень
            <select value={searchParams.get('level') || ''} onChange={(event) => updateFilter('level', event.target.value)}>
              <option value="">Любой уровень</option><option>Школьники</option><option>Взрослые</option>
            </select>
          </label>
          <label className="filter-field">Стоимость за занятие
            <select value={searchParams.get('budget') || ''} onChange={(event) => updateFilter('budget', event.target.value)}>
              <option value="">Любая стоимость</option><option value="under-1600">До 1 600 ₽</option><option value="under-2000">До 2 000 ₽</option><option value="over-2000">От 2 000 ₽</option>
            </select>
          </label>
          <label className="filter-field">Опыт преподавания
            <select value={searchParams.get('experience') || ''} onChange={(event) => updateFilter('experience', event.target.value)}>
              <option value="">Любой опыт</option><option value="3">От 3 лет</option><option value="5">От 5 лет</option><option value="10">От 10 лет</option>
            </select>
          </label>
          <label className="filter-field">Язык преподавания
            <select value={searchParams.get('language') || ''} onChange={(event) => updateFilter('language', event.target.value)}>
              <option value="">Любой язык</option>
              {Array.from(new Set(availableTutors.flatMap((tutor) => tutor.languages))).sort().map((language) => <option key={language}>{language}</option>)}
            </select>
          </label>
          <fieldset className="rating-filter">
            <legend>Рейтинг</legend>
            {[4.5, 4.8].map((rating) => (
              <label key={rating}><input type="radio" name="rating" value={rating} checked={searchParams.get('rating') === String(rating)} onChange={() => updateFilter('rating', String(rating))} /> <span>От {rating.toFixed(1)}</span></label>
            ))}
            {searchParams.get('rating') && <button type="button" onClick={() => updateFilter('rating', '')}>Любой рейтинг</button>}
          </fieldset>
          <div className="filter-note"><Heart size={15} /> Нажмите на сердечко, чтобы сохранить преподавателя</div>
        </aside>

        <section className="catalog-results" aria-live="polite">
          {loading && <div className="empty-state" role="status"><h2>Загружаем преподавателей…</h2><p>Это займёт несколько секунд.</p></div>}
          {!loading && error && <div className="empty-state" role="alert"><h2>Не удалось загрузить каталог</h2><p>{error}</p><button className="button button-dark" type="button" onClick={reload}>Повторить загрузку</button></div>}
          {!loading && !error && <>
          <div className="results-heading">
            <p><strong>{filteredTutors.length}</strong> {filteredTutors.length === 1 ? 'преподаватель найден' : filteredTutors.length >= 2 && filteredTutors.length <= 4 ? 'преподавателя найдены' : 'преподавателей найдено'}</p>
            {selectedGoal && <span className="active-filter">{selectedGoal}<button type="button" aria-label="Убрать фильтр цели" onClick={() => updateFilter('goal', '')}><X size={13} /></button></span>}
          </div>
          {filteredTutors.length > 0 ? (
            <div className="tutor-grid">
              {pageTutors.map((tutor) => (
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
            <div className="empty-state">
              <span className="empty-illustration">⌕</span>
              <h2>Пока никого не нашли</h2>
              <p>Попробуйте изменить запрос или убрать часть фильтров — подходящий преподаватель обязательно найдётся.</p>
              <button className="button button-dark" type="button" onClick={clearFilters}>Сбросить фильтры</button>
            </div>
          )}
          {pageCount > 1 && (
            <nav className="pagination" aria-label="Страницы каталога">
              <button type="button" disabled={currentPage === 1} onClick={() => goToPage(currentPage - 1)}>Назад</button>
              {Array.from({ length: pageCount }, (_, index) => index + 1).map((page) => (
                <button className={page === currentPage ? 'is-active' : ''} type="button" key={page} aria-current={page === currentPage ? 'page' : undefined} onClick={() => goToPage(page)}>{page}</button>
              ))}
              <button type="button" disabled={currentPage === pageCount} onClick={() => goToPage(currentPage + 1)}>Дальше <ArrowRight size={14} /></button>
            </nav>
          )}
          </>}
        </section>
      </div>

      {comparedTutors.length > 0 && (
        <section className="comparison-section" id="comparison">
          <div className="comparison-heading">
            <div><span className="eyebrow">Всё наглядно</span><h2>Сравнить преподавателей <span>({comparedTutors.length}/3)</span></h2></div>
            <button className="text-button" type="button" onClick={() => comparedTutors.forEach((tutor) => toggleCompare(tutor.id))}>Очистить сравнение <X size={15} /></button>
          </div>
          <div className="comparison-scroll">
            <table className="comparison-table">
              <thead><tr><th scope="col">Критерий</th>{comparedTutors.map((tutor) => <th scope="col" key={tutor.id}><div className="comparison-person"><TutorAvatar tutor={tutor} size="small" /><span>{tutor.name}</span><button type="button" aria-label={`Убрать ${tutor.name} из сравнения`} onClick={() => toggleCompare(tutor.id)}><X size={14} /></button></div></th>)}</tr></thead>
              <tbody>
                <tr><th scope="row">Предмет</th>{comparedTutors.map((tutor) => <td key={tutor.id}>{tutor.subject}</td>)}</tr>
                <tr><th scope="row">Рейтинг</th>{comparedTutors.map((tutor) => <td key={tutor.id}>★ {tutor.rating.toFixed(2)} <small>({tutor.reviews})</small></td>)}</tr>
                <tr><th scope="row">Опыт</th>{comparedTutors.map((tutor) => <td key={tutor.id}>{tutor.experience} лет</td>)}</tr>
                <tr><th scope="row">Стоимость</th>{comparedTutors.map((tutor) => <td key={tutor.id}>{formatPrice(tutor.price)} ₽</td>)}</tr>
                <tr><th scope="row">Формат</th>{comparedTutors.map((tutor) => <td key={tutor.id}>{tutor.formats.join(', ')}</td>)}</tr>
                <tr><th scope="row">Профиль</th>{comparedTutors.map((tutor) => <td key={tutor.id}><Link className="text-link" to={`/tutors/${tutor.id}`}>Подробнее <ArrowRight size={14} /></Link></td>)}</tr>
              </tbody>
            </table>
          </div>
        </section>
      )}
      {compareIds.length >= 3 && <p className="compare-limit"><Check size={15} /> Выбраны 3 преподавателя — это максимум для сравнения.</p>}
    </div>
  )
}

export default CatalogPage
