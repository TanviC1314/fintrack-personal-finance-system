import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'

/** Press `key` while no input, textarea or select is focused to navigate to `to`. */
export function useNavShortcut(key: string, to: string): void {
  const navigate = useNavigate()
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== key || event.ctrlKey || event.metaKey || event.altKey) return
      const tag = (document.activeElement as Element | null)?.tagName ?? ''
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      event.preventDefault()
      navigate(to)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [key, to, navigate])
}
