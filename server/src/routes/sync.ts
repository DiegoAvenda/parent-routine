import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import type { AppAuth } from '../auth.js';
import { requireAuth, currentUser } from '../lib/auth-helpers.js';
import { getOrCreateHouseholdForUser } from '../lib/household.js';
import { addSseClient, removeSseClient } from '../events.js';

export function createSyncRouter(auth: AppAuth): Router {
  const router = Router();
  router.use(requireAuth(auth));

  // Canal SSE: el cliente recibe un evento cada vez que alguien del hogar
  // marca o desmarca una rutina.
  router.get('/stream', async (req, res) => {
    try {
      const user = currentUser(req);
      const household = await getOrCreateHouseholdForUser(user);
      const householdId = household._id.toHexString();

      res.status(200);
      res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache, no-transform');
      res.setHeader('Connection', 'keep-alive');
      res.setHeader('X-Accel-Buffering', 'no');
      res.flushHeaders?.();

      res.write('retry: 3000\n\n');

      const client = { id: randomUUID(), householdId, res };
      addSseClient(client);

      const heartbeat = setInterval(() => {
        try {
          res.write(': ping\n\n');
        } catch {
          clearInterval(heartbeat);
        }
      }, 25_000);

      req.on('close', () => {
        clearInterval(heartbeat);
        removeSseClient(client);
        res.end();
      });
    } catch (error) {
      console.error('[sync] GET /stream', error);
      res.status(500).end();
    }
  });

  return router;
}
