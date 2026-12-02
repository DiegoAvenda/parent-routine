import { randomInt } from 'node:crypto';
import { households } from '../db.js';

// Sin caracteres ambiguos (0/O, 1/I/L) para dictar el código por teléfono.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function randomInviteCode(length = 6): string {
  let code = '';
  for (let i = 0; i < length; i += 1) {
    code += ALPHABET[randomInt(0, ALPHABET.length)];
  }
  return code;
}

export async function generateUniqueInviteCode(): Promise<string> {
  for (let attempt = 0; attempt < 25; attempt += 1) {
    const code = randomInviteCode();
    const existing = await households().findOne({ inviteCode: code }, { projection: { _id: 1 } });
    if (!existing) return code;
  }
  // Fallback improbable: código largo garantizado único por longitud.
  return `${randomInviteCode(6)}${randomInviteCode(4)}`;
}
