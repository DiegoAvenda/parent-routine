import { Router } from 'express';
import { ObjectId } from 'mongodb';
import type { AppAuth } from '../auth.js';
import { requireAuth, currentUser } from '../lib/auth-helpers.js';
import { getOrCreateHouseholdForUser, serializeRoutine } from '../lib/household.js';
import { fail, trimmed } from '../lib/http.js';
import { getLocalDateStr, isTimeStr } from '../lib/time.js';
import { routines } from '../db.js';
import { templatesFor } from '../templates.js';
import type {
  Household,
  Routine,
  RoutineCategory,
  RoutineTemplate,
  SubjectType,
  TimeBlock,
} from '../schema.js';

const CATEGORIES: RoutineCategory[] = ['hygiene', 'food', 'walk', 'sleep', 'health'];
const TIME_BLOCKS: TimeBlock[] = ['morning', 'afternoon', 'night'];

function isCategory(value: unknown): value is RoutineCategory {
  return typeof value === 'string' && CATEGORIES.includes(value as RoutineCategory);
}

function isTimeBlock(value: unknown): value is TimeBlock {
  return typeof value === 'string' && TIME_BLOCKS.includes(value as TimeBlock);
}

function parseInterval(value: unknown, fallback = 1): number | null {
  if (value === undefined || value === null || value === '') return fallback;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return null;
  const rounded = Math.round(parsed);
  if (rounded < 1 || rounded > 365) return null;
  return rounded;
}

function resolveSubjectId(
  value: unknown,
  household: Household,
): { ok: true; subjectId: string | null } | { ok: false } {
  if (value === null || value === undefined || value === '') {
    return { ok: true, subjectId: null };
  }
  if (typeof value !== 'string') return { ok: false };
  const exists = household.subjects.some((subject) => subject.id === value);
  return exists ? { ok: true, subjectId: value } : { ok: false };
}

function buildTemplate(body: unknown): RoutineTemplate | null {
  if (!body || typeof body !== 'object') return null;
  const data = body as Record<string, unknown>;
  const title = trimmed(data.title);
  if (!title) return null;
  if (!isCategory(data.category)) return null;
  if (!isTimeBlock(data.timeBlock)) return null;
  const scheduledTime = trimmed(data.scheduledTime);
  if (!scheduledTime || !isTimeStr(scheduledTime)) return null;
  const intervalDays = parseInterval(data.intervalDays);
  if (intervalDays === null) return null;
  return {
    title: title.slice(0, 80),
    category: data.category,
    timeBlock: data.timeBlock,
    scheduledTime,
    intervalDays,
  };
}

export function createRoutinesRouter(auth: AppAuth): Router {
  const router = Router();
  router.use(requireAuth(auth));

  // Catálogo completo (incluye pausadas).
  router.get('/', async (req, res) => {
    try {
      const user = currentUser(req);
      const household = await getOrCreateHouseholdForUser(user);
      const docs = await routines()
        .find({ householdId: household._id })
        .sort({ scheduledTime: 1 })
        .toArray();
      res.json({ routines: docs.map(serializeRoutine) });
    } catch (error) {
      console.error('[routines] GET /', error);
      fail(res, 500, 'No se pudieron cargar las rutinas');
    }
  });

  // Plantillas semilla para el modal de Activación Rápida.
  router.get('/templates', async (req, res) => {
    try {
      const type: SubjectType = req.query.type === 'pet' ? 'pet' : 'child';
      res.json({ templates: templatesFor(type) });
    } catch (error) {
      console.error('[routines] GET /templates', error);
      fail(res, 500, 'No se pudieron cargar las plantillas');
    }
  });

  // Crear rutina personalizada.
  router.post('/', async (req, res) => {
    try {
      const user = currentUser(req);
      const household = await getOrCreateHouseholdForUser(user);

      const title = trimmed(req.body?.title);
      if (!title) {
        fail(res, 400, 'El título es obligatorio');
        return;
      }
      if (!isCategory(req.body?.category)) {
        fail(res, 400, 'Categoría inválida');
        return;
      }
      if (!isTimeBlock(req.body?.timeBlock)) {
        fail(res, 400, 'Bloque horario inválido');
        return;
      }
      const scheduledTime = trimmed(req.body?.scheduledTime);
      if (!scheduledTime || !isTimeStr(scheduledTime)) {
        fail(res, 400, 'Hora inválida (formato HH:mm)');
        return;
      }
      const intervalDays = parseInterval(req.body?.intervalDays);
      if (intervalDays === null) {
        fail(res, 400, 'El intervalo debe estar entre 1 y 365 días');
        return;
      }
      const subject = resolveSubjectId(req.body?.subjectId, household);
      if (!subject.ok) {
        fail(res, 400, 'El hijo/mascota seleccionado no existe');
        return;
      }

      const now = new Date().toISOString();
      const routine: Routine = {
        _id: new ObjectId(),
        householdId: household._id,
        subjectId: subject.subjectId,
        title: title.slice(0, 80),
        category: req.body.category,
        timeBlock: req.body.timeBlock,
        scheduledTime,
        intervalDays,
        isActive: req.body?.isActive === false ? false : true,
        startDate: getLocalDateStr(household.timezone),
        createdAt: now,
        updatedAt: now,
      };

      await routines().insertOne(routine);
      res.status(201).json({ routine: serializeRoutine(routine) });
    } catch (error) {
      console.error('[routines] POST /', error);
      fail(res, 500, 'No se pudo crear la rutina');
    }
  });

  // Crear varias rutinas de golpe (Activación Rápida).
  router.post('/bulk', async (req, res) => {
    try {
      const user = currentUser(req);
      const household = await getOrCreateHouseholdForUser(user);

      const subject = resolveSubjectId(req.body?.subjectId, household);
      if (!subject.ok) {
        fail(res, 400, 'El hijo/mascota seleccionado no existe');
        return;
      }

      const rawTemplates = Array.isArray(req.body?.templates) ? req.body.templates : [];
      if (rawTemplates.length === 0) {
        fail(res, 400, 'No hay rutinas para crear');
        return;
      }
      if (rawTemplates.length > 30) {
        fail(res, 400, 'Máximo 30 rutinas por lote');
        return;
      }

      const parsed: RoutineTemplate[] = [];
      for (const raw of rawTemplates) {
        const template = buildTemplate(raw);
        if (!template) {
          fail(res, 400, 'Una de las rutinas tiene datos inválidos');
          return;
        }
        parsed.push(template);
      }

      const now = new Date().toISOString();
      const startDate = getLocalDateStr(household.timezone);
      const docs: Routine[] = parsed.map((template) => ({
        _id: new ObjectId(),
        householdId: household._id,
        subjectId: subject.subjectId,
        title: template.title,
        category: template.category,
        timeBlock: template.timeBlock,
        scheduledTime: template.scheduledTime,
        intervalDays: template.intervalDays,
        isActive: true,
        startDate,
        createdAt: now,
        updatedAt: now,
      }));

      await routines().insertMany(docs);
      res.status(201).json({ routines: docs.map(serializeRoutine) });
    } catch (error) {
      console.error('[routines] POST /bulk', error);
      fail(res, 500, 'No se pudieron crear las rutinas');
    }
  });

  // Editar horario, pausar/activar o reasignar una rutina.
  router.patch('/:routineId', async (req, res) => {
    try {
      const user = currentUser(req);
      const household = await getOrCreateHouseholdForUser(user);
      const { routineId } = req.params;

      if (!ObjectId.isValid(routineId)) {
        fail(res, 400, 'Identificador de rutina inválido');
        return;
      }

      const existing = await routines().findOne({
        _id: new ObjectId(routineId),
        householdId: household._id,
      });
      if (!existing) {
        fail(res, 404, 'Rutina no encontrada');
        return;
      }

      const sets: Record<string, unknown> = {};

      const title = trimmed(req.body?.title);
      if (title) sets.title = title.slice(0, 80);

      if (req.body?.category !== undefined) {
        if (!isCategory(req.body.category)) {
          fail(res, 400, 'Categoría inválida');
          return;
        }
        sets.category = req.body.category;
      }

      if (req.body?.timeBlock !== undefined) {
        if (!isTimeBlock(req.body.timeBlock)) {
          fail(res, 400, 'Bloque horario inválido');
          return;
        }
        sets.timeBlock = req.body.timeBlock;
      }

      if (req.body?.scheduledTime !== undefined) {
        const scheduledTime = trimmed(req.body.scheduledTime);
        if (!scheduledTime || !isTimeStr(scheduledTime)) {
          fail(res, 400, 'Hora inválida (formato HH:mm)');
          return;
        }
        sets.scheduledTime = scheduledTime;
      }

      if (req.body?.intervalDays !== undefined) {
        const intervalDays = parseInterval(req.body.intervalDays);
        if (intervalDays === null) {
          fail(res, 400, 'El intervalo debe estar entre 1 y 365 días');
          return;
        }
        sets.intervalDays = intervalDays;
      }

      if (req.body?.isActive !== undefined) {
        sets.isActive = Boolean(req.body.isActive);
      }

      if (req.body?.subjectId !== undefined) {
        const subject = resolveSubjectId(req.body.subjectId, household);
        if (!subject.ok) {
          fail(res, 400, 'El hijo/mascota seleccionado no existe');
          return;
        }
        sets.subjectId = subject.subjectId;
      }

      if (Object.keys(sets).length === 0) {
        fail(res, 400, 'Nada que actualizar');
        return;
      }

      sets.updatedAt = new Date().toISOString();

      const updated = await routines().findOneAndUpdate(
        { _id: existing._id },
        { $set: sets },
        { returnDocument: 'after' },
      );

      res.json({ routine: updated ? serializeRoutine(updated) : null });
    } catch (error) {
      console.error('[routines] PATCH /:routineId', error);
      fail(res, 500, 'No se pudo actualizar la rutina');
    }
  });

  // Eliminar rutina.
  router.delete('/:routineId', async (req, res) => {
    try {
      const user = currentUser(req);
      const household = await getOrCreateHouseholdForUser(user);
      const { routineId } = req.params;

      if (!ObjectId.isValid(routineId)) {
        fail(res, 400, 'Identificador de rutina inválido');
        return;
      }

      const result = await routines().deleteOne({
        _id: new ObjectId(routineId),
        householdId: household._id,
      });

      if (result.deletedCount === 0) {
        fail(res, 404, 'Rutina no encontrada');
        return;
      }

      res.json({ ok: true });
    } catch (error) {
      console.error('[routines] DELETE /:routineId', error);
      fail(res, 500, 'No se pudo eliminar la rutina');
    }
  });

  return router;
}
