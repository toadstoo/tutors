import { Navigate, useLocation } from 'react-router-dom'
import { useOutletContext } from 'react-router-dom'

function ProtectedCabinet({ role, children }) {
  const { auth } = useOutletContext()
  const location = useLocation()

  if (!auth.isAuthenticated || auth.role !== role) {
    return <Navigate to={`/login?role=${role}`} state={{ from: location.pathname }} replace />
  }

  return children
}

export default ProtectedCabinet
