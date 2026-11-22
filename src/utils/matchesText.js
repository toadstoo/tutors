export function matchesText(text, query, matchAll = false) {
  const normalizedText = text.toLocaleLowerCase('ru')
  const terms = query.toLocaleLowerCase('ru').split(/\s+/).filter((term) => term.length > 2)

  if (!terms.length) return true

  const isMatch = (term) => {
    const prefix = term.slice(0, Math.min(term.length, 4))
    return normalizedText.includes(prefix)
  }

  return matchAll ? terms.every(isMatch) : terms.some(isMatch)
}
