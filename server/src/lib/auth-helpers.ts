import type { NextFunction, Request, Response } from 'express';
import { fromNodeHeaders } from 'better-auth/node';
import type { AppAuth } from '../auth.js';
import type { SessionUser } from '../schema.js';

export function toSessionUser(user: {
  id: string;
  name?: string | null;
  email?: string | null;
  image?: string | null;
}): SessionUser {
  return {
    id: String(user.id),
    name: user.name || 'Cuidador',
    email: user.email || '',
    image: user.image ?? null,
  };
}

export async function readSessionUser(
  auth: AppAuth,
  req: Request,
): Promise<SessionUser | null> {
  const session = await auth.api.getSession({
    headers: fromNodeHeaders(req.headers),
  });
  if (!session?.user) return null;
  return toSessionUser(session.user);
}

/** Middleware que exige sesión válida y deja el usuario en req.user. */
export function requireAuth(auth: AppAuth) {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const user = await readSessionUser(auth, req);
      if (!user) {
        res.status(401).json({ error: 'No autenticado' });
        return;
      }
      req.user = user;
      next();
    } catch (error) {
      console.error('[auth] Error leyendo la sesión:', error);
      res.status(500).json({ error: 'Error verificando la sesión' });
    }
  };
}

export function currentUser(req: Request): SessionUser {
  if (!req.user) {
    throw new Error('currentUser() requiere el middleware requireAuth');
  }
  return req.user;
}
