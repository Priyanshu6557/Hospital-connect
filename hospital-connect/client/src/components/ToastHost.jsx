import { CheckCircle2, AlertTriangle, Info, XCircle } from 'lucide-react';

export function ToastHost({ toasts, onDismiss }) {
  if (!toasts.length) return null;
  return (
    <div className="toast-host" role="status" aria-live="polite">
      {toasts.map((toast) => {
        const Icon =
          toast.type === 'success'
            ? CheckCircle2
            : toast.type === 'error'
              ? XCircle
              : toast.type === 'warning'
                ? AlertTriangle
                : Info;
        return (
          <div
            key={toast.id}
            className={`toast ${toast.type || 'info'}`}
            onClick={() => onDismiss(toast.id)}
            style={{ cursor: 'pointer' }}
          >
            <Icon size={18} style={{ flexShrink: 0 }} />
            <span>{toast.message}</span>
          </div>
        );
      })}
    </div>
  );
}
