import { ArrowLeft, ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'
import styles from './NotFoundPage.module.css'

function NotFoundPage() {
  return (
    <section className={`${styles.page} container`}>
      <span className="not-found-number">404</span>
      <span className="eyebrow">Похоже, мы свернули не туда</span>
      <h1>Эта страница<br />не найдена</h1>
      <p>Но ваш путь к знаниям всё ещё открыт — давайте начнём с главной.</p>
      <div className="not-found-actions"><Link className="button button-dark" to="/">На главную <ArrowRight size={16} /></Link><Link className="text-link" to="/catalog"><ArrowLeft size={15} /> В каталог</Link></div>
      <span className="not-found-flower" aria-hidden="true">✿</span>
    </section>
  )
}

export default NotFoundPage
