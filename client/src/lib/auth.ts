import { createAuthClient } from 'better-auth/react';
import { API_URL } from './api';

export const authClient = createAuthClient({
  baseURL: API_URL,
  fetchOptions: {
    credentials: 'include',
  },
});

export function signInWithGoogle(): void {
  void authClient.signIn.social({
    provider: 'google',
    callbackURL: `${window.location.origin}/`,
  });
}

export async function signOut(): Promise<void> {
  await authClient.signOut();
  window.location.reload();
}
