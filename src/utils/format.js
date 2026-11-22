export function formatPrice(price) {
  return new Intl.NumberFormat('ru-RU').format(price)
}

export function formatDate(date) {
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
  }).format(new Date(`${date}T12:00:00`))
}
