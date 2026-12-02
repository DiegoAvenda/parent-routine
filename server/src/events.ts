import type { Response } from 'express';

interface SseClient {
  id: string;
  householdId: string;
  res: Response;
}

const clients = new Set<SseClient>();

export function addSseClient(client: SseClient): void {
  clients.add(client);
  client.res.write(
    `event: connected\ndata: ${JSON.stringify({ householdId: client.householdId })}\n\n`,
  );
}

export function removeSseClient(client: SseClient): void {
  clients.delete(client);
}

/** Emite un evento a todos los dispositivos conectados del hogar. */
export function emitToHousehold(householdId: string, event: string, payload: unknown): number {
  const data = JSON.stringify(payload);
  let delivered = 0;

  for (const client of clients) {
    if (client.householdId !== householdId) continue;
    try {
      client.res.write(`event: ${event}\ndata: ${data}\n\n`);
      delivered += 1;
    } catch {
      clients.delete(client);
    }
  }
  return delivered;
}

export function sseClientCount(): number {
  return clients.size;
}
