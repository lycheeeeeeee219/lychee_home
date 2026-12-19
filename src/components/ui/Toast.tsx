import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type ReactNode,
} from 'react'

export type ToastTone = 'success' | 'info' | 'error'

interface ToastMessage {
  id: number
  message: string
  tone: ToastTone
}

interface ToastApi {
  showToast: (message: string, tone?: ToastTone) => void
}

interface ToastProviderProps {
  children: ReactNode
}

const TOAST_DURATION_MS = 4000
const ToastContext = createContext<ToastApi | null>(null)

const toneAccent: Record<ToastTone, string> = {
  success: 'border-l-leaf',
  info: 'border-l-honey',
  error: 'border-l-danger',
}

function ToastItem({
  toast,
  onDismiss,
}: {
  toast: ToastMessage
  onDismiss: (id: number) => void
}) {
  const [paused, setPaused] = useState(false)
  const remainingRef = useRef(TOAST_DURATION_MS)

  useEffect(() => {
    if (paused) return
    const startedAt = Date.now()
    const timer = window.setTimeout(() => onDismiss(toast.id), remainingRef.current)

    return () => {
      window.clearTimeout(timer)
      remainingRef.current = Math.max(
        0,
        remainingRef.current - (Date.now() - startedAt),
      )
    }
  }, [onDismiss, paused, toast.id])

  function handleBlur(event: FocusEvent<HTMLDivElement>) {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setPaused(false)
    }
  }

  return (
    <div
      role="status"
      aria-live="polite"
      aria-atomic="true"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={handleBlur}
      className={`pointer-events-auto flex w-full max-w-sm items-start gap-2 rounded-lg border border-l-4 border-line bg-paper py-2 pl-4 pr-1 text-sm leading-6 text-ink shadow-lifted ${toneAccent[toast.tone]}`}
    >
      <p className="min-w-0 flex-1 py-2 break-words">{toast.message}</p>
      <button
        type="button"
        aria-label="关闭提示"
        onClick={() => onDismiss(toast.id)}
        className="inline-flex size-11 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-paper-deep hover:text-ink"
      >
        <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4" fill="none">
          <path
            d="M5 5l10 10M15 5L5 15"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </div>
  )
}

export function ToastProvider({ children }: ToastProviderProps) {
  const [toasts, setToasts] = useState<ToastMessage[]>([])
  const nextIdRef = useRef(0)

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const showToast = useCallback((message: string, tone: ToastTone = 'success') => {
    const text = message.trim()
    if (!text) return

    nextIdRef.current += 1
    const next: ToastMessage = { id: nextIdRef.current, message: text, tone }
    setToasts((current) => [...current.slice(-1), next])
  }, [])

  const value = useMemo(() => ({ showToast }), [showToast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] z-[60] flex flex-col items-center gap-2 px-4">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastApi {
  const context = useContext(ToastContext)
  if (!context) {
    throw new Error('useToast 必须在 ToastProvider 内使用')
  }
  return context
}
