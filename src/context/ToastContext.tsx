import React, {
    createContext,
    useContext,
    useState,
    useRef,
    useCallback,
    useEffect,
    ReactNode,
} from 'react';
import './ToastContext.css';

type ToastType = 'success' | 'error' | 'info' | 'undo';

interface ToastState {
    message: string;
    type: ToastType;
    actionLabel?: string;
    onAction?: () => void;
}

interface ToastContextType {
    success: (message: string) => void;
    error: (message: string) => void;
    info: (message: string) => void;
    undo: (message: string, onUndo: () => void) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

const DEFAULT_DURATION = 3000;
const UNDO_DURATION = 6000;

export const ToastProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
    const [toast, setToast] = useState<ToastState | null>(null);
    const timerRef = useRef<number | null>(null);

    const clearTimer = useCallback(() => {
        if (timerRef.current !== null) {
            window.clearTimeout(timerRef.current);
            timerRef.current = null;
        }
    }, []);

    useEffect(() => {
        return () => clearTimer();
    }, [clearTimer]);

    const show = useCallback(
        (state: ToastState, duration: number) => {
            clearTimer();
            setToast(state);
            timerRef.current = window.setTimeout(() => {
                setToast(null);
                timerRef.current = null;
            }, duration);
        },
        [clearTimer]
    );

    const success = useCallback(
        (message: string) => show({ message, type: 'success' }, DEFAULT_DURATION),
        [show]
    );

    const error = useCallback(
        (message: string) => show({ message, type: 'error' }, DEFAULT_DURATION),
        [show]
    );

    const info = useCallback(
        (message: string) => show({ message, type: 'info' }, DEFAULT_DURATION),
        [show]
    );

    const undo = useCallback(
        (message: string, onUndo: () => void) =>
            show({ message, type: 'undo', actionLabel: 'Undo', onAction: onUndo }, UNDO_DURATION),
        [show]
    );

    const handleAction = () => {
        if (toast?.onAction) toast.onAction();
        clearTimer();
        setToast(null);
    };

    return (
        <ToastContext.Provider value={{ success, error, info, undo }}>
            {children}
            {toast && (
                <div
                    className={`toast-container toast-${toast.type}`}
                    role="status"
                    aria-live="polite"
                >
                    <span className="toast-message">{toast.message}</span>
                    {toast.actionLabel && toast.onAction && (
                        <button type="button" className="toast-action" onClick={handleAction}>
                            {toast.actionLabel}
                        </button>
                    )}
                </div>
            )}
        </ToastContext.Provider>
    );
};

export const useToast = () => {
    const ctx = useContext(ToastContext);
    if (!ctx) throw new Error('useToast must be used within a ToastProvider');
    return ctx;
};
