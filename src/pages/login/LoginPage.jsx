import { useState } from 'react'
import { ArrowLeft, ArrowRight, BookOpen, Check, ShieldCheck } from 'lucide-react'
import { Link, useLocation, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import { api } from '../../api/client.js'
import styles from './LoginPage.module.css'

function LoginPage() {
  const [searchParams] = useSearchParams()
  const location = useLocation()
  const navigate = useNavigate()
  const { setAuth } = useOutletContext()
  const [role, setRole] = useState(searchParams.get('role') === 'tutor' ? 'tutor' : 'student')
  const [mode, setMode] = useState('login')
  const [submitError, setSubmitError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const submit = async (event) => {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setSubmitError('')
    setSubmitting(true)
    try {
      const email = String(formData.get('email')).trim()
      const password = String(formData.get('password'))
      const response = mode === 'register'
        ? await api.register({ name: String(formData.get('name')).trim(), email, password, role })
        : await api.login(email, password)
      window.localStorage.setItem('tutor-api-token', response.token)
      setAuth({ isAuthenticated: true, role: response.user.role, name: response.user.name })
      const defaultDestination = response.user.role === 'tutor' ? '/cabinet/tutor' : '/cabinet/student'
      const requestedDestination = location.state?.from
      const canReturnToBooking = response.user.role === 'student' && requestedDestination?.startsWith('/booking/')
      const destination = requestedDestination?.startsWith(`/cabinet/${response.user.role}`) || canReturnToBooking
        ? requestedDestination
        : defaultDestination
      navigate(destination, { replace: true })
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Не удалось выполнить вход.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className={`${styles.page} container`}>
      <div className="breadcrumbs"><Link to="/">Главная</Link><span>/</span><span>{mode === 'login' ? 'Вход' : 'Регистрация'}</span></div>
      <div className="login-shell">
        <div className="login-art">
          <Link className="brand login-brand" to="/"><span className="brand-mark"><BookOpen size={18} /></span><span>tutors<span className="brand-dot">.</span></span></Link>
          <div className="login-art-copy"><span className="eyebrow">Ваше пространство</span><h1>Пусть учёба<br />будет <em>своей</em></h1><p>Заявки, планы и любимые преподаватели — всё, что помогает двигаться вперёд.</p></div>
          <div className="login-orbit"><span>✦</span><span>учимся<br />с интересом</span></div>
        </div>
        <section className="login-form-panel">
          <Link className="login-back-link" to="/"><ArrowLeft size={15} /> На главную</Link>
          <div className="login-tabs" role="tablist" aria-label="Вход или регистрация">
            <button type="button" className={mode === 'login' ? 'is-active' : ''} role="tab" aria-selected={mode === 'login'} onClick={() => setMode('login')}>Войти</button>
            <button type="button" className={mode === 'register' ? 'is-active' : ''} role="tab" aria-selected={mode === 'register'} onClick={() => setMode('register')}>Создать аккаунт</button>
          </div>
          <span className="eyebrow">{role === 'student' ? 'Рады вас видеть' : 'Кабинет преподавателя'}</span>
          <h2>{mode === 'login' ? 'С возвращением!' : 'Давайте знакомиться'}</h2>
          <p className="login-description">{mode === 'login' ? 'Войдите, чтобы продолжить свой путь.' : 'Создайте аккаунт, чтобы сохранять занятия и заявки.'}</p>
          <div className="role-picker" role="group" aria-label="Тип аккаунта">
            <button type="button" className={role === 'student' ? 'is-active' : ''} aria-pressed={role === 'student'} onClick={() => setRole('student')}><span>◎</span> Я ученик</button>
            <button type="button" className={role === 'tutor' ? 'is-active' : ''} aria-pressed={role === 'tutor'} onClick={() => setRole('tutor')}><span>✎</span> Я преподаватель</button>
          </div>
          <form className="login-form" onSubmit={submit}>
            {mode === 'register' && <label className="form-field">Как к вам обращаться<input className="text-input" name="name" required minLength="2" placeholder="Ваше имя" autoComplete="name" /></label>}
            <label className="form-field">E-mail<input className="text-input" name="email" type="email" required placeholder="you@example.com" autoComplete="email" /></label>
            <label className="form-field">Пароль<input className="text-input" name="password" type="password" required minLength="6" placeholder="Не менее 6 символов" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} /></label>
            {submitError && <p className="field-error" role="alert">{submitError}</p>}
            <button className="button button-dark button-full" type="submit" disabled={submitting}>
              {submitting ? 'Проверяем данные…' : mode === 'login' ? 'Войти в кабинет' : 'Создать аккаунт'} <ArrowRight size={16} />
            </button>
          </form>
          <p className="login-demo-note"><ShieldCheck size={15} /> Для демонстрации: student@example.com или tutor@example.com, пароль demo1234.</p>
          <p className="login-privacy">Продолжая, вы соглашаетесь с <a href="#privacy">условиями обработки данных</a>.</p>
          {mode === 'login' && <p className="login-register-hint"><Check size={14} /> Данные входа проверяются сервером платформы.</p>}
        </section>
      </div>
    </div>
  )
}

export default LoginPage
