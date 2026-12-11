import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import "./Toast.css";

export type ToastType = "success" | "error" | "info";

// Toast içindeki buton (ör. "Geri al")
export interface ToastAction {
    label: string;
    onClick: () => void;
}

export interface ToastOptions {
    action?: ToastAction;
    durationMs?: number;
}

interface ToastItem {
    id: number;
    message: string;
    type: ToastType;
    action?: ToastAction;
    durationMs: number;
}

const DEFAULT_DURATION_MS = 3500;

// Ekranın köşesinde kısa süre görünüp kaybolan bildirimler.
export function useToast() {
    const [toasts, setToasts] = useState<ToastItem[]>([]);
    const nextId = useRef(0);
    const timers = useRef(new Map<number, number>());

    const dismissToast = useCallback((id: number) => {
        setToasts((current) => current.filter((toast) => toast.id !== id));
        const timer = timers.current.get(id);
        if (timer) {
            window.clearTimeout(timer);
            timers.current.delete(id);
        }
    }, []);

    const showToast = useCallback(
        (
            message: string,
            type: ToastType = "success",
            options: ToastOptions = {},
        ) => {
            const id = nextId.current++;
            const durationMs = options.durationMs ?? DEFAULT_DURATION_MS;

            // En fazla 4 bildirim aynı anda görünsün
            setToasts((current) => [
                ...current.slice(-3),
                { id, message, type, action: options.action, durationMs },
            ]);
            timers.current.set(
                id,
                window.setTimeout(() => dismissToast(id), durationMs),
            );

            return id;
        },
        [dismissToast],
    );

    // Sayfadan çıkılınca bekleyen zamanlayıcıları temizle
    useEffect(() => {
        const activeTimers = timers.current;
        return () => activeTimers.forEach((timer) => window.clearTimeout(timer));
    }, []);

    return { toasts, showToast, dismissToast };
}

const icons: Record<ToastType, string> = {
    success: "✓",
    error: "✕",
    info: "i",
};

export function ToastContainer({
    toasts,
    onDismiss,
}: {
    toasts: ToastItem[];
    onDismiss: (id: number) => void;
}) {
    return (
        // aria-live: ekran okuyucular bildirimleri sesli okur
        <div className="toast-container" aria-live="polite">
            {toasts.map((toast) => (
                <div
                    key={toast.id}
                    className={`toast toast-${toast.type}${toast.action ? " has-action" : ""}`}
                    role={toast.type === "error" ? "alert" : "status"}
                    // Geri sayım çubuğunun süresi
                    style={{ "--toast-duration": `${toast.durationMs}ms` } as CSSProperties}
                >
                    <span className="toast-icon">{icons[toast.type]}</span>
                    <span className="toast-message">{toast.message}</span>

                    {toast.action && (
                        <button
                            type="button"
                            className="toast-action"
                            onClick={() => {
                                toast.action?.onClick();
                                onDismiss(toast.id);
                            }}
                        >
                            {toast.action.label}
                        </button>
                    )}

                    <button
                        type="button"
                        className="toast-close"
                        onClick={() => onDismiss(toast.id)}
                        aria-label="Bildirimi kapat"
                    >
                        ×
                    </button>

                    {toast.action && <span className="toast-timer" />}
                </div>
            ))}
        </div>
    );
}
