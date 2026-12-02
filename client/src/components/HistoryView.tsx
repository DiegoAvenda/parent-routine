import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { formatShortDay, percent } from '../lib/dates';
import type { HistoryDay } from '../lib/types';
import { Card, cx, SectionTitle, Spinner } from './ui';

function Ring({ rate, label, detail }: { rate: number; label: string; detail: string }) {
  const percentage = percent(rate);
  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - percentage / 100);

  return (
    <div className="flex items-center gap-3 rounded-2xl border border-slate-200 p-3 dark:border-slate-700">
      <svg width="68" height="68" viewBox="0 0 68 68" className="-rotate-90" aria-hidden="true">
        <circle
          cx="34"
          cy="34"
          r={radius}
          fill="none"
          strokeWidth="7"
          className="stroke-slate-200 dark:stroke-slate-800"
        />
        <circle
          cx="34"
          cy="34"
          r={radius}
          fill="none"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          className="stroke-indigo-500 transition-all duration-700"
        />
      </svg>
      <div className="min-w-0">
        <p className="text-2xl font-extrabold leading-none text-slate-900 dark:text-white">
          {percentage}%
        </p>
        <p className="mt-1 text-xs font-semibold text-slate-600 dark:text-slate-300">{label}</p>
        <p className="text-[11px] text-slate-500 dark:text-slate-400">{detail}</p>
      </div>
    </div>
  );
}

function heatClass(day: HistoryDay): string {
  if (day.total === 0) return 'bg-slate-100 dark:bg-slate-800';
  if (day.rate >= 1) return 'bg-emerald-500';
  if (day.rate >= 0.75) return 'bg-emerald-400';
  if (day.rate >= 0.5) return 'bg-amber-400';
  if (day.rate > 0) return 'bg-rose-400';
  return 'bg-slate-200 dark:bg-slate-700';
}

export function HistoryView() {
  const historyQuery = useQuery({
    queryKey: ['history', 30],
    queryFn: () => api.getHistory(30),
  });

  if (historyQuery.isLoading) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500 dark:text-slate-400">
        <Spinner className="h-5 w-5" /> Cargando historial…
      </div>
    );
  }

  if (historyQuery.isError || !historyQuery.data) {
    return (
      <Card className="text-center">
        <p className="text-2xl" aria-hidden="true">
          ⚠️
        </p>
        <p className="mt-2 text-sm font-medium text-slate-700 dark:text-slate-200">
          No se pudo cargar el historial
        </p>
        <button
          type="button"
          onClick={() => void historyQuery.refetch()}
          className="mt-3 text-sm font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
        >
          Reintentar
        </button>
      </Card>
    );
  }

  const { days, last7, last30 } = historyQuery.data;
  const lastWeek = days.slice(-7);

  return (
    <div className="space-y-5">
      <Card>
        <SectionTitle>Cumplimiento</SectionTitle>
        <div className="grid gap-2 sm:grid-cols-2">
          <Ring
            rate={last7.rate}
            label="Últimos 7 días"
            detail={`${last7.completed} de ${last7.total} rutinas`}
          />
          <Ring
            rate={last30.rate}
            label="Últimos 30 días"
            detail={`${last30.completed} de ${last30.total} rutinas`}
          />
        </div>
      </Card>

      <Card>
        <SectionTitle>Últimos 7 días</SectionTitle>
        <div className="flex h-40 items-end justify-between gap-2">
          {lastWeek.map((day) => {
            const height = day.total === 0 ? 0 : Math.max(4, percent(day.rate));
            return (
              <div key={day.dateStr} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                  {day.total > 0 ? `${day.completed}/${day.total}` : '—'}
                </span>
                <div className="flex h-24 w-full items-end rounded-lg bg-slate-100 dark:bg-slate-800">
                  <div
                    className={cx(
                      'w-full rounded-lg transition-all duration-500',
                      height >= 100
                        ? 'bg-emerald-500'
                        : height >= 50
                          ? 'bg-indigo-500'
                          : 'bg-indigo-400',
                    )}
                    style={{ height: `${height}%` }}
                  />
                </div>
                <span className="truncate text-[10px] font-medium text-slate-500 dark:text-slate-400">
                  {formatShortDay(day.dateStr)}
                </span>
              </div>
            );
          })}
        </div>
      </Card>

      <Card>
        <SectionTitle>Mapa de 30 días</SectionTitle>
        <div className="grid grid-cols-10 gap-1.5">
          {days.map((day) => (
            <div
              key={day.dateStr}
              title={`${day.dateStr}: ${day.completed}/${day.total}`}
              className={cx('aspect-square rounded-md', heatClass(day))}
            />
          ))}
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-3 text-[10px] font-medium text-slate-500 dark:text-slate-400">
          <span className="flex items-center gap-1">
            <span className="h-3 w-3 rounded bg-emerald-500" /> 100%
          </span>
          <span className="flex items-center gap-1">
            <span className="h-3 w-3 rounded bg-amber-400" /> 50–99%
          </span>
          <span className="flex items-center gap-1">
            <span className="h-3 w-3 rounded bg-rose-400" /> &lt;50%
          </span>
          <span className="flex items-center gap-1">
            <span className="h-3 w-3 rounded bg-slate-200 dark:bg-slate-700" /> Sin rutinas
          </span>
        </div>
      </Card>
    </div>
  );
}
