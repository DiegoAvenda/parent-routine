import { betterAuth } from 'better-auth';
import { mongodbAdapter } from 'better-auth/adapters/mongodb';
import { ObjectId } from 'mongodb';
import { getDb, getMongoClient, households } from './db.js';
import { generateUniqueInviteCode } from './lib/invite.js';

/**
 * Better Auth con adaptador oficial de MongoDB y Google OAuth.
 * Debe llamarse después de connectToMongoDB().
 */
export function createAuth() {
  const db = getDb();
  const client = getMongoClient();

  const googleClientId = process.env.GOOGLE_CLIENT_ID ?? '';
  const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET ?? '';

  if (!googleClientId || !googleClientSecret) {
    console.warn(
      '[auth] GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET no configurados: el login con Google fallará.',
    );
  }

  return betterAuth({
    baseURL: process.env.BETTER_AUTH_URL || 'http://localhost:4000',
    secret:
      process.env.BETTER_AUTH_SECRET ||
      'dev-only-insecure-secret-cambia-esto-en-produccion-32',
    trustedOrigins: [process.env.CLIENT_URL || 'http://localhost:5173'],
    database: mongodbAdapter(db, { client, transaction: false }),
    socialProviders: {
      google: {
        clientId: googleClientId,
        clientSecret: googleClientSecret,
        prompt: 'select_account',
      },
    },
    advanced: {
      defaultCookieAttributes: {
        // En producción (dominios distintos) la cookie debe ser SameSite=None + Secure.
        sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
        secure: process.env.NODE_ENV === 'production',
        httpOnly: true,
        path: '/',
      },
    },
    databaseHooks: {
      user: {
        create: {
          // Al registrarse un usuario nuevo se crea su hogar con código de invitación.
          after: async (user) => {
            const userId = String(user.id);
            const alreadyMember = await households().findOne(
              { memberUserIds: userId },
              { projection: { _id: 1 } },
            );
            if (alreadyMember) return;

            const inviteCode = await generateUniqueInviteCode();
            const firstName = (user.name || 'Mi familia').trim().split(/\s+/)[0];

            await households().insertOne({
              _id: new ObjectId(),
              name: `Familia ${firstName}`,
              inviteCode,
              memberUserIds: [userId],
              timezone: 'America/Mexico_City',
              subjects: [],
              createdAt: new Date().toISOString(),
            });
          },
        },
      },
    },
  });
}

export type AppAuth = ReturnType<typeof createAuth>;
