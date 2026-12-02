import { ObjectId } from 'mongodb';
import { households } from '../db.js';
import { generateUniqueInviteCode } from './invite.js';
import type {
  Household,
  Routine,
  SerializedHousehold,
  SerializedRoutine,
  SessionUser,
} from '../schema.js';

/**
 * Devuelve el hogar del usuario. Si por algún motivo no existe
 * (p. ej. usuarios creados antes del hook), lo crea de forma perezosa.
 */
export async function getOrCreateHouseholdForUser(user: SessionUser): Promise<Household> {
  const existing = await households().findOne({ memberUserIds: user.id });
  if (existing) return existing;

  const inviteCode = await generateUniqueInviteCode();
  const firstName = (user.name || 'Mi familia').trim().split(/\s+/)[0];
  const household: Household = {
    _id: new ObjectId(),
    name: `Familia ${firstName}`,
    inviteCode,
    memberUserIds: [user.id],
    timezone: 'America/Mexico_City',
    subjects: [],
    createdAt: new Date().toISOString(),
  };
  await households().insertOne(household);
  return household;
}

export function serializeHousehold(household: Household): SerializedHousehold {
  return {
    id: household._id.toHexString(),
    name: household.name,
    inviteCode: household.inviteCode,
    memberUserIds: household.memberUserIds,
    timezone: household.timezone,
    subjects: household.subjects,
  };
}

export function serializeRoutine(routine: Routine): SerializedRoutine {
  return {
    id: routine._id.toHexString(),
    householdId: routine.householdId.toHexString(),
    subjectId: routine.subjectId,
    title: routine.title,
    category: routine.category,
    timeBlock: routine.timeBlock,
    scheduledTime: routine.scheduledTime,
    intervalDays: routine.intervalDays,
    isActive: routine.isActive,
    startDate: routine.startDate,
  };
}
