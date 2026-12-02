import { Router } from 'express';
import { ObjectId } from 'mongodb';
import type { AppAuth } from '../auth.js';
import { requireAuth, currentUser } from '../lib/auth-helpers.js';
import { getOrCreateHouseholdForUser, serializeRoutine } from '../lib/household.js';
import { fail, trimmed } from '../lib/http.js';
import { getLocalDateStr, isDateStr, isRoutineDueOn } from '../lib/time.js';
import { dailyLogs, routines } from '../db.js';
import { emitToHousehold } from '../events.js';
import type { Completion, DailyLog, Household } from '../schema.js';

async function addCompletion(
  householdId: ObjectId,
  dateStr: string,
  completion: Completion,
): Promise<void> {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      await dailyLogs().updateOne(
        {
          householdId,
          dateStr,
          'completions.routineId': { $ne: completion.routineId },
        },
        {
          $setOnInsert: { householdId, dateStr },
          $push: { completions: completion },
        },
        { upsert: true },
      );
      return;
    } catch (error) {
      const code = (error as { code?: number }).code;
      if (code === 11000 && attempt === 0) continue;
      if (code === 11000) return; // ya estaba completada por una carrera
      throw error;
    }
  }
}

export function createTodayRouter(auth: AppAuth): Router {
  const router = Router();
  router.use(requireAuth(auth));

  // Vista "Hoy": rutinas activas que tocan hoy + estado de completado.
  router.get('/', async (req, res) => {
    try {
      const user = currentUser(req);
      const household = await getOrCreateHouseholdForUser(user);
      const today = getLocalDateStr(household.timezone);
      const requested = req.query.dateStr;
      const dateStr = isDateStr(requested) ? requested : today;

      const [routineDocs, log] = await Promise.all([
        routines()
          .find({ householdId: household._id, isActive: true })
          .sort({ scheduledTime: 1 })
          .toArray(),
        dailyLogs().findOne({ householdId: household._id, dateStr }),
      ]);

      const due = routineDocs.filter((routine) => isRoutineDueOn(routine, dateStr));
      const completionByRoutine = new Map<string, Completion>();
      for (const completion of log?.completions ?? []) {
        completionByRoutine.set(completion.routineId, completion);
      }
      const subjectById = new Map(household.subjects.map((subject) => [subject.id, subject]));

      const items = due.map((routine) => {
        const id = routine._id.toHexString();
        return {
          routine: serializeRoutine(routine),
          subject: routine.subjectId ? subjectById.get(routine.subjectId) ?? null : null,
          completion: completionByRoutine.get(id) ?? null,
        };
      });

      res.json({
        dateStr,
        today,
        timezone: household.timezone,
        householdId: household._id.toHexString(),
        subjects: household.subjects,
        routines: items,
        total: items.length,
        completed: items.filter((item) => item.completion !== null).length,
      });
    } catch (error) {
      console.error('[today] GET /', error);
      fail(res, 500, 'No se pudo cargar el día');
    }
  });

  // Marcar / desmarcar una rutina (con autoría y sincronización en vivo).
  router.post('/toggle', async (req, res) => {
    try {
      const user = currentUser(req);
      const household: Household = await getOrCreateHouseholdForUser(user);

      const routineId = trimmed(req.body?.routineId);
      if (!routineId || !ObjectId.isValid(routineId)) {
        fail(res, 400, 'Identificador de rutina inválido');
        return;
      }

      const routineDoc = await routines().findOne({
        _id: new ObjectId(routineId),
        householdId: household._id,
      });
      if (!routineDoc) {
        fail(res, 404, 'Rutina no encontrada');
        return;
      }

      const requestedDate = req.body?.dateStr;
      const dateStr = isDateStr(requestedDate)
        ? requestedDate
        : getLocalDateStr(household.timezone);

      const existing: DailyLog | null = await dailyLogs().findOne({
        householdId: household._id,
        dateStr,
      });
      const alreadyCompleted =
        existing?.completions.some((item) => item.routineId === routineId) ?? false;

      let completed: boolean;
      let completion: Completion | null = null;

      if (alreadyCompleted) {
        await dailyLogs().updateOne(
          { householdId: household._id, dateStr },
          { $pull: { completions: { routineId } } },
        );
        completed = false;
      } else {
        completion = {
          routineId,
          completedByUserId: user.id,
          completedByName: user.name,
          completedAt: new Date().toISOString(),
        };
        await addCompletion(household._id, dateStr, completion);
        completed = true;
      }

      const householdId = household._id.toHexString();
      emitToHousehold(householdId, 'routine-toggled', {
        type: 'routine-toggled',
        routineId,
        dateStr,
        householdId,
        completed,
        completedByUserId: user.id,
        completedByName: user.name,
        completedAt: completion?.completedAt ?? new Date().toISOString(),
      });

      res.json({ completed, dateStr, completion });
    } catch (error) {
      console.error('[today] POST /toggle', error);
      fail(res, 500, 'No se pudo actualizar la rutina');
    }
  });

  return router;
}
