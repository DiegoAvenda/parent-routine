import { Router } from 'express';
import type { AppAuth } from '../auth.js';
import { requireAuth, currentUser } from '../lib/auth-helpers.js';
import { getOrCreateHouseholdForUser } from '../lib/household.js';
import { fail } from '../lib/http.js';
import { getLocalDateStr, isRoutineDueOn, lastNDates } from '../lib/time.js';
import { dailyLogs, routines } from '../db.js';

interface DayStat {
  dateStr: string;
  total: number;
  completed: number;
  rate: number;
}

function summarize(days: DayStat[]): { total: number; completed: number; rate: number } {
  const total = days.reduce((sum, day) => sum + day.total, 0);
  const completed = days.reduce((sum, day) => sum + day.completed, 0);
  return { total, completed, rate: total > 0 ? completed / total : 0 };
}

export function createHistoryRouter(auth: AppAuth): Router {
  const router = Router();
  router.use(requireAuth(auth));

  // Cumplimiento de los últimos N días (7 y 30 por defecto).
  router.get('/', async (req, res) => {
    try {
      const user = currentUser(req);
      const household = await getOrCreateHouseholdForUser(user);

      const requestedDays = Number(req.query.days ?? 30);
      const days =
        Number.isFinite(requestedDays) && requestedDays >= 1 && requestedDays <= 90
          ? Math.round(requestedDays)
          : 30;

      const today = getLocalDateStr(household.timezone);
      const dates = lastNDates(today, days);

      const [routineDocs, logs] = await Promise.all([
        routines().find({ householdId: household._id, isActive: true }).toArray(),
        dailyLogs()
          .find({
            householdId: household._id,
            dateStr: { $in: dates },
          })
          .toArray(),
      ]);

      const logByDate = new Map(logs.map((log) => [log.dateStr, log]));

      const stats: DayStat[] = dates.map((dateStr) => {
        const due = routineDocs.filter((routine) => isRoutineDueOn(routine, dateStr));
        const dueIds = new Set(due.map((routine) => routine._id.toHexString()));
        const log = logByDate.get(dateStr);
        const completed = log
          ? log.completions.filter((completion) => dueIds.has(completion.routineId)).length
          : 0;
        return {
          dateStr,
          total: due.length,
          completed,
          rate: due.length > 0 ? completed / due.length : 0,
        };
      });

      res.json({
        days: stats,
        last7: summarize(stats.slice(-7)),
        last30: summarize(stats.slice(-Math.min(30, stats.length))),
      });
    } catch (error) {
      console.error('[history] GET /', error);
      fail(res, 500, 'No se pudo cargar el historial');
    }
  });

  return router;
}
