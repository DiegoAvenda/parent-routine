import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './lib/api';
import { authClient, signOut } from './lib/auth';
import { getLocalDateStr } from './lib/dates';
import { registerServiceWorker } from './lib/push';
import type { Completion, TodayResponse } from './lib/types';
import { useSyncStream } from './hooks/useSyncStream';
import { SplashScreen } from './components/SplashScreen';
import { LoginScreen } from './components/LoginScreen';
import { TabBar, type Tab } from './components/TabBar';
import { TodayView } from './components/TodayView';
import { FamilyView } from './components/FamilyView';
import { HistoryView } from './components/HistoryView';
import { PushButton } from './components/PushButton';
import { ThemeToggle } from './components/ThemeToggle';
import { useToast } from './components/Toast';
import { Avatar, Button, Card, cx } from './components/ui';
import { useUIStore } from './store/uiStore';

interface AuthenticatedAppProps {
  name: string;
  email: string;
  image: string | null;
}

interface ToggleVars {
  routineId: string;
  dateStr: string;
}

interface ToggleContext {
  previous?: TodayResponse;
}

function AuthenticatedApp({ name, email, image }: AuthenticatedAppProps) {
  const queryClient = useQueryClient();
  const notify = useToast();

  const dark = useUIStore((state) => state.dark);
  const toggleTheme = useUIStore((state) => state.toggleTheme);
  const tab = useUIStore((state) => state.activeTab);
  const setActiveTab = useUIStore((state) => state.setActiveTab);
  const syncStatus = useUIStore((state) => state.syncStatus);

  // La URL manda al cargar: enlaces ?tab=family y atajos de la PWA.
  useEffect(() => {
    const requested = new URLSearchParams(window.location.search).get('tab');
    if (requested === 'family' || requested === 'history') setActiveTab(requested);
    else if (requested === 'today') setActiveTab('today');
  }, [setActiveTab]);

  const [clock, setClock] = useState(() => new Date());
  useEffect(() => {
    const interval = window.setInterval(() => setClock(new Date()), 60_000);
    return () => window.clearInterval(interval);
  }, []);

  const householdQuery = useQuery({
    queryKey: ['household'],
    queryFn: api.getHousehold,
  });

  const household = householdQuery.data?.household;
  const members = householdQuery.data?.members ?? [];
  const timezone = household?.timezone ?? 'America/Mexico_City';

  const dateStr = useMemo(
    () => getLocalDateStr(timezone, clock),
    [timezone, clock],
  );

  const todayQuery = useQuery({
    queryKey: ['today', dateStr],
    queryFn: () => api.getToday(dateStr),
    enabled: Boolean(household),
  });

  useSyncStream(household?.id);

  const toggleMutation = useMutation<
    { completed: boolean; dateStr: string },
    Error,
    ToggleVars,
    ToggleContext
  >({
    mutationFn: (variables) => api.toggleRoutine(variables.routineId, variables.dateStr),
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: ['today', variables.dateStr] });
      const previous = queryClient.getQueryData<TodayResponse>([
        'today',
        variables.dateStr,
      ]);

      if (previous) {
        const target = previous.routines.find(
          (item) => item.routine.id === variables.routineId,
        );
        const willComplete = !target?.completion;

        const optimisticCompletion: Completion | null = willComplete
          ? {
              routineId: variables.routineId,
              completedByUserId: 'optimistic',
              completedByName: name,
              completedAt: new Date().toISOString(),
            }
          : null;

        queryClient.setQueryData<TodayResponse>(['today', variables.dateStr], {
          ...previous,
          completed: Math.max(0, previous.completed + (willComplete ? 1 : -1)),
          routines: previous.routines.map((item) =>
            item.routine.id === variables.routineId
              ? { ...item, completion: optimisticCompletion }
              : item,
          ),
        });
      }

      return { previous };
    },
    onError: (error, variables, context) => {
      if (context?.previous) {
        queryClient.setQueryData(['today', variables.dateStr], context.previous);
      }
      notify(error.message || 'No se pudo actualizar la rutina', 'error');
    },
    onSettled: (_data, _error, variables) => {
      void queryClient.invalidateQueries({ queryKey: ['today', variables.dateStr] });
      void queryClient.invalidateQueries({ queryKey: ['history'] });
    },
  });

  const toggleRef = useRef(toggleMutation.mutate);
  toggleRef.current = toggleMutation.mutate;

  // Enlace profundo desde la notificación: /?complete=routineId&date=YYYY-MM-DD
  const handledDeepLink = useRef(false);
  useEffect(() => {
    if (!household || handledDeepLink.current) return;
    const params = new URLSearchParams(window.location.search);
    const routineId = params.get('complete');
    if (!routineId) return;

    handledDeepLink.current = true;
    const targetDate = params.get('date') ?? dateStr;

    const cleanUrl = new URL(window.location.href);
    cleanUrl.searchParams.delete('complete');
    cleanUrl.searchParams.delete('date');
    window.history.replaceState({}, '', `${cleanUrl.pathname}${cleanUrl.search}`);

    toggleRef.current({ routineId, dateStr: targetDate });
  }, [household, dateStr]);

  // Mensajes del service worker (acción "Ya lo hice" desde la notificación).
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;

    const onMessage = (event: MessageEvent) => {
      const data = event.data as {
        type?: string;
        routineId?: string;
        dateStr?: string;
        ok?: boolean;
      };
      if (data?.type !== 'routine-completed') return;

      if (data.ok === false && data.routineId && data.dateStr) {
        toggleRef.current({ routineId: data.routineId, dateStr: data.dateStr });
        return;
      }

      void queryClient.invalidateQueries({ queryKey: ['today'] });
      void queryClient.invalidateQueries({ queryKey: ['history'] });
      notify('Rutina marcada desde la notificación ✓', 'success');
    };

    navigator.serviceWorker.addEventListener('message', onMessage);
    return () => navigator.serviceWorker.removeEventListener('message', onMessage);
  }, [queryClient, notify]);

  const handleTabChange = (next: Tab) => {
    setActiveTab(next);
    const url = new URL(window.location.href);
    if (next === 'today') url.searchParams.delete('tab');
    else url.searchParams.set('tab', next);
    window.history.replaceState({}, '', `${url.pathname}${url.search}`);
  };

  const pendingId = toggleMutation.isPending
    ? toggleMutation.variables?.routineId ?? null
    : null;

  const syncLabel =
    syncStatus === 'live'
      ? 'Sincronizado en vivo'
      : syncStatus === 'connecting'
        ? 'Conectando…'
        : 'Sin conexión en vivo';

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="pt-safe sticky top-0 z-30 border-b border-slate-200/70 bg-white/85 backdrop-blur-lg dark:border-slate-800 dark:bg-slate-950/85">
        <div className="mx-auto flex max-w-2xl items-center gap-2 px-4 py-3">
          <div
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-indigo-700 text-sm font-bold text-white"
            aria-hidden="true"
          >
            ✓
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold leading-tight">
              {household?.name ?? 'Mi hogar'}
            </p>
            <p className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400">
              <span
                className={cx(
                  'h-1.5 w-1.5 rounded-full',
                  syncStatus === 'live'
                    ? 'bg-emerald-500'
                    : syncStatus === 'connecting'
                      ? 'animate-pulse bg-amber-400'
                      : 'bg-slate-400',
                )}
              />
              {syncLabel}
            </p>
          </div>

          <PushButton />
          <ThemeToggle dark={dark} onToggle={toggleTheme} />

          <details className="relative">
            <summary className="flex cursor-pointer list-none items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 [&::-webkit-details-marker]:hidden">
              <Avatar name={name} image={image} />
            </summary>
            <div className="absolute right-0 z-40 mt-2 w-60 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
              <div className="px-3 py-2">
                <p className="truncate text-sm font-semibold">{name}</p>
                <p className="truncate text-xs text-slate-500 dark:text-slate-400">{email}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  void signOut();
                }}
                className="mt-1 w-full rounded-xl px-3 py-2 text-left text-sm font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
              >
                Cerrar sesión
              </button>
            </div>
          </details>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl px-4 pb-28 pt-5">
        {householdQuery.isError ? (
          <Card className="text-center">
            <p className="text-2xl" aria-hidden="true">
              ⚠️
            </p>
            <p className="mt-2 text-sm font-medium">
              No se pudo cargar tu hogar. Revisa tu conexión.
            </p>
            <Button className="mt-4" onClick={() => void householdQuery.refetch()}>
              Reintentar
            </Button>
          </Card>
        ) : (
          <>
            {tab === 'today' && (
              <TodayView
                data={todayQuery.data}
                isLoading={todayQuery.isLoading}
                timezone={timezone}
                pendingId={pendingId}
                onToggle={(routineId) =>
                  toggleMutation.mutate({ routineId, dateStr })
                }
                onGoFamily={() => handleTabChange('family')}
              />
            )}

            {tab === 'family' && (
              <FamilyView
                household={household}
                members={members}
                isLoading={householdQuery.isLoading}
              />
            )}

            {tab === 'history' && <HistoryView />}
          </>
        )}
      </main>

      <TabBar active={tab} onChange={handleTabChange} />
    </div>
  );
}

export default function App() {
  const { data: session, isPending } = authClient.useSession();
  const dark = useUIStore((state) => state.dark);

  useEffect(() => {
    void registerServiceWorker();
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', dark);
  }, [dark]);

  if (isPending) return <SplashScreen />;
  if (!session?.user) return <LoginScreen />;

  return (
    <AuthenticatedApp
      name={session.user.name || 'Cuidador'}
      email={session.user.email || ''}
      image={session.user.image ?? null}
    />
  );
}
