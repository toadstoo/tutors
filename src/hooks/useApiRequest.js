import { useCallback, useEffect, useState } from 'react'

export function useApiRequest(request) {
  const [state, setState] = useState(() => ({
    request,
    data: null,
    loading: true,
    error: '',
  }))

  const execute = useCallback(async () => {
    setState((current) => ({ ...current, request, loading: true, error: '' }))
    try {
      const data = await request()
      setState({ request, data, loading: false, error: '' })
      return true
    } catch (requestError) {
      setState({
        request,
        data: null,
        loading: false,
        error: requestError instanceof Error ? requestError.message : 'Произошла ошибка загрузки.',
      })
      return false
    }
  }, [request])

  useEffect(() => {
    let cancelled = false
    Promise.resolve()
      .then(request)
      .then((response) => {
        if (!cancelled) setState({ request, data: response, loading: false, error: '' })
      })
      .catch((requestError) => {
        if (!cancelled) {
          setState({
            request,
            data: null,
            loading: false,
            error: requestError instanceof Error ? requestError.message : 'Произошла ошибка загрузки.',
          })
        }
      })
    return () => {
      cancelled = true
    }
  }, [request])

  const currentState = state.request === request ? state : { data: null, loading: true, error: '' }
  return { ...currentState, reload: execute }
}
