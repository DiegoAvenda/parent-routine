import { formatClock, formatTimeLabel, initials } from '../lib/dates';
import {
  CATEGORY_EMOJI,
  CATEGORY_LABELS,
  type TodayItem,
} from '../lib/types';
import { cx } from './ui';

interface RoutineCardProps {
  item: TodayItem;
  timezone: string;
  pending: boolean;
  onToggle: (routineId: string) => void;
}

export function RoutineCard({ item, timezone, pending, onToggle }: RoutineCardProps) {
  const { routine, subject, completion } = item;
  const done = completion !== null;

  return (
    <button
      type="button"
      onClick={() => onToggle(routine.id)}
      disabled={pending}
      aria-pressed={done}
      className={cx(
        'w-full rounded-2xl border p-4 text-left transition active:scale-[0.99] disabled:opacity-60',
        done
          ? 'border-emerald-200 bg-emerald-50/70 dark:border-emerald-900/60 dark:bg-emerald-950/30'
          : 'border-slate-200 bg-white shadow-sm hover:border-indigo-200 hover:shadow dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-900',
      )}
    >
      <div className="flex items-start gap-3">
        <span
          aria-hidden="true"
          className={cx(
            'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold transition',
            done
              ? 'border-emerald-500 bg-emerald-500 text-white'
              : 'border-slate-300 text-transparent dark:border-slate-600',
          )}
        >
          ✓
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            <p
              className={cx(
                'font-semibold leading-tight',
                done
                  ? 'text-slate-500 line-through dark:text-slate-400'
                  : 'text-slate-900 dark:text-white',
              )}
            >
              {routine.title}
            </p>
            <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {formatTimeLabel(routine.scheduledTime)}
            </span>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {subject && (
              <span
                className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold"
                style={{ backgroundColor: `${subject.color}1f`, color: subject.color }}
              >
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: subject.color }}
                />
                {subject.type === 'pet' ? '🐾' : '👶'} {subject.name}
              </span>
            )}
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
              {CATEGORY_EMOJI[routine.category]} {CATEGORY_LABELS[routine.category]}
            </span>
            {routine.intervalDays > 1 && (
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                cada {routine.intervalDays} días
              </span>
            )}
          </div>

          {completion && (
            <div className="mt-2.5 flex items-center gap-2 text-[11px]">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500 text-[9px] font-bold text-white">
                {initials(completion.completedByName)}
              </span>
              <span className="font-semibold text-emerald-700 dark:text-emerald-300">
                Hecho por {completion.completedByName}
              </span>
              <span className="text-emerald-600/80 dark:text-emerald-400/80">
                · {formatClock(completion.completedAt, timezone)}
              </span>
            </div>
          )}
        </div>
      </div>
    </button>
  );
}
