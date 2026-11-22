import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import styles from './styles/App.module.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <div className={styles.app}>
      <App />
    </div>
  </StrictMode>,
)
