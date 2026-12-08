import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from "react";

export interface Toast {
    id: number;
    kind: "info" | "success" | "error";
    title: string;
    body?: string | undefined;
    href?: string | undefined;
    sticky?: boolean | undefined;
}

interface ToastApi {
    toasts: Toast[];
    push(toast: Omit<Toast, "id">): number;
    dismiss(id: number): void;
}

const ToastContext = createContext<ToastApi | undefined>(undefined);

export function ToastProvider({ children }: { children: ReactNode }) {
    const [toasts, setToasts] = useState<Toast[]>([]);
    const next = useRef(1);

    const dismiss = useCallback((id: number) => {
        setToasts((current) => current.filter((toast) => toast.id !== id));
    }, []);

    const push = useCallback(
        (toast: Omit<Toast, "id">) => {
            const id = next.current++;
            setToasts((current) => [...current.slice(-3), { ...toast, id }]);
            if (!toast.sticky) setTimeout(() => dismiss(id), toast.kind === "error" ? 9000 : 6000);
            return id;
        },
        [dismiss],
    );

    const value = useMemo(() => ({ toasts, push, dismiss }), [toasts, push, dismiss]);
    return <ToastContext.Provider value={value}>{children}</ToastContext.Provider>;
}

export function useToasts(): ToastApi {
    const context = useContext(ToastContext);
    if (!context) throw new Error("useToasts must be used inside ToastProvider");
    return context;
}
