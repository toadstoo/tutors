import { useCallback, useEffect, useState } from 'react'

export function useApiRequest(request) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const execute = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      setData(await request())
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Произошла ошибка загрузки.')
    } finally {
      setLoading(false)
    }
  }, [request])

  useEffect(() => {
    let cancelled = false
    Promise.resolve(request())
      .then((response) => {
        if (!cancelled) setData(response)
      })
      .catch((requestError) => {
        if (!cancelled) setError(requestError instanceof Error ? requestError.message : 'Произошла ошибка загрузки.')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [request])

  return { data, loading, error, reload: execute }
}
