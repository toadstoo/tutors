const API_BASE_URL = '/api'

async function request(path, options = {}) {
  const token = window.localStorage.getItem('tutor-api-token')
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  }
  const response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers })
  let payload
  try {
    payload = await response.json()
  } catch {
    payload = null
  }
  if (!response.ok) {
    throw new Error(payload?.error || 'Не удалось получить ответ сервера.')
  }
  return payload
}

export const api = {
  login: (email, password) => request('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  }),
  register: (user) => request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(user),
  }),
  tutors: (params = {}) => {
    const search = new URLSearchParams(params)
    return request(`/tutors${search.size ? `?${search}` : ''}`)
  },
  tutor: (id) => request(`/tutors/${id}`),
  createBooking: (booking) => request('/bookings', {
    method: 'POST',
    body: JSON.stringify(booking),
  }),
  bookings: () => request('/bookings'),
  updateBookingStatus: (id, status) => request(`/bookings/${id}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  }),
}
