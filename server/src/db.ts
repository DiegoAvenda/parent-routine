import { MongoClient, Db, Collection } from 'mongodb';
import type {
  DailyLog,
  Household,
  PushSubscriptionDoc,
  Routine,
} from './schema.js';

let client: MongoClient | null = null;
let database: Db | null = null;

function databaseNameFromUri(uri: string): string {
  try {
    const parsed = new URL(uri);
    const name = parsed.pathname.replace(/^\//, '').split('?')[0];
    return name && name.length > 0 ? name : 'parent-routine';
  } catch {
    return 'parent-routine';
  }
}

export async function connectToMongoDB(): Promise<Db> {
  if (database) return database;

  const uri = process.env.MONGODB_URI;
  if (!uri) {
    throw new Error('MONGODB_URI no está definido. Copia server/.env.example a server/.env');
  }

  client = new MongoClient(uri);
  await client.connect();
  database = client.db(databaseNameFromUri(uri));

  await initCollections(database);
  return database;
}

export function getDb(): Db {
  if (!database) {
    throw new Error('La base de datos aún no está conectada. Llama a connectToMongoDB() primero.');
  }
  return database;
}

export function getMongoClient(): MongoClient {
  if (!client) {
    throw new Error('El cliente de MongoDB no está inicializado.');
  }
  return client;
}

export function households(): Collection<Household> {
  return getDb().collection<Household>('households');
}

export function routines(): Collection<Routine> {
  return getDb().collection<Routine>('routines');
}

export function dailyLogs(): Collection<DailyLog> {
  return getDb().collection<DailyLog>('daily_logs');
}

export function pushSubscriptions(): Collection<PushSubscriptionDoc> {
  return getDb().collection<PushSubscriptionDoc>('push_subscriptions');
}

export function usersCollection(): Collection<Record<string, unknown>> {
  return getDb().collection('user');
}

async function initCollections(db: Db): Promise<void> {
  await db.collection('households').createIndex({ inviteCode: 1 }, { unique: true });
  await db.collection('households').createIndex({ memberUserIds: 1 });
  await db
    .collection('push_subscriptions')
    .createIndex({ 'subscription.endpoint': 1 }, { unique: true });
  await db.collection('push_subscriptions').createIndex({ householdId: 1 });
  await db
    .collection('routines')
    .createIndex({ householdId: 1, subjectId: 1, isActive: 1 });
  await db
    .collection('daily_logs')
    .createIndex({ householdId: 1, dateStr: 1 }, { unique: true });
}
