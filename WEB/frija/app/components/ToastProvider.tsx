"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  type ReactNode
} from "react";

type ToastType = "success" | "error" | "warning" | "info";

interface ToastInput {
  type: ToastType;
  title: string;
  message: string;
}

interface ToastItem extends ToastInput {
  id: number;
  closing: boolean;
}

interface ToastContextType {
  notify: (toast: ToastInput) => void;
}

const ToastContext = createContext<ToastContextType | null>(null);

const styles = {
  success: {
    color: "#86c9a1",
    icon: "M5 12l4 4L19 6"
  },
  error: {
    color: "#f87171",
    icon: "M6 6l12 12M18 6L6 18"
  },
  warning: {
    color: "#d9a441",
    icon: "M12 5v9M12 18v1"
  },
  info: {
    color: "#93c5fd",
    icon: "M12 11v8M12 5v1"
  }
};

export function useToast() {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error("useToast requiere ToastProvider");
  }

  return context;
}

export default function ToastProvider({
  children
}: {
  children: ReactNode;
}) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const nextId = useRef(0);

  const timers = useRef(
    new Map<number, ReturnType<typeof setTimeout>>()
  );

  const close = useCallback((id: number) => {
    const timer = timers.current.get(id);

    if (timer !== undefined) {
      clearTimeout(timer);
    }

    setToasts(current =>
      current.map(item =>
        item.id === id
          ? { ...item, closing: true }
          : item
      )
    );

    const removal = setTimeout(() => {
      setToasts(current =>
        current.filter(item => item.id !== id)
      );

      timers.current.delete(id);
    }, 250);

    timers.current.set(id, removal);
  }, []);

  const notify = useCallback((toast: ToastInput) => {
    const id = ++nextId.current;

    setToasts(current => [
      { ...toast, id, closing: false },
      ...current
    ].slice(0, 4));

    const timer = setTimeout(() => close(id), 5000);

    timers.current.set(id, timer);
  }, [close]);

  useEffect(() => {
    const activeTimers = timers.current;

    return () => {
      activeTimers.forEach(timer => clearTimeout(timer));
      activeTimers.clear();
    };
  }, []);

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}

      <style>{`
        @keyframes frijaToastIn {
          from {
            opacity: 0;
            transform: translateX(35px);
          }
          to {
            opacity: 1;
            transform: translateX(0);
          }
        }

        @keyframes frijaToastOut {
          from {
            opacity: 1;
            transform: translateX(0);
          }
          to {
            opacity: 0;
            transform: translateX(35px);
          }
        }

        @keyframes frijaToastTime {
          from { transform: scaleX(1); }
          to { transform: scaleX(0); }
        }

        .frija-toast-in {
          animation: frijaToastIn 0.35s ease-out both;
        }

        .frija-toast-out {
          animation: frijaToastOut 0.25s ease-in both;
        }

        .frija-toast-progress {
          transform-origin: left;
          animation: frijaToastTime 5s linear forwards;
        }

        @media (prefers-reduced-motion: reduce) {
          .frija-toast-in,
          .frija-toast-out,
          .frija-toast-progress {
            animation: none !important;
          }
        }
      `}</style>

      <div
        className="pointer-events-none fixed right-4 top-24 z-[9999] flex w-[380px] max-w-[calc(100vw-2rem)] flex-col gap-3"
        aria-live="polite"
      >
        {toasts.map(toast => {
          const style = styles[toast.type];

          return (
            <div
              key={toast.id}
              className={`pointer-events-auto overflow-hidden rounded-xl border border-gray-700 border-l-4 bg-[#303a33] shadow-2xl ${
                toast.closing
                  ? "frija-toast-out"
                  : "frija-toast-in"
              }`}
              style={{ borderLeftColor: style.color }}
            >
              <div className="flex items-start gap-3 p-4">

                <div
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full"
                  style={{
                    color: style.color,
                    backgroundColor: `${style.color}20`
                  }}
                >
                  <svg
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d={style.icon} />
                  </svg>
                </div>

                <div className="min-w-0 flex-1">
                  <p
                    className="break-words text-sm font-semibold"
                    style={{ color: style.color }}
                  >
                    {toast.title}
                  </p>

                  <p className="mt-1 break-words text-sm leading-relaxed text-gray-300">
                    {toast.message}
                  </p>
                </div>

                <button
                  type="button"
                  aria-label="Cerrar notificacion"
                  onClick={() => close(toast.id)}
                  disabled={toast.closing}
                  className="shrink-0 cursor-pointer rounded p-1 text-gray-400 transition-colors hover:bg-[#39423b] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d9a441]"
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    aria-hidden="true"
                  >
                    <path d="M6 6l12 12M18 6L6 18" />
                  </svg>
                </button>

              </div>

              <div className="h-[3px] bg-[#202622]">
                <div
                  className="frija-toast-progress h-full w-full"
                  style={{ backgroundColor: style.color }}
                />
              </div>
            </div>
          );
        })}
      </div>

    </ToastContext.Provider>
  );
}