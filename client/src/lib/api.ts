import type {
  HistoryResponse,
  Household,
  HouseholdResponse,
  Member,
  Routine,
  RoutineInput,
  RoutineTemplate,
  Subject,
  SubjectType,
  TodayResponse,
} from './types';

const rawBase = (import.meta.env.VITE_API_URL as string | undefined) ?? 'http://localhost:4000';
export const API_URL = rawBase.replace(/\/+$/, '');

export class ApiError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(`${API_URL}${path}`, {
    credentials: 'include',
    ...init,
    headers,
  });

  const text = await response.text();
  let payload: unknown = null;
  if (text.length > 0) {
    try {
      payload = JSON.parse(text);
    } catch {
      payload = null;
    }
  }

  if (!response.ok) {
    const message =
      payload && typeof payload === 'object' && 'error' in payload
        ? String((payload as { error: unknown }).error)
        : `Error ${response.status}`;
    throw new ApiError(response.status, message);
  }

  return payload as T;
}

export const api = {
  baseUrl: API_URL,

  getHousehold: () => request<HouseholdResponse>('/api/household/me'),

  updateHousehold: (body: { name?: string; timezone?: string }) =>
    request<{ household: Household | null }>('/api/household', {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  joinHousehold: (inviteCode: string) =>
    request<{ household: Household | null; members: Member[]; migrated: boolean }>(
      '/api/household/join',
      { method: 'POST', body: JSON.stringify({ inviteCode }) },
    ),

  addSubject: (body: { name: string; type: SubjectType; meta?: string; color?: string }) =>
    request<{ subject: Subject }>('/api/household/subjects', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  updateSubject: (
    subjectId: string,
    body: { name?: string; type?: SubjectType; meta?: string; color?: string },
  ) =>
    request<{ subject: Subject | null }>(`/api/household/subjects/${subjectId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  deleteSubject: (subjectId: string) =>
    request<{ ok: true }>(`/api/household/subjects/${subjectId}`, { method: 'DELETE' }),

  getRoutines: () => request<{ routines: Routine[] }>('/api/routines'),

  getTemplates: (type: SubjectType) =>
    request<{ templates: RoutineTemplate[] }>(`/api/routines/templates?type=${type}`),

  createRoutine: (body: RoutineInput) =>
    request<{ routine: Routine }>('/api/routines', {
      method: 'POST',
      body: JSON.stringify(body),
    }),

  bulkCreateRoutines: (subjectId: string, templates: RoutineTemplate[]) =>
    request<{ routines: Routine[] }>('/api/routines/bulk', {
      method: 'POST',
      body: JSON.stringify({ subjectId, templates }),
    }),

  updateRoutine: (routineId: string, body: Partial<RoutineInput>) =>
    request<{ routine: Routine | null }>(`/api/routines/${routineId}`, {
      method: 'PATCH',
      body: JSON.stringify(body),
    }),

  deleteRoutine: (routineId: string) =>
    request<{ ok: true }>(`/api/routines/${routineId}`, { method: 'DELETE' }),

  getToday: (dateStr?: string) =>
    request<TodayResponse>(
      `/api/today${dateStr ? `?dateStr=${encodeURIComponent(dateStr)}` : ''}`,
    ),

  toggleRoutine: (routineId: string, dateStr: string) =>
    request<{ completed: boolean; dateStr: string }>('/api/today/toggle', {
      method: 'POST',
      body: JSON.stringify({ routineId, dateStr }),
    }),

  getHistory: (days = 30) =>
    request<HistoryResponse>(`/api/history?days=${days}`),

  getPushPublicKey: () =>
    request<{ publicKey: string | null; configured: boolean }>('/api/push/public-key'),

  subscribePush: (
    subscription: { endpoint: string; keys: { p256dh: string; auth: string } },
    deviceLabel: string,
  ) =>
    request<{ ok: true }>('/api/push/subscribe', {
      method: 'POST',
      body: JSON.stringify({ subscription, deviceLabel }),
    }),

  unsubscribePush: (endpoint: string) =>
    request<{ ok: true }>('/api/push/subscribe', {
      method: 'DELETE',
      body: JSON.stringify({ endpoint }),
    }),

  testPush: () =>
    request<{ sent: number; removed: number; total: number }>('/api/push/test', {
      method: 'POST',
      body: JSON.stringify({}),
    }),
};
