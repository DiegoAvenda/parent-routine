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
  id: string;
  name: string;
  inviteCode: string;
  memberUserIds: string[];
  timezone: string;
  subjects: Subject[];
}

export interface Routine {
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

export interface Completion {
  routineId: string;
  completedByUserId: string;
  completedByName: string;
  completedAt: string;
}

export interface TodayItem {
  routine: Routine;
  subject: Subject | null;
  completion: Completion | null;
}

export interface TodayResponse {
  dateStr: string;
  today: string;
  timezone: string;
  householdId: string;
  subjects: Subject[];
  routines: TodayItem[];
  total: number;
  completed: number;
}

export interface Member {
  id: string;
  name: string;
  email: string;
  image: string | null;
}

export interface HouseholdResponse {
  user: { id: string; name: string; email: string; image: string | null };
  household: Household;
  members: Member[];
}

export interface HistoryDay {
  dateStr: string;
  total: number;
  completed: number;
  rate: number;
}

export interface HistorySummary {
  total: number;
  completed: number;
  rate: number;
}

export interface HistoryResponse {
  days: HistoryDay[];
  last7: HistorySummary;
  last30: HistorySummary;
}

export interface RoutineTemplate {
  title: string;
  category: RoutineCategory;
  timeBlock: TimeBlock;
  scheduledTime: string;
  intervalDays: number;
}

export interface RoutineInput {
  subjectId: string | null;
  title: string;
  category: RoutineCategory;
  timeBlock: TimeBlock;
  scheduledTime: string;
  intervalDays: number;
  isActive?: boolean;
}

export const CATEGORY_LABELS: Record<RoutineCategory, string> = {
  hygiene: 'Higiene',
  food: 'Alimentación',
  walk: 'Paseo',
  sleep: 'Sueño',
  health: 'Salud',
};

export const CATEGORY_EMOJI: Record<RoutineCategory, string> = {
  hygiene: '🪥',
  food: '🍽️',
  walk: '🐾',
  sleep: '🌙',
  health: '💊',
};

export const TIME_BLOCK_LABELS: Record<TimeBlock, string> = {
  morning: 'Mañana',
  afternoon: 'Tarde',
  night: 'Noche',
};

export const TIME_BLOCK_EMOJI: Record<TimeBlock, string> = {
  morning: '🌅',
  afternoon: '☀️',
  night: '🌙',
};

export const SUBJECT_COLORS = [
  '#6366f1',
  '#ec4899',
  '#f59e0b',
  '#10b981',
  '#06b6d4',
  '#8b5cf6',
  '#ef4444',
  '#84cc16',
];

export const TIMEZONES = [
  'America/Mexico_City',
  'America/Tijuana',
  'America/Monterrey',
  'America/Cancun',
  'America/Guatemala',
  'America/Bogota',
  'America/Lima',
  'America/Santiago',
  'America/Argentina/Buenos_Aires',
  'America/Sao_Paulo',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/Madrid',
  'Europe/London',
  'Europe/Paris',
  'UTC',
];
