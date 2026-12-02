import type { AuthUser } from '../types/identity';

const TOKEN_KEY = 'carmencita.auth.access-token';
const USER_KEY = 'carmencita.auth.user';
export const AUTH_SESSION_CHANGED = 'carmencita:auth-session-changed';

let sessionVersion = 0;

export function getSessionVersion(): number {
  return sessionVersion;
}

export function readAccessToken(): string | null {
  return sessionStorage.getItem(TOKEN_KEY);
}

export function readAuthUser(): AuthUser | null {
  const storedUser = sessionStorage.getItem(USER_KEY);
  if (!storedUser) return null;

  try {
    return JSON.parse(storedUser) as AuthUser;
  } catch {
    sessionStorage.removeItem(USER_KEY);
    return null;
  }
}

export function saveAuthSession(accessToken: string, user: AuthUser): void {
  sessionVersion += 1;
  sessionStorage.setItem(TOKEN_KEY, accessToken);
  sessionStorage.setItem(USER_KEY, JSON.stringify(user));
  window.dispatchEvent(new Event(AUTH_SESSION_CHANGED));
}

export function saveAccessToken(accessToken: string): void {
  sessionStorage.setItem(TOKEN_KEY, accessToken);
  window.dispatchEvent(new Event(AUTH_SESSION_CHANGED));
}

export function clearAuthSession(): void {
  sessionVersion += 1;
  sessionStorage.removeItem(TOKEN_KEY);
  sessionStorage.removeItem(USER_KEY);
  window.dispatchEvent(new Event(AUTH_SESSION_CHANGED));
}
