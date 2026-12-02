import { sendNotification, setVapidDetails } from 'web-push';
import type { PushSubscriptionDoc } from '../schema.js';

let configured = false;

export interface PushPayload {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  tag?: string;
  renotify?: boolean;
  requireInteraction?: boolean;
  vibrate?: number[];
  timestamp?: number;
  actions?: Array<{ action: string; title: string }>;
  data?: Record<string, unknown>;
}

export function configureWebPush(): boolean {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;

  if (!publicKey || !privateKey) {
    console.warn(
      '[push] VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY ausentes: las notificaciones push están desactivadas. Genera las llaves con "npm run vapid" en /server.',
    );
    configured = false;
    return false;
  }

  setVapidDetails(
    process.env.VAPID_SUBJECT || 'mailto:hola@parent-routine.app',
    publicKey,
    privateKey,
  );
  configured = true;
  return true;
}

export function isPushConfigured(): boolean {
  return configured;
}

export function getVapidPublicKey(): string | null {
  return process.env.VAPID_PUBLIC_KEY ?? null;
}

export interface SendResult {
  ok: boolean;
  gone: boolean;
  error?: unknown;
}

/** Envía una notificación a una suscripción; marca "gone" si expiró (404/410). */
export async function sendPushToSubscription(
  subscription: PushSubscriptionDoc['subscription'],
  payload: PushPayload,
): Promise<SendResult> {
  if (!configured) {
    return { ok: false, gone: false, error: 'push-not-configured' };
  }

  try {
    await sendNotification(subscription, JSON.stringify(payload), {
      TTL: 60 * 60,
      urgency: 'high',
    });
    return { ok: true, gone: false };
  } catch (error) {
    const statusCode = (error as { statusCode?: number }).statusCode;
    const gone = statusCode === 404 || statusCode === 410;
    return { ok: false, gone, error };
  }
}
