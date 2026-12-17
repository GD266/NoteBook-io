import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react'
import type { Toast } from '../hooks/useToasts'

interface ToastRegionProps {
  toasts: Toast[]
  onDismiss: (id: number) => void
}

export function ToastRegion({ toasts, onDismiss }: ToastRegionProps) {
  return (
    <div className="toast-region" aria-live="polite" aria-atomic="false">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="toast"
          data-tone={toast.tone}
          data-leaving={toast.leaving}
          role="status"
        >
          <span className="toast-icon" aria-hidden="true">
            {toast.tone === 'success' ? (
              <CheckCircle2 size={16} strokeWidth={1.9} />
            ) : toast.tone === 'danger' ? (
              <AlertCircle size={16} strokeWidth={1.9} />
            ) : (
              <Info size={16} strokeWidth={1.9} />
            )}
          </span>
          <span className="toast-message">{toast.message}</span>
          <button
            type="button"
            className="toast-close"
            aria-label="Dismiss notification"
            onClick={() => onDismiss(toast.id)}
          >
            <X size={13} strokeWidth={2} />
          </button>
        </div>
      ))}
    </div>
  )
}
