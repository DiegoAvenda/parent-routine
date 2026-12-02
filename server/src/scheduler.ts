import cron from 'node-cron';
import { dailyLogs, households, pushSubscriptions, routines } from './db.js';
import { formatTimeLabel, getLocalParts, isRoutineDueOn } from './lib/time.js';
import {
  configureWebPush,
  sendPushToSubscription,
  type PushPayload,
} from './lib/push.js';
import type { Household, Routine } from './schema.js';

let task: ReturnType<typeof cron.schedule> | null = null;
let isRunning = false;

export interface SchedulerRunResult {
  households: number;
  routines: number;
  notifications: number;
  removed: number;
}

export function buildNotificationPayload(
  household: Household,
  routine: Routine,
  dateStr: string,
): PushPayload {
  const subject = routine.subjectId
    ? household.subjects.find((item) => item.id === routine.subjectId)
    : undefined;
  const subjectName = subject?.name;
  const routineId = routine._id.toHexString();
  const timeLabel = formatTimeLabel(routine.scheduledTime);

  const title = subjectName
    ? `⏰ ${routine.title} · ${subjectName}`
    : `⏰ ${routine.title}`;

  const body = subjectName
    ? `Es hora de ${routine.title.toLowerCase()} para ${subjectName} (${timeLabel}).`
    : `Es hora de ${routine.title.toLowerCase()} (${timeLabel}).`;

  const apiUrl =
    process.env.PUBLIC_URL || process.env.BETTER_AUTH_URL || 'http://localhost:4000';

  return {
    title,
    body,
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-72.png',
    tag: `routine-${routineId}-${dateStr}`,
    renotify: true,
    vibrate: [120, 60, 120],
    timestamp: Date.now(),
    data: {
      routineId,
      dateStr,
      householdId: household._id.toHexString(),
      subjectName: subjectName ?? null,
      apiUrl,
      url: `/?complete=${routineId}&date=${dateStr}`,
    },
    actions: [
      { action: 'mark-done', title: '✓ Ya lo hice' },
      { action: 'open', title: 'Abrir app' },
    ],
  };
}

/**
 * Job que corre cada minuto:
 *  1. Calcula fecha y hora locales de cada hogar.
 *  2. Busca rutinas activas a esa hora, con intervalo vigente y sin completar.
 *  3. Envía push a TODOS los dispositivos del hogar en paralelo.
 *  4. Elimina suscripciones expiradas (404/410).
 */
export async function runDueNotifications(now = new Date()): Promise<SchedulerRunResult> {
  const result: SchedulerRunResult = {
    households: 0,
    routines: 0,
    notifications: 0,
    removed: 0,
  };

  if (isRunning) return result;
  isRunning = true;

  try {
    const allHouseholds = await households().find({}).toArray();

    for (const household of allHouseholds) {
      const { dateStr, time } = getLocalParts(household.timezone, now);

      const candidates = await routines()
        .find({
          householdId: household._id,
          isActive: true,
          scheduledTime: time,
        })
        .toArray();

      if (candidates.length === 0) continue;

      const due = candidates.filter((routine) => isRoutineDueOn(routine, dateStr));
      if (due.length === 0) continue;

      const log = await dailyLogs().findOne({
        householdId: household._id,
        dateStr,
      });
      const completedIds = new Set(
        (log?.completions ?? []).map((completion) => completion.routineId),
      );
      const pending = due.filter(
        (routine) => !completedIds.has(routine._id.toHexString()),
      );
      if (pending.length === 0) continue;

      const subscriptions = await pushSubscriptions()
        .find({ householdId: household._id })
        .toArray();
      if (subscriptions.length === 0) continue;

      result.households += 1;

      for (const routine of pending) {
        const payload = buildNotificationPayload(household, routine, dateStr);
        const outcomes = await Promise.allSettled(
          subscriptions.map((sub) =>
            sendPushToSubscription(sub.subscription, payload),
          ),
        );

        result.routines += 1;

        outcomes.forEach((outcome, index) => {
          const sub = subscriptions[index];
          if (!sub) return;
          if (outcome.status === 'fulfilled' && outcome.value.ok) {
            result.notifications += 1;
          } else if (outcome.status === 'fulfilled' && outcome.value.gone) {
            result.removed += 1;
            void pushSubscriptions().deleteOne({ _id: sub._id });
          }
        });
      }
    }

    if (result.notifications > 0 || result.removed > 0) {
      console.log(
        `[scheduler] Push enviados: ${result.notifications}, expirados eliminados: ${result.removed}`,
      );
    }

    return result;
  } finally {
    isRunning = false;
  }
}

export function startScheduler(): void {
  if (task) return;

  const pushReady = configureWebPush();
  if (!pushReady) {
    console.warn(
      '[scheduler] Cron activo, pero sin llaves VAPID no se enviarán notificaciones push.',
    );
  }

  task = cron.schedule('* * * * *', () => {
    runDueNotifications().catch((error) => {
      console.error('[scheduler] Error en el job de notificaciones:', error);
    });
  });

  console.log('[scheduler] Revisando rutinas cada minuto.');
}

export function stopScheduler(): void {
  if (task) {
    task.stop();
    task = null;
  }
}
