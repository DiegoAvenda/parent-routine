import { api } from './api';

export type PushFailureReason = 'unsupported' | 'denied' | 'sw' | 'not-configured' | 'error';

export interface PushResult {
  ok: boolean;
  reason?: PushFailureReason;
}

export function isPushSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'serviceWorker' in navigator &&
    'PushManager' in window &&
    'Notification' in window
  );
}

export function notificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
  return Notification.permission;
}

export async function registerServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!('serviceWorker' in navigator)) return null;
  try {
    const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
    // El SW usa esta URL para el botón "✓ Ya lo hice" de la notificación.
    const ready = await navigator.serviceWorker.ready;
    ready.active?.postMessage({ type: 'config', apiUrl: api.baseUrl });
    return registration;
  } catch (error) {
    console.warn('[push] No se pudo registrar el service worker:', error);
    return null;
  }
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const output = new Uint8Array(buffer);
  for (let index = 0; index < rawData.length; index += 1) {
    output[index] = rawData.charCodeAt(index);
  }
  return output;
}

function deviceLabel(): string {
  const ua = navigator.userAgent;
  let device = 'Dispositivo';
  if (/iPhone/i.test(ua)) device = 'iPhone';
  else if (/iPad/i.test(ua)) device = 'iPad';
  else if (/Android/i.test(ua)) device = 'Android';
  else if (/Windows/i.test(ua)) device = 'Windows';
  else if (/Macintosh/i.test(ua)) device = 'Mac';
  else if (/Linux/i.test(ua)) device = 'Linux';

  let browser = 'Navegador';
  if (/Edg\//i.test(ua)) browser = 'Edge';
  else if (/Chrome\//i.test(ua)) browser = 'Chrome';
  else if (/Safari\//i.test(ua)) browser = 'Safari';
  else if (/Firefox\//i.test(ua)) browser = 'Firefox';

  return `${device} · ${browser}`;
}

export async function getExistingSubscription(): Promise<PushSubscription | null> {
  if (!('serviceWorker' in navigator)) return null;
  const registration = await navigator.serviceWorker.getRegistration();
  if (!registration) return null;
  return registration.pushManager.getSubscription();
}

export async function subscribeToPush(): Promise<PushResult> {
  if (!isPushSupported()) return { ok: false, reason: 'unsupported' };

  const permission = await Notification.requestPermission();
  if (permission !== 'granted') return { ok: false, reason: 'denied' };

  const registration = await registerServiceWorker();
  if (!registration) return { ok: false, reason: 'sw' };

  try {
    const { publicKey, configured } = await api.getPushPublicKey();
    if (!configured || !publicKey) return { ok: false, reason: 'not-configured' };

    const existing = await registration.pushManager.getSubscription();
    const subscription =
      existing ??
      (await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      }));

    const json = subscription.toJSON();
    if (!json.endpoint || !json.keys?.p256dh || !json.keys?.auth) {
      return { ok: false, reason: 'error' };
    }

    await api.subscribePush(
      {
        endpoint: json.endpoint,
        keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
      },
      deviceLabel(),
    );

    return { ok: true };
  } catch (error) {
    console.warn('[push] Error al suscribir:', error);
    return { ok: false, reason: 'error' };
  }
}

export async function unsubscribeFromPush(): Promise<PushResult> {
  try {
    const subscription = await getExistingSubscription();
    if (!subscription) return { ok: true };
    await api.unsubscribePush(subscription.endpoint);
    await subscription.unsubscribe();
    return { ok: true };
  } catch (error) {
    console.warn('[push] Error al desuscribir:', error);
    return { ok: false, reason: 'error' };
  }
}
