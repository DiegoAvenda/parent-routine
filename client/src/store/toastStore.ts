import { create } from 'zustand';

export type ToastTone = 'success' | 'error' | 'info';

export interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastState {
  items: ToastItem[];
  notify: (message: string, tone?: ToastTone) => void;
  dismiss: (id: number) => void;
}

const TOAST_DURATION_MS = 4000;
let counter = 0;

/** Cola global de toasts: sin Provider, cualquier componente puede notificar. */
export const useToastStore = create<ToastState>((set, get) => ({
  items: [],
  notify: (message, tone = 'info') => {
    counter += 1;
    const id = counter;
    set((state) => ({ items: [...state.items, { id, message, tone }] }));
    window.setTimeout(() => get().dismiss(id), TOAST_DURATION_MS);
  },
  dismiss: (id) =>
    set((state) => ({ items: state.items.filter((item) => item.id !== id) })),
}));
