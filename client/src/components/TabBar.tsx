import { cx } from './ui';
import type { Tab } from '../store/uiStore';

export type { Tab } from '../store/uiStore';

const TABS: Array<{ id: Tab; label: string; icon: string }> = [
  { id: 'today', label: 'Hoy', icon: '☀️' },
  { id: 'family', label: 'Familia', icon: '👨‍👩‍👧' },
  { id: 'history', label: 'Historial', icon: '📊' },
];

export function TabBar({
  active,
  onChange,
}: {
  active: Tab;
  onChange: (tab: Tab) => void;
}) {
  return (
    <nav
      aria-label="Navegación principal"
      className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200/80 bg-white/90 backdrop-blur-lg dark:border-slate-800 dark:bg-slate-950/90"
    >
      <div className="mx-auto flex max-w-2xl pb-safe">
        {TABS.map((tab) => {
          const isActive = tab.id === active;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChange(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={cx(
                'flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] font-semibold transition',
                isActive
                  ? 'text-indigo-600 dark:text-indigo-400'
                  : 'text-slate-400 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300',
              )}
            >
              <span
                className={cx(
                  'flex h-8 w-12 items-center justify-center rounded-full text-lg transition',
                  isActive && 'bg-indigo-50 dark:bg-indigo-950/60',
                )}
                aria-hidden="true"
              >
                {tab.icon}
              </span>
              {tab.label}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
