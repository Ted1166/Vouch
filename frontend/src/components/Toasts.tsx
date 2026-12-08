import { useToasts } from "../state/toasts";

export function Toasts() {
    const { toasts, dismiss } = useToasts();
    return (
        <div className="toasts" role="region" aria-label="Notifications" aria-live="polite">
            {toasts.map((toast) => (
                <div key={toast.id} className={`toast toast-${toast.kind}`}>
                    <div className="toast-main">
                        <strong>{toast.title}</strong>
                        {toast.body ? <span>{toast.body}</span> : null}
                        {toast.href ? (
                            <a href={toast.href} target="_blank" rel="noreferrer">
                                View on explorer
                            </a>
                        ) : null}
                    </div>
                    <button type="button" className="toast-close" aria-label="Dismiss" onClick={() => dismiss(toast.id)}>
                        x
                    </button>
                </div>
            ))}
        </div>
    );
}
