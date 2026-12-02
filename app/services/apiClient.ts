import { clearAuthSession, getSessionVersion, readAccessToken, saveAccessToken } from '../auth/session';
import type { AccessTokenResponse } from '../types/identity';

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || '/api/v1').replace(/\/$/, '');

export class ApiError extends Error {
  readonly status: number;
  readonly code?: string;
  readonly retryAfter: number | null;

  constructor(message: string, status: number, code?: string, retryAfter: number | null = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

function getErrorMessage(payload: unknown, fallback: string): { message: string; code?: string } {
  if (!payload || typeof payload !== 'object') return { message: fallback };

  const body = payload as {
    error?: { message?: string; code?: string };
    detail?: string | Array<{ msg?: string }>;
    message?: string;
  };
  const detail = Array.isArray(body.detail)
    ? body.detail.map((item) => item.msg).filter(Boolean).join(' ')
    : body.detail;

  return {
    message: body.error?.message || detail || body.message || fallback,
    code: body.error?.code,
  };
}

async function send(path: string, init: RequestInit): Promise<Response> {
  const token = readAccessToken();
  const headers = new Headers(init.headers);
  headers.set('Accept', 'application/json');
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);

  return fetch(`${apiBaseUrl}${path}`, {
    ...init,
    headers,
    credentials: 'include',
  });
}

async function parseResponse<T>(response: Response, asBlob = false): Promise<T> {
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    const error = getErrorMessage(payload, `La solicitud no pudo completarse (${response.status}).`);
    const retryAfter = Number(response.headers.get('Retry-After'));
    throw new ApiError(error.message, response.status, error.code, Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter : null);
  }

  if (response.status === 204) return undefined as T;
  return (asBlob ? response.blob() : response.json()) as Promise<T>;
}

let pendingRefresh: { version: number; promise: Promise<string> } | null = null;

export function refreshAccessToken(): Promise<string> {
  const version = getSessionVersion();
  if (pendingRefresh?.version === version) return pendingRefresh.promise;

  const promise: Promise<string> = (async () => {
    try {
      const response = await send('/auth/refresh', { method: 'POST' });
      const session = await parseResponse<AccessTokenResponse>(response);
      if (getSessionVersion() !== version) {
        throw new ApiError('La sesión cambió durante la renovación.', 401);
      }
      saveAccessToken(session.accessToken);
      return session.accessToken;
    } catch (error) {
      // A temporary outage must not destroy a still-recoverable session.
      if (error instanceof ApiError && error.status === 401 && getSessionVersion() === version) {
        clearAuthSession();
      }
      throw error;
    }
  })().finally(() => {
    if (pendingRefresh?.promise === promise) pendingRefresh = null;
  });

  pendingRefresh = { version, promise };
  return promise;
}

export async function settlePendingRefresh(): Promise<void> {
  // Logout must revoke the latest cookie, including one rotated by an in-flight refresh.
  await pendingRefresh?.promise.catch(() => undefined);
}

export async function request<T>(path: string, init: RequestInit = {}, asBlob = false): Promise<T> {
  const originalToken = readAccessToken();
  const version = getSessionVersion();
  let response = await send(path, init);

  const isSessionOperation = ['/auth/login', '/auth/refresh', '/auth/logout'].includes(path.split('?')[0]);
  if (response.status === 401 && originalToken && !isSessionOperation) {
    // Never replay a request under a different login or revive a logged-out session.
    if (getSessionVersion() !== version) return parseResponse<T>(response, asBlob);
    if (readAccessToken() === originalToken) await refreshAccessToken();
    if (getSessionVersion() !== version) {
      throw new ApiError('La sesión cambió durante la solicitud.', 401);
    }
    response = await send(path, init);
    if (response.status === 401 && getSessionVersion() === version) clearAuthSession();
  }

  return parseResponse<T>(response, asBlob);
}

export const requestBlob = (path: string) => request<Blob>(path, {}, true);

export async function requestPublic<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.delete('Authorization');
  headers.set('Accept', 'application/json');
  if (init.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  return parseResponse<T>(await fetch(`${apiBaseUrl}${path}`, { ...init, headers, credentials: 'omit' }));
}

export function getApiErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError && error.retryAfter) return `${error.message} Reintenta en ${error.retryAfter} segundos.`;
  return error instanceof Error ? error.message : fallback;
}
