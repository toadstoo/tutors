const API_BASE_URL = '/api'
export const API_SESSION_EXPIRED_EVENT = 'tutor:session-expired'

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
    const isAuthenticationRequest = path === '/auth/login' || path === '/auth/register'
    if (
      response.status === 401 &&
      token &&
      !isAuthenticationRequest &&
      window.localStorage.getItem('tutor-api-token') === token
    ) {
      window.localStorage.removeItem('tutor-api-token')
      window.dispatchEvent(new Event(API_SESSION_EXPIRED_EVENT))
    }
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
  me: () => request('/users/me'),
  updateMe: (profile) => request('/users/me', {
    method: 'PUT',
    body: JSON.stringify(profile),
  }),
  goalCatalog: () => request('/goals'),
  tutors: (params = {}) => {
    const search = new URLSearchParams(params)
    return request(`/tutors${search.size ? `?${search}` : ''}`)
  },
  tutor: (id) => request(`/tutors/${id}`),
  myTutor: () => request('/tutors/mine'),
  updateTutor: (profile) => request('/tutors/mine', {
    method: 'PUT',
    body: JSON.stringify(profile),
  }),
  addTutorSlot: (slot) => request('/tutors/mine/slots', {
    method: 'POST',
    body: JSON.stringify(slot),
  }),
  removeTutorSlot: (id) => request(`/tutors/mine/slots/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  }),
  favorites: () => request('/favorites'),
  addFavorite: (tutorId) => request(`/favorites/${encodeURIComponent(tutorId)}`, {
    method: 'PUT',
  }),
  removeFavorite: (tutorId) => request(`/favorites/${encodeURIComponent(tutorId)}`, {
    method: 'DELETE',
  }),
  reviews: () => request('/reviews/mine'),
  createReview: (review) => request('/reviews', {
    method: 'POST',
    body: JSON.stringify(review),
  }),
  goals: () => request('/goals/mine'),
  createGoal: (goal) => request('/goals', {
    method: 'POST',
    body: JSON.stringify({ goal }),
  }),
  deleteGoal: (id) => request(`/goals/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  }),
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
