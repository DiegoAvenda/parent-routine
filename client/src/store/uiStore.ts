import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

export type Tab = 'today' | 'family' | 'history';
export type SyncStatus = 'connecting' | 'live' | 'offline';

interface UIState {
  /** Tema oscuro (persistido). */
  dark: boolean;
  /** Pestaña visible; la URL manda al cargar. */
  activeTab: Tab;
  /** Filtro por hijo/mascota en la vista Hoy (persistido). */
  subjectFilter: string;
  /** Estado del canal SSE en vivo (efímero). */
  syncStatus: SyncStatus;
  setDark: (dark: boolean) => void;
  toggleTheme: () => void;
  setActiveTab: (tab: Tab) => void;
  setSubjectFilter: (subjectId: string) => void;
  setSyncStatus: (status: SyncStatus) => void;
}

function prefersDark(): boolean {
  if (typeof window === 'undefined') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/**
 * Estado de interfaz (no del servidor). Los datos de la API viven en
 * TanStack Query; aquí solo guardamos preferencias y estado efímero.
 */
export const useUIStore = create<UIState>()(
  persist(
    (set) => ({
      dark: prefersDark(),
      activeTab: 'today',
      subjectFilter: 'all',
      syncStatus: 'connecting',
      setDark: (dark) => set({ dark }),
      toggleTheme: () => set((state) => ({ dark: !state.dark })),
      setActiveTab: (activeTab) => set({ activeTab }),
      setSubjectFilter: (subjectFilter) => set({ subjectFilter }),
      setSyncStatus: (syncStatus) => set({ syncStatus }),
    }),
    {
      name: 'parent-routine-ui',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Solo persistimos preferencias; el tab lo controla la URL y el SSE es efímero.
      partialize: (state) => ({
        dark: state.dark,
        subjectFilter: state.subjectFilter,
      }),
    },
  ),
);
