"use client";

import { CircleAlert, CircleCheck, X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";

type Toast = { id: number; tone: "ok" | "error"; text: string; retry?: () => void };
type Push = (toast: Omit<Toast, "id">) => void;
const ToastContext = createContext<Push>(() => undefined);
export const useToast = () => useContext(ToastContext);

function ToastCard({ toast: t, onClose }: { toast: Toast; onClose: (id: number) => void }) {
  // Время идёт с появления на экране: на медленной связи тост рисуется позже, вместе с новой страницей.
  // Ошибка остаётся, пока человек не решит сам
  useEffect(() => {
    if (t.tone !== "ok") return;
    const timer = setTimeout(() => onClose(t.id), 5000);
    return () => clearTimeout(timer);
  }, [t, onClose]);
  return (
    <div className="on-dark pointer-events-auto flex w-full max-w-md animate-[toast-in_.2s_ease-out] items-center gap-3 border-l-4 border-blue bg-navy-raised p-3.5 shadow-xl">
      {t.tone === "ok" ? <CircleCheck className="size-5 shrink-0 text-ok" aria-hidden /> : <CircleAlert className="size-5 shrink-0 text-error" aria-hidden />}
      <p className="min-w-0 flex-1 leading-snug">{t.text}</p>
      {t.retry && <button type="button" className="min-h-11 px-2 font-bold text-accent" onClick={() => { onClose(t.id); t.retry?.(); }}>Повторить</button>}
      <button type="button" className="grid size-11 place-items-center" aria-label="Закрыть уведомление" onClick={() => onClose(t.id)}><X className="size-5" aria-hidden /></button>
    </div>
  );
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const next = useRef(0);
  const drop = useCallback((id: number) => setItems((list) => list.filter((t) => t.id !== id)), []);
  const push = useCallback<Push>((toast) => {
    const id = ++next.current;
    setItems((list) => [...list.slice(-2), { ...toast, id }]);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div aria-live="polite" role="status" className="pointer-events-none fixed inset-x-0 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-50 flex flex-col items-center gap-2 px-4">
        {items.map((t) => <ToastCard key={t.id} toast={t} onClose={drop} />)}
      </div>
    </ToastContext.Provider>
  );
}
