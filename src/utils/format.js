export function formatPrice(price) {
  return new Intl.NumberFormat('ru-RU').format(price)
}

export function formatDate(date) {
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
  }).format(new Date(`${date}T12:00:00`))
}

export function formatSlot(slot) {
  const match = /^(\d{4}-\d{2}-\d{2}), (\d{2}:\d{2})$/.exec(slot)
  return match ? `${formatDate(match[1])}, ${match[2]}` : slot
}

export function formatSlotTime(slot) {
  return /\d{2}:\d{2}$/.exec(slot)?.[0] || slot
}
