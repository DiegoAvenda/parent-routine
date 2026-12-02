import { Router } from 'express';
import type { AppAuth } from '../auth.js';
import { requireAuth, currentUser } from '../lib/auth-helpers.js';
import { getOrCreateHouseholdForUser } from '../lib/household.js';
import { fail, trimmed } from '../lib/http.js';
import {
  getVapidPublicKey,
  isPushConfigured,
  sendPushToSubscription,
} from '../lib/push.js';
import { pushSubscriptions } from '../db.js';

function parseSubscription(
  value: unknown,
): { endpoint: string; keys: { p256dh: string; auth: string } } | null {
  if (!value || typeof value !== 'object') return null;
  const data = value as Record<string, unknown>;
  const endpoint = trimmed(data.endpoint);
  const keys = data.keys as Record<string, unknown> | undefined;
  const p256dh = keys ? trimmed(keys.p256dh) : null;
  const auth = keys ? trimmed(keys.auth) : null;
  if (!endpoint || !p256dh || !auth) return null;
  if (!endpoint.startsWith('https://')) return null;
  return { endpoint, keys: { p256dh, auth } };
}

export function createPushRouter(auth: AppAuth): Router {
  const router = Router();
  router.use(requireAuth(auth));

  // Clave pública VAPID para suscribir el dispositivo.
  router.get('/public-key', (req, res) => {
    res.json({
      publicKey: getVapidPublicKey(),
      configured: isPushConfigured(),
    });
  });

  // Registrar (o actualizar) el dispositivo actual.
  router.post('/subscribe', async (req, res) => {
    try {
      const user = currentUser(req);
      const household = await getOrCreateHouseholdForUser(user);

      const subscription = parseSubscription(req.body?.subscription);
      if (!subscription) {
        fail(res, 400, 'Suscripción push inválida');
        return;
      }

      const deviceLabel =
        trimmed(req.body?.deviceLabel)?.slice(0, 60) ?? 'Dispositivo sin nombre';

      await pushSubscriptions().updateOne(
        { 'subscription.endpoint': subscription.endpoint },
        {
          $set: {
            userId: user.id,
            householdId: household._id,
            deviceLabel,
            subscription,
            createdAt: new Date().toISOString(),
          },
        },
        { upsert: true },
      );

      res.status(201).json({ ok: true });
    } catch (error) {
      console.error('[push] POST /subscribe', error);
      fail(res, 500, 'No se pudo registrar el dispositivo');
    }
  });

  // Quitar el dispositivo actual.
  router.delete('/subscribe', async (req, res) => {
    try {
      const user = currentUser(req);
      const endpoint =
        trimmed(req.body?.endpoint) ?? trimmed(req.query.endpoint);
      if (!endpoint) {
        fail(res, 400, 'Falta el endpoint');
        return;
      }

      await pushSubscriptions().deleteOne({
        'subscription.endpoint': endpoint,
        userId: user.id,
      });

      res.json({ ok: true });
    } catch (error) {
      console.error('[push] DELETE /subscribe', error);
      fail(res, 500, 'No se pudo eliminar el dispositivo');
    }
  });

  // Enviar notificación de prueba a los dispositivos del hogar.
  router.post('/test', async (req, res) => {
    try {
      const user = currentUser(req);
      const household = await getOrCreateHouseholdForUser(user);

      if (!isPushConfigured()) {
        fail(res, 503, 'Las notificaciones push no están configuradas en el servidor');
        return;
      }

      const subscriptions = await pushSubscriptions()
        .find({ householdId: household._id })
        .toArray();

      if (subscriptions.length === 0) {
        fail(res, 404, 'No hay dispositivos suscritos en este hogar');
        return;
      }

      const results = await Promise.allSettled(
        subscriptions.map((sub) =>
          sendPushToSubscription(sub.subscription, {
            title: '🔔 Prueba de Parent Routine',
            body: '¡Las notificaciones están funcionando en este dispositivo!',
            icon: '/icons/icon-192.png',
            badge: '/icons/badge-72.png',
            tag: 'test-notification',
            data: { url: '/', apiUrl: process.env.PUBLIC_URL || '' },
            actions: [{ action: 'open', title: 'Abrir app' }],
          }),
        ),
      );

      let sent = 0;
      let removed = 0;
      results.forEach((result, index) => {
        const sub = subscriptions[index];
        if (!sub) return;
        if (result.status === 'fulfilled' && result.value.ok) {
          sent += 1;
        } else if (result.status === 'fulfilled' && result.value.gone) {
          removed += 1;
          void pushSubscriptions().deleteOne({ _id: sub._id });
        }
      });

      res.json({ sent, removed, total: subscriptions.length });
    } catch (error) {
      console.error('[push] POST /test', error);
      fail(res, 500, 'No se pudo enviar la notificación de prueba');
    }
  });

  return router;
}
