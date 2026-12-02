import { useToastStore, type ToastTone } from '../store/toastStore';
import { cx } from './ui';

const TONE_STYLES: Record<ToastTone, string> = {
  success:
    'border-emerald-200 bg-emerald-50 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/90 dark:text-emerald-200',
  error:
    'border-rose-200 bg-rose-50 text-rose-800 dark:border-rose-900 dark:bg-rose-950/90 dark:text-rose-200',
  info: 'border-slate-200 bg-white text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100',
};

/** Renderiza la cola global de toasts (una sola instancia en main.tsx). */
export function Toaster() {
  const items = useToastStore((state) => state.items);

  return (
    <div className="pointer-events-none fixed inset-x-0 top-3 z-[100] flex flex-col items-center gap-2 px-4 pt-safe">
      {items.map((item) => (
        <div
          key={item.id}
          role="status"
          className={cx(
            'animate-pop pointer-events-auto w-full max-w-sm rounded-2xl border px-4 py-3 text-sm font-medium shadow-lg shadow-slate-900/5 backdrop-blur',
            TONE_STYLES[item.tone],
          )}
        >
          {item.message}
        </div>
      ))}
    </div>
  );
}

export function useToast(): (message: string, tone?: ToastTone) => void {
  return useToastStore((state) => state.notify);
}
