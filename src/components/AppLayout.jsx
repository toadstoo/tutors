import { useCallback, useEffect, useState } from 'react'
import { ArrowRight, BookOpen, Heart, Menu, X } from 'lucide-react'
import { Link, NavLink, Outlet } from 'react-router-dom'
import { API_SESSION_EXPIRED_EVENT, api } from '../api/client.js'
import { useApiRequest } from '../hooks/useApiRequest.js'
import { usePersistentState } from '../hooks/usePersistentState.js'

function AppLayout() {
  const [guestFavorites, setGuestFavorites] = usePersistentState('tutor-favorites', [])
  const [compareIds, setCompareIds] = usePersistentState('tutor-compare', [])
  const [auth, setAuth] = usePersistentState('tutor-demo-auth', { isAuthenticated: false, role: 'student', name: '' })
  const canSyncFavorites = auth.isAuthenticated && auth.role === 'student'
  const loadFavorites = useCallback(
    () => canSyncFavorites ? api.favorites() : Promise.resolve({ items: [] }),
    [canSyncFavorites],
  )
  const { data: favoriteResponse, reload: reloadFavorites } = useApiRequest(loadFavorites)
  const favorites = canSyncFavorites ? favoriteResponse?.items || [] : guestFavorites
  const loadGoals = useCallback(() => api.goalCatalog(), [])
  const {
    data: goalResponse,
    loading: goalsLoading,
    error: goalsError,
    reload: reloadGoals,
  } = useApiRequest(loadGoals)
  const goals = goalResponse?.items || []
  const loadTutors = useCallback(() => api.tutors(), [])
  const {
    data: tutorResponse,
    loading: tutorsLoading,
    error: tutorsError,
    reload: reloadTutors,
  } = useApiRequest(loadTutors)
  const tutors = tutorResponse?.items || []
  const [tutorPhotoUrl, setTutorPhotoUrl] = useState('')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [appError, setAppError] = useState('')
  const selectedTutors = tutors.filter((tutor) => compareIds.includes(tutor.id))

  useEffect(() => {
    if (!tutorPhotoUrl) return undefined
    return () => URL.revokeObjectURL(tutorPhotoUrl)
  }, [tutorPhotoUrl])

  useEffect(() => {
    const handleSessionExpired = () => {
      setAuth({ isAuthenticated: false, role: 'student', name: '' })
      setAppError('Срок действия сессии истёк. Войдите в аккаунт снова.')
    }
    window.addEventListener(API_SESSION_EXPIRED_EVENT, handleSessionExpired)
    return () => window.removeEventListener(API_SESSION_EXPIRED_EVENT, handleSessionExpired)
  }, [setAuth])

  const toggleFavorite = async (id) => {
    if (!canSyncFavorites) {
      setGuestFavorites((current) =>
        current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
      )
      return
    }

    try {
      if (favorites.includes(id)) await api.removeFavorite(id)
      else await api.addFavorite(id)
      if (!await reloadFavorites()) throw new Error('Изменение сохранено, но список избранного не удалось обновить.')
      setAppError('')
    } catch (error) {
      setAppError(error instanceof Error ? error.message : 'Не удалось изменить избранное.')
    }
  }

  const toggleCompare = (id) => {
    setCompareIds((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id)
      if (current.length >= 3) return current
      return [...current, id]
    })
  }

  const closeMenu = () => setMobileMenuOpen(false)
  const updateAuth = useCallback((nextAuth) => {
    setAuth(nextAuth)
    if (nextAuth.isAuthenticated) setAppError('')
  }, [setAuth])
  const logout = () => {
    window.localStorage.removeItem('tutor-api-token')
    setAuth({ isAuthenticated: false, role: 'student', name: '' })
    closeMenu()
  }
  const navClass = ({ isActive }) => `nav-link${isActive ? ' is-active' : ''}`

  return (
    <>
      <a className="skip-link" href="#main-content">Перейти к содержимому</a>
      <header className="site-header">
        <div className="header-inner">
          <Link className="brand" to="/" aria-label="Тёплый круг — на главную" onClick={closeMenu}>
            <span className="brand-mark"><BookOpen size={19} strokeWidth={2.2} /></span>
            <span>tutors<span className="brand-dot">.</span></span>
          </Link>
          <button
            className="icon-button mobile-menu-button"
            type="button"
            aria-label={mobileMenuOpen ? 'Закрыть меню' : 'Открыть меню'}
            aria-expanded={mobileMenuOpen}
            onClick={() => setMobileMenuOpen((open) => !open)}
          >
            {mobileMenuOpen ? <X size={21} /> : <Menu size={21} />}
          </button>
          <nav className={`main-nav${mobileMenuOpen ? ' is-open' : ''}`} aria-label="Основная навигация">
            <NavLink className={navClass} to="/catalog" onClick={closeMenu}>Репетиторы</NavLink>
            <NavLink className={navClass} to="/wizard" onClick={closeMenu}>Подбор по цели</NavLink>
            {auth.isAuthenticated && <button className="nav-logout" type="button" onClick={logout}>Выйти из аккаунта</button>}
          </nav>
          <div className="header-actions">
            <Link className="header-favorites" to="/catalog?favorites=true" aria-label={`Избранное, ${favorites.length}`}>
              <Heart size={18} />
              <span>Избранное</span>
              {favorites.length > 0 && <span className="header-count">{favorites.length}</span>}
            </Link>
            {auth.isAuthenticated && <button className="header-logout" type="button" onClick={logout}>Выйти</button>}
            <Link className="button button-dark button-small" to={auth.isAuthenticated ? `/cabinet/${auth.role}` : '/login'}>
              {auth.isAuthenticated ? 'Личный кабинет' : 'Войти'} <ArrowRight size={15} />
            </Link>
          </div>
        </div>
      </header>
      <main id="main-content" className="page-main">
        {appError && <div className="inline-notice container" role="alert">{appError}<button type="button" aria-label="Закрыть сообщение" onClick={() => setAppError('')}><X size={15} /></button></div>}
        <Outlet context={{
          favorites,
          toggleFavorite,
          goals,
          goalsLoading,
          goalsError,
          reloadGoals,
          compareIds,
          toggleCompare,
          tutors,
          tutorsLoading,
          tutorsError,
          reloadTutors,
          auth,
          setAuth: updateAuth,
          tutorPhotoUrl,
          setTutorPhotoUrl,
        }} />
      </main>
      <footer className="site-footer">
        <div className="footer-inner">
          <Link className="brand footer-brand" to="/">
            <span className="brand-mark"><BookOpen size={18} /></span>
            <span>tutors<span className="brand-dot">.</span></span>
          </Link>
          <p>Помогаем найти своего преподавателя</p>
          <div className="footer-links">
            <Link to="/catalog">Найти репетитора</Link>
            <Link to="/cabinet/tutor">Стать преподавателем</Link>
            <span>© 2026 tutors</span>
          </div>
        </div>
      </footer>
      {selectedTutors.length > 0 && (
        <div className="compare-float">
          <span><strong>{selectedTutors.length}</strong> {selectedTutors.length === 1 ? 'репетитор' : 'репетитора'} для сравнения</span>
          <Link className="button button-dark button-small" to="/catalog#comparison">Сравнить <ArrowRight size={15} /></Link>
        </div>
      )}
    </>
  )
}

export default AppLayout
