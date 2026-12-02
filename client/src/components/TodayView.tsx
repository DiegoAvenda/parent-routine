import { useEffect, useMemo } from 'react';
import { formatLongDate, percent } from '../lib/dates';
import {
  TIME_BLOCK_EMOJI,
  TIME_BLOCK_LABELS,
  type Subject,
  type TimeBlock,
  type TodayItem,
  type TodayResponse,
} from '../lib/types';
import { RoutineCard } from './RoutineCard';
import { Button, Card, cx } from './ui';
import { useUIStore } from '../store/uiStore';

interface TodayViewProps {
  data: TodayResponse | undefined;
  isLoading: boolean;
  timezone: string;
  onToggle: (routineId: string) => void;
  pendingId: string | null;
  onGoFamily: () => void;
}

const BLOCKS: TimeBlock[] = ['morning', 'afternoon', 'night'];

function Skeleton() {
  return (
    <div className="space-y-4">
      <div className="h-36 animate-pulse rounded-3xl bg-slate-200 dark:bg-slate-800" />
      <div className="flex gap-2">
        <div className="h-9 w-20 animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
        <div className="h-9 w-24 animate-pulse rounded-full bg-slate-200 dark:bg-slate-800" />
      </div>
      <div className="h-24 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
      <div className="h-24 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
    </div>
  );
}

export function TodayView({
  data,
  isLoading,
  timezone,
  onToggle,
  pendingId,
  onGoFamily,
}: TodayViewProps) {
  const filter = useUIStore((state) => state.subjectFilter);
  const setFilter = useUIStore((state) => state.setSubjectFilter);

  const subjects: Subject[] = data?.subjects ?? [];
  const allItems: TodayItem[] = data?.routines ?? [];

  const items = useMemo(
    () => (filter === 'all' ? allItems : allItems.filter((item) => item.subject?.id === filter)),
    [allItems, filter],
  );

  // Si el integrante filtrado ya no existe (p. ej. se eliminó), volvemos a Todos.
  useEffect(() => {
    if (!data) return;
    if (filter !== 'all' && !data.subjects.some((subject) => subject.id === filter)) {
      setFilter('all');
    }
  }, [data, filter, setFilter]);

  if (isLoading || !data) return <Skeleton />;

  const completionRate = data.total > 0 ? data.completed / data.total : 0;
  const percentage = percent(completionRate);
  const remaining = data.total - data.completed;

  const groups = BLOCKS.map((block) => ({
    block,
    label: TIME_BLOCK_LABELS[block],
    emoji: TIME_BLOCK_EMOJI[block],
    items: items.filter((item) => item.routine.timeBlock === block),
  })).filter((group) => group.items.length > 0);

  return (
    <div className="space-y-5">
      <section className="rounded-3xl bg-gradient-to-br from-indigo-600 to-violet-700 p-5 text-white shadow-lg shadow-indigo-600/20">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-100">
          {formatLongDate(data.dateStr)}
        </p>
        <div className="mt-2 flex items-end justify-between">
          <p className="text-3xl font-extrabold leading-none">
            {data.completed}
            <span className="text-lg font-semibold text-indigo-200"> / {data.total}</span>
          </p>
          <p className="text-sm font-bold text-indigo-100">{percentage}%</p>
        </div>
        <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-white/25">
          <div
            className="h-full rounded-full bg-white transition-all duration-500"
            style={{ width: `${percentage}%` }}
          />
        </div>
        <p className="mt-2 text-xs font-medium text-indigo-100">
          {data.total === 0
            ? 'Aún no hay rutinas configuradas para hoy.'
            : remaining === 0
              ? '¡Todo listo por hoy! 🎉'
              : `${remaining} ${remaining === 1 ? 'rutina pendiente' : 'rutinas pendientes'}`}
        </p>
      </section>

      {subjects.length > 0 && (
        <div className="no-scrollbar -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={cx(
              'shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold transition',
              filter === 'all'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'border border-slate-200 bg-white text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300',
            )}
          >
            Todos
          </button>
          {subjects.map((subject) => {
            const active = filter === subject.id;
            return (
              <button
                key={subject.id}
                type="button"
                onClick={() => setFilter(subject.id)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-xs font-semibold transition"
                style={
                  active
                    ? {
                        backgroundColor: subject.color,
                        borderColor: subject.color,
                        color: '#ffffff',
                      }
                    : {
                        borderColor: `${subject.color}66`,
                        color: subject.color,
                        backgroundColor: 'transparent',
                      }
                }
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: active ? '#ffffff' : subject.color }}
                />
                {subject.type === 'pet' ? '🐾' : '👶'} {subject.name}
              </button>
            );
          })}
        </div>
      )}

      {data.total === 0 ? (
        <Card className="text-center">
          <p className="text-4xl" aria-hidden="true">
            🌱
          </p>
          <h2 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
            Empieza tu rutina familiar
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Añade un hijo o mascota y activa las rutinas sugeridas con un toque.
          </p>
          <Button className="mt-4" onClick={onGoFamily}>
            Ir a Familia
          </Button>
        </Card>
      ) : groups.length === 0 ? (
        <Card className="text-center">
          <p className="text-3xl" aria-hidden="true">
            🔍
          </p>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
            No hay rutinas de este integrante para hoy.
          </p>
        </Card>
      ) : (
        groups.map((group) => {
          const doneCount = group.items.filter((item) => item.completion !== null).length;
          return (
            <section key={group.block}>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-sm font-bold text-slate-700 dark:text-slate-200">
                  <span aria-hidden="true">{group.emoji}</span>
                  {group.label}
                </h2>
                <span className="text-xs font-semibold text-slate-400 dark:text-slate-500">
                  {doneCount}/{group.items.length}
                </span>
              </div>
              <div className="space-y-2.5">
                {group.items.map((item) => (
                  <RoutineCard
                    key={item.routine.id}
                    item={item}
                    timezone={timezone}
                    pending={pendingId === item.routine.id}
                    onToggle={onToggle}
                  />
                ))}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
}
