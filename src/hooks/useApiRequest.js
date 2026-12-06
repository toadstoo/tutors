import { useCallback, useEffect, useRef, useState } from 'react'

const DEFAULT_REFRESH_INTERVAL_MS = 5000

export function useApiRequest(request, refreshIntervalMs = DEFAULT_REFRESH_INTERVAL_MS) {
  const [state, setState] = useState(() => ({
    request,
    data: null,
    loading: true,
    error: '',
  }))
  const requestRef = useRef(request)
  const inFlightRequests = useRef(new Map())
  const mountedRef = useRef(false)
  requestRef.current = request

  const execute = useCallback(async ({ silent = false } = {}) => {
    const activeRequest = inFlightRequests.current.get(request)
    if (activeRequest) {
      if (silent) return false
      await activeRequest
      if (!mountedRef.current || requestRef.current !== request) return false
      return execute()
    }

    if (!silent) setState((current) => ({ ...current, request, loading: true, error: '' }))

    const requestPromise = Promise.resolve().then(async () => {
      try {
        const data = await request()
        if (mountedRef.current && requestRef.current === request) {
          setState({ request, data, loading: false, error: '' })
        }
        return true
      } catch (requestError) {
        if (mountedRef.current && requestRef.current === request) {
          setState((current) => ({
            request,
            data: current.request === request ? current.data : null,
            loading: false,
            error: requestError instanceof Error ? requestError.message : 'Произошла ошибка загрузки.',
          }))
        }
        return false
      }
    })
    let trackedRequest
    trackedRequest = requestPromise.finally(() => {
      if (inFlightRequests.current.get(request) === trackedRequest) {
        inFlightRequests.current.delete(request)
      }
    })
    inFlightRequests.current.set(request, trackedRequest)
    return trackedRequest
  }, [request])

  useEffect(() => {
    mountedRef.current = true
    void execute()

    if (refreshIntervalMs <= 0) {
      return () => {
        mountedRef.current = false
      }
    }

    const refresh = () => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        void execute({ silent: true })
      }
    }
    const intervalId = window.setInterval(refresh, refreshIntervalMs)
    document.addEventListener('visibilitychange', refresh)

    return () => {
      mountedRef.current = false
      window.clearInterval(intervalId)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [execute, refreshIntervalMs])

  const currentState = state.request === request ? state : { data: null, loading: true, error: '' }
  return { ...currentState, reload: execute }
}
