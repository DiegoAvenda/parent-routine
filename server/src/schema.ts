import type { ObjectId } from 'mongodb';

export type SubjectType = 'child' | 'pet';
export type RoutineCategory = 'hygiene' | 'food' | 'walk' | 'sleep' | 'health';
export type TimeBlock = 'morning' | 'afternoon' | 'night';

export interface Subject {
  id: string;
  name: string;
  type: SubjectType;
  meta?: string;
  color: string;
}

export interface Household {
  _id: ObjectId;
  name: string;
  inviteCode: string;
  memberUserIds: string[];
  timezone: string;
  subjects: Subject[];
  createdAt: string;
}

export interface Routine {
  _id: ObjectId;
  householdId: ObjectId;
  subjectId: string | null;
  title: string;
  category: RoutineCategory;
  timeBlock: TimeBlock;
  scheduledTime: string;
  intervalDays: number;
  isActive: boolean;
  startDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface Completion {
  routineId: string;
  completedByUserId: string;
  completedByName: string;
  completedAt: string;
}

export interface DailyLog {
  _id: ObjectId;
  householdId: ObjectId;
  dateStr: string;
  completions: Completion[];
}

export interface PushSubscriptionDoc {
  _id: ObjectId;
  userId: string;
  householdId: ObjectId;
  deviceLabel: string;
  subscription: {
    endpoint: string;
    keys: {
      p256dh: string;
      auth: string;
    };
  };
  createdAt: string;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  image?: string | null;
}

export interface RoutineTemplate {
  title: string;
  category: RoutineCategory;
  timeBlock: TimeBlock;
  scheduledTime: string;
  intervalDays: number;
}

export interface SerializedHousehold {
  id: string;
  name: string;
  inviteCode: string;
  memberUserIds: string[];
  timezone: string;
  subjects: Subject[];
}

export interface SerializedRoutine {
  id: string;
  householdId: string;
  subjectId: string | null;
  title: string;
  category: RoutineCategory;
  timeBlock: TimeBlock;
  scheduledTime: string;
  intervalDays: number;
  isActive: boolean;
  startDate: string;
}

export interface MemberInfo {
  id: string;
  name: string;
  email: string;
  image: string | null;
}

export interface SyncEvent {
  type: 'routine-toggled';
  routineId: string;
  dateStr: string;
  householdId: string;
  completedByUserId: string;
  completedByName: string;
  completedAt: string;
}
