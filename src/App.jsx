import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import AppLayout from './components/AppLayout.jsx'
import ProtectedCabinet from './components/ProtectedCabinet.jsx'

const BookingPage = lazy(() => import('./pages/booking/BookingPage.jsx'))
const CatalogPage = lazy(() => import('./pages/catalog/CatalogPage.jsx'))
const HomePage = lazy(() => import('./pages/home/HomePage.jsx'))
const LoginPage = lazy(() => import('./pages/login/LoginPage.jsx'))
const NotFoundPage = lazy(() => import('./pages/not-found/NotFoundPage.jsx'))
const StudentCabinetPage = lazy(() => import('./pages/cabinet/StudentCabinetPage.jsx'))
const TutorCabinetPage = lazy(() => import('./pages/cabinet/TutorCabinetPage.jsx'))
const TutorProfilePage = lazy(() => import('./pages/tutor-profile/TutorProfilePage.jsx'))
const WizardPage = lazy(() => import('./pages/wizard/WizardPage.jsx'))

function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<div className="route-loading" role="status">Загружаем страницу…</div>}>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/catalog" element={<CatalogPage />} />
            <Route path="/goals/:slug" element={<CatalogPage />} />
            <Route path="/tutors/:id" element={<TutorProfilePage />} />
            <Route path="/wizard" element={<WizardPage />} />
            <Route path="/booking/:tutorId" element={<BookingPage />} />
            <Route path="/cabinet/student" element={<ProtectedCabinet role="student"><StudentCabinetPage /></ProtectedCabinet>} />
            <Route path="/cabinet/tutor" element={<ProtectedCabinet role="tutor"><TutorCabinetPage /></ProtectedCabinet>} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}

export default App
