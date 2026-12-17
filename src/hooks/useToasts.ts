import { useCallback, useEffect, useRef, useState } from 'react'

export type ToastTone = 'default' | 'success' | 'danger'

export interface Toast {
  id: number
  message: string
  tone: ToastTone
  leaving: boolean
}

const TOAST_DURATION_MS = 2800
const TOAST_EXIT_MS = 180

export function useToasts() {
  const [toasts, setToasts] = useState<Toast[]>([])
  const timersRef = useRef<Set<number>>(new Set())
  const nextIdRef = useRef(1)

  useEffect(() => {
    const timers = timersRef.current
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer))
      timers.clear()
    }
  }, [])

  const dismissToast = useCallback((id: number) => {
    let alreadyLeaving = false
    setToasts((current) =>
      current.map((toast) => {
        if (toast.id !== id) return toast
        if (toast.leaving) {
          alreadyLeaving = true
          return toast
        }
        return { ...toast, leaving: true }
      }),
    )
    if (alreadyLeaving) return

    const timer = window.setTimeout(() => {
      timersRef.current.delete(timer)
      setToasts((current) => current.filter((toast) => toast.id !== id))
    }, TOAST_EXIT_MS)
    timersRef.current.add(timer)
  }, [])

  const pushToast = useCallback(
    (message: string, tone: ToastTone = 'default') => {
      const id = nextIdRef.current
      nextIdRef.current += 1

      setToasts((current) => [...current.slice(-2), { id, message, tone, leaving: false }])

      const leaveTimer = window.setTimeout(() => {
        timersRef.current.delete(leaveTimer)
        dismissToast(id)
      }, TOAST_DURATION_MS)
      timersRef.current.add(leaveTimer)
    },
    [dismissToast],
  )

  return { toasts, pushToast, dismissToast }
}
