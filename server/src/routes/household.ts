import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { ObjectId } from 'mongodb';
import type { AppAuth } from '../auth.js';
import { requireAuth, currentUser } from '../lib/auth-helpers.js';
import { getOrCreateHouseholdForUser, serializeHousehold } from '../lib/household.js';
import { fail, trimmed } from '../lib/http.js';
import { isValidTimeZone } from '../lib/time.js';
import {
  dailyLogs,
  households,
  pushSubscriptions,
  routines,
  usersCollection,
} from '../db.js';
import type {
  DailyLog,
  Household,
  MemberInfo,
  Subject,
  SubjectType,
} from '../schema.js';

const SUBJECT_COLORS = [
  '#6366f1',
  '#ec4899',
  '#f59e0b',
  '#10b981',
  '#06b6d4',
  '#8b5cf6',
  '#ef4444',
  '#84cc16',
];

function serializeMember(doc: Record<string, unknown>): MemberInfo {
  const id = doc._id instanceof ObjectId ? doc._id.toHexString() : String(doc._id ?? '');
  return {
    id,
    name: typeof doc.name === 'string' && doc.name.length > 0 ? doc.name : 'Cuidador',
    email: typeof doc.email === 'string' ? doc.email : '',
    image: typeof doc.image === 'string' ? doc.image : null,
  };
}

async function listMembers(memberUserIds: string[]): Promise<MemberInfo[]> {
  const objectIds = memberUserIds
    .filter((id) => ObjectId.isValid(id))
    .map((id) => new ObjectId(id));
  if (objectIds.length === 0) return [];
  const docs = await usersCollection()
    .find({ _id: { $in: objectIds } })
    .project({ _id: 1, name: 1, email: 1, image: 1 })
    .toArray();
  return docs.map(serializeMember);
}

/** Mueve rutinas, materias, bitácoras y suscripciones del hogar individual al compartido. */
async function migrateSoloHousehold(
  from: Household,
  to: Household,
  userId: string,
): Promise<void> {
  await routines().updateMany(
    { householdId: from._id },
    { $set: { householdId: to._id } },
  );
  await pushSubscriptions().updateMany(
    { householdId: from._id },
    { $set: { householdId: to._id } },
  );

  const mergedSubjects: Subject[] = [...to.subjects];
  for (const subject of from.subjects) {
    if (!mergedSubjects.some((item) => item.id === subject.id)) {
      mergedSubjects.push(subject);
    }
  }

  await households().updateOne(
    { _id: to._id },
    {
      $set: { subjects: mergedSubjects },
      $addToSet: { memberUserIds: userId },
    },
  );

  const orphanLogs = await dailyLogs()
    .find({ householdId: from._id })
    .toArray();

  for (const log of orphanLogs) {
    const target: DailyLog | null = await dailyLogs().findOne({
      householdId: to._id,
      dateStr: log.dateStr,
    });

    if (!target) {
      await dailyLogs().insertOne({
        _id: new ObjectId(),
        householdId: to._id,
        dateStr: log.dateStr,
        completions: log.completions,
      });
      continue;
    }

    const existingIds = new Set(target.completions.map((c) => c.routineId));
    const missing = log.completions.filter((c) => !existingIds.has(c.routineId));
    if (missing.length > 0) {
      await dailyLogs().updateOne(
        { _id: target._id },
        { $push: { completions: { $each: missing } } },
      );
    }
  }

  await dailyLogs().deleteMany({ householdId: from._id });
  await households().deleteOne({ _id: from._id });
}

export function createHouseholdRouter(auth: AppAuth): Router {
  const router = Router();
  router.use(requireAuth(auth));

  // Hogar actual del usuario (lo crea si no existe).
  router.get('/me', async (req, res) => {
    try {
      const user = currentUser(req);
      const household = await getOrCreateHouseholdForUser(user);
      const members = await listMembers(household.memberUserIds);
      res.json({
        user,
        household: serializeHousehold(household),
        members,
      });
    } catch (error) {
      console.error('[household] GET /me', error);
      fail(res, 500, 'No se pudo cargar el hogar');
    }
  });

  // Renombrar el hogar o cambiar la zona horaria.
  router.patch('/', async (req, res) => {
    try {
      const user = currentUser(req);
      const household = await getOrCreateHouseholdForUser(user);
      const updates: Record<string, string> = {};

      const name = trimmed(req.body?.name);
      if (name) updates.name = name.slice(0, 60);

      const timezone = trimmed(req.body?.timezone);
      if (timezone) {
        if (!isValidTimeZone(timezone)) {
          fail(res, 400, 'Zona horaria inválida');
          return;
        }
        updates.timezone = timezone;
      }

      if (Object.keys(updates).length === 0) {
        fail(res, 400, 'Nada que actualizar');
        return;
      }

      await households().updateOne({ _id: household._id }, { $set: updates });
      const updated = await households().findOne({ _id: household._id });
      res.json({ household: updated ? serializeHousehold(updated) : null });
    } catch (error) {
      console.error('[household] PATCH /', error);
      fail(res, 500, 'No se pudo actualizar el hogar');
    }
  });

  // Vincular pareja/cuidador con código de invitación.
  router.post('/join', async (req, res) => {
    try {
      const user = currentUser(req);
      const inviteCode = trimmed(req.body?.inviteCode)?.toUpperCase();
      if (!inviteCode || inviteCode.length !== 6) {
        fail(res, 400, 'El código debe tener 6 caracteres');
        return;
      }

      const target = await households().findOne({ inviteCode });
      if (!target) {
        fail(res, 404, 'Código de invitación inválido');
        return;
      }

      if (target.memberUserIds.includes(user.id)) {
        fail(res, 409, 'Ya perteneces a este hogar');
        return;
      }

      const current = await getOrCreateHouseholdForUser(user);

      if (current._id.equals(target._id)) {
        fail(res, 409, 'Ya perteneces a este hogar');
        return;
      }

      if (current.memberUserIds.length > 1) {
        fail(
          res,
          409,
          'Ya perteneces a un hogar compartido. Pide a tu pareja unirse con tu código.',
        );
        return;
      }

      await migrateSoloHousehold(current, target, user.id);

      const joined = await households().findOne({ _id: target._id });
      const members = await listMembers(joined?.memberUserIds ?? target.memberUserIds);

      res.json({
        household: joined ? serializeHousehold(joined) : null,
        members,
        migrated: true,
      });
    } catch (error) {
      console.error('[household] POST /join', error);
      fail(res, 500, 'No se pudo unir al hogar');
    }
  });

  // Añadir un hijo o mascota.
  router.post('/subjects', async (req, res) => {
    try {
      const user = currentUser(req);
      const household = await getOrCreateHouseholdForUser(user);

      const name = trimmed(req.body?.name);
      const type = req.body?.type as SubjectType | undefined;
      if (!name) {
        fail(res, 400, 'El nombre es obligatorio');
        return;
      }
      if (type !== 'child' && type !== 'pet') {
        fail(res, 400, 'El tipo debe ser "child" o "pet"');
        return;
      }

      const meta = trimmed(req.body?.meta);
      const requestedColor = trimmed(req.body?.color);
      const color =
        requestedColor && /^#[0-9a-fA-F]{6}$/.test(requestedColor)
          ? requestedColor
          : SUBJECT_COLORS[household.subjects.length % SUBJECT_COLORS.length] ?? '#6366f1';

      const subject: Subject = {
        id: randomUUID(),
        name: name.slice(0, 40),
        type,
        color,
      };
      if (meta) subject.meta = meta.slice(0, 120);

      await households().updateOne(
        { _id: household._id },
        { $push: { subjects: subject } },
      );

      res.status(201).json({ subject });
    } catch (error) {
      console.error('[household] POST /subjects', error);
      fail(res, 500, 'No se pudo añadir el integrante');
    }
  });

  // Editar nombre, tipo, color o nota de un hijo/mascota.
  router.patch('/subjects/:subjectId', async (req, res) => {
    try {
      const user = currentUser(req);
      const household = await getOrCreateHouseholdForUser(user);
      const { subjectId } = req.params;

      const subject = household.subjects.find((item) => item.id === subjectId);
      if (!subject) {
        fail(res, 404, 'Integrante no encontrado');
        return;
      }

      const sets: Record<string, string> = {};
      const name = trimmed(req.body?.name);
      if (name) sets['subjects.$.name'] = name.slice(0, 40);
      const meta = trimmed(req.body?.meta);
      if (meta) sets['subjects.$.meta'] = meta.slice(0, 120);
      const color = trimmed(req.body?.color);
      if (color && /^#[0-9a-fA-F]{6}$/.test(color)) sets['subjects.$.color'] = color;
      const type = req.body?.type as SubjectType | undefined;
      if (type === 'child' || type === 'pet') sets['subjects.$.type'] = type;

      if (Object.keys(sets).length === 0) {
        fail(res, 400, 'Nada que actualizar');
        return;
      }

      await households().updateOne(
        { _id: household._id, 'subjects.id': subjectId },
        { $set: sets },
      );

      const updated = await households().findOne({ _id: household._id });
      const updatedSubject = updated?.subjects.find((item) => item.id === subjectId) ?? null;
      res.json({ subject: updatedSubject });
    } catch (error) {
      console.error('[household] PATCH /subjects/:subjectId', error);
      fail(res, 500, 'No se pudo actualizar el integrante');
    }
  });

  // Eliminar hijo/mascota y sus rutinas.
  router.delete('/subjects/:subjectId', async (req, res) => {
    try {
      const user = currentUser(req);
      const household = await getOrCreateHouseholdForUser(user);
      const { subjectId } = req.params;

      if (!household.subjects.some((item) => item.id === subjectId)) {
        fail(res, 404, 'Integrante no encontrado');
        return;
      }

      await households().updateOne(
        { _id: household._id },
        { $pull: { subjects: { id: subjectId } } },
      );
      await routines().deleteMany({ householdId: household._id, subjectId });

      res.json({ ok: true });
    } catch (error) {
      console.error('[household] DELETE /subjects/:subjectId', error);
      fail(res, 500, 'No se pudo eliminar el integrante');
    }
  });

  return router;
}
