import { useEffect, useState } from 'react';
import {
  getExistingSubscription,
  notificationPermission,
  subscribeToPush,
  unsubscribeFromPush,
  type PushFailureReason,
} from '../lib/push';
import { useToast } from './Toast';
import { cx, Spinner } from './ui';

const FAILURE_MESSAGES: Record<PushFailureReason, string> = {
  unsupported: 'Este navegador no soporta notificaciones push.',
  denied: 'Permiso denegado. Actívalo desde los ajustes del navegador.',
  sw: 'No se pudo registrar el service worker.',
  'not-configured': 'El servidor no tiene configuradas las llaves VAPID.',
  error: 'No se pudieron activar las notificaciones.',
};

type PushState = 'loading' | 'off' | 'on' | 'busy';

export function PushButton() {
  const notify = useToast();
  const [state, setState] = useState<PushState>('loading');

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const permission = notificationPermission();
        const subscription =
          permission === 'granted' ? await getExistingSubscription() : null;
        if (!cancelled) setState(subscription ? 'on' : 'off');
      } catch {
        if (!cancelled) setState('off');
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleClick = async () => {
    if (state === 'busy' || state === 'loading') return;

    if (state === 'on') {
      setState('busy');
      const result = await unsubscribeFromPush();
      if (result.ok) {
        setState('off');
        notify('Notificaciones desactivadas en este dispositivo', 'info');
      } else {
        setState('on');
        notify('No se pudieron desactivar las notificaciones', 'error');
      }
      return;
    }

    setState('busy');
    const result = await subscribeToPush();
    if (result.ok) {
      setState('on');
      notify('Notificaciones activadas en este dispositivo 🔔', 'success');
      return;
    }

    setState('off');
    notify(FAILURE_MESSAGES[result.reason ?? 'error'], 'error');
  };

  const active = state === 'on';

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={state === 'busy' || state === 'loading'}
      aria-label={active ? 'Desactivar notificaciones' : 'Activar notificaciones'}
      title={active ? 'Notificaciones activadas' : 'Activar notificaciones push'}
      className={cx(
        'flex h-10 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold transition disabled:opacity-70',
        active
          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
          : 'bg-slate-100 text-slate-500 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700',
      )}
    >
      {state === 'loading' || state === 'busy' ? (
        <Spinner className="h-4 w-4" />
      ) : (
        <span aria-hidden="true">{active ? '🔔' : '🔕'}</span>
      )}
      <span className="hidden sm:inline">{active ? 'Avisos ON' : 'Activar avisos'}</span>
    </button>
  );
}
