import { useCallback, useEffect, useRef, useState } from 'react'
import { getErrorMessage } from '../services/api'

/**
 * Charge des donnees asynchrones : { data, loading, error, reload }.
 * Les reponses obsoletes (requete plus ancienne terminee apres une plus recente) sont ignorees.
 */
export function useAsync(fn, deps = [], { immediate = true } = {}) {
  const [state, setState] = useState({ data: null, loading: immediate, error: null })
  const fnRef = useRef(fn)
  fnRef.current = fn
  const counter = useRef(0)

  const run = useCallback(async (...args) => {
    const id = ++counter.current
    setState((s) => ({ ...s, loading: true, error: null }))
    try {
      const data = await fnRef.current(...args)
      if (id === counter.current) setState({ data, loading: false, error: null })
      return data
    } catch (err) {
      if (id === counter.current) setState((s) => ({ ...s, loading: false, error: getErrorMessage(err) }))
      return null
    }
  }, [])

  useEffect(() => {
    if (immediate) run()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  return { ...state, reload: run }
}
