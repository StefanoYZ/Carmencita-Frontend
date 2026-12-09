import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { clearAuthSession, readAccessToken, saveAuthSession } from '../../app/auth/session';
import { ApiError, getApiErrorMessage, request, requestBlob, requestPublic } from '../../app/services/apiClient';
import { logout } from '../../app/services/authService';
import type { AuthUser } from '../../app/types/identity';

const user: AuthUser = {
  userId: 1, username: 'operator', fullName: 'Test Operator',
  agencyId: null, roles: ['ADMIN'], permissions: ['USERS_READ'],
};

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function unauthorized(): Response {
  return json(401, { error: { code: 'AUTH_INVALID_TOKEN', message: 'La sesión no es válida.' } });
}

function refreshed(): Response {
  return json(200, { accessToken: 'renewed-token', tokenType: 'Bearer', expiresIn: 600 });
}

function deferredResponse() {
  let resolve!: (response: Response) => void;
  const promise = new Promise<Response>((complete) => { resolve = complete; });
  return { promise, resolve };
}

beforeEach(() => {
  clearAuthSession();
  vi.stubGlobal('fetch', vi.fn());
});

afterEach(() => {
  clearAuthSession();
  vi.unstubAllGlobals();
});

describe('authenticated API requests', () => {
  it('keeps image MIME and upload-only capability but strips identity on public uploads', async () => {
    saveAuthSession('private-token', user);
    const fetchMock = vi.mocked(fetch).mockResolvedValueOnce(json(201, { attachmentId: 1 }));
    await requestPublic('/public/claims/synthetic/attachments?extension=png', { method: 'POST',
      body: new Blob(['synthetic']), headers: { 'Content-Type': 'image/png', 'X-Claim-Capability': 'synthetic-capability', Authorization: 'Bearer must-not-leave' } });
    const init = fetchMock.mock.calls[0][1], headers = new Headers(init?.headers);
    expect(init?.credentials).toBe('omit');
    expect(headers.get('Content-Type')).toBe('image/png');
    expect(headers.get('X-Claim-Capability')).toBe('synthetic-capability');
    expect(headers.has('Authorization')).toBe(false);
  });

  it('reads authorized binary downloads without parsing them as JSON', async () => {
    saveAuthSession('private-token', user);
    const fetchMock = vi.mocked(fetch).mockResolvedValueOnce(new Response(new Uint8Array([1, 2, 3]), { headers: { 'Content-Type': 'image/png' } }));
    expect((await requestBlob('/claims/1/attachments/1')).size).toBe(3);
    expect(new Headers(fetchMock.mock.calls[0][1]?.headers).get('Authorization')).toBe('Bearer private-token');
  });

  it('omits session credentials and renewal on public requests', async () => {
    saveAuthSession('private-token', user);
    const fetchMock = vi.mocked(fetch).mockResolvedValueOnce(unauthorized());
    await expect(requestPublic('/public/quotes', { method: 'POST', body: '{}', headers: { Authorization: 'Bearer accidental-private-token' } })).rejects.toBeInstanceOf(ApiError);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1]?.credentials).toBe('omit');
    expect(new Headers(fetchMock.mock.calls[0][1]?.headers).has('Authorization')).toBe(false);
    expect(readAccessToken()).toBe('private-token');
  });

  it('surfaces retry information from rate limits', async () => {
    const response = json(429, { error: { code: 'RATE_LIMIT_EXCEEDED', message: 'Demasiadas solicitudes.' } });
    response.headers.set('Retry-After', '30');
    vi.mocked(fetch).mockResolvedValueOnce(response);
    const error = await requestPublic('/public/quotes').catch((reason: unknown) => reason);
    expect(getApiErrorMessage(error, 'Error')).toContain('30 segundos');
  });

  it('renews and retries one protected request using the HttpOnly cookie contract', async () => {
    saveAuthSession('old-token', user);
    const fetchMock = vi.mocked(fetch)
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(refreshed())
      .mockResolvedValueOnce(json(200, { ok: true }));

    await expect(request('/users')).resolves.toEqual({ ok: true });

    expect(readAccessToken()).toBe('renewed-token');
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const [refreshUrl, refreshInit] = fetchMock.mock.calls[1];
    expect(refreshUrl).toBe('/api/v1/auth/refresh');
    expect(refreshInit).toEqual(expect.objectContaining({ method: 'POST', credentials: 'include' }));
    expect(refreshInit?.body).toBeUndefined();
    const headers = new Headers(fetchMock.mock.calls[2][1]?.headers);
    expect(headers.get('Authorization')).toBe('Bearer renewed-token');
  });

  it('also renews when the current-user endpoint rejects an expired token', async () => {
    saveAuthSession('old-token', user);
    vi.mocked(fetch)
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(refreshed())
      .mockResolvedValueOnce(json(200, { user }));
    await expect(request('/auth/me')).resolves.toEqual({ user });
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('shares one rotation across simultaneous protected requests', async () => {
    saveAuthSession('old-token', user);
    const rotation = deferredResponse();
    const fetchMock = vi.mocked(fetch).mockImplementation(async (url, init) => {
      if (String(url).endsWith('/auth/refresh')) return rotation.promise;
      return new Headers(init?.headers).get('Authorization') === 'Bearer renewed-token'
        ? json(200, { ok: true }) : unauthorized();
    });

    const first = request('/users');
    const second = request('/roles');
    await vi.waitFor(() => expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/auth/refresh'))).toHaveLength(1));
    rotation.resolve(refreshed());

    await expect(Promise.all([first, second])).resolves.toEqual([{ ok: true }, { ok: true }]);
    expect(fetchMock.mock.calls.filter(([url]) => String(url).endsWith('/auth/refresh'))).toHaveLength(1);
  });

  it('does not rotate on invalid login credentials', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(unauthorized());
    await expect(request('/auth/login', { method: 'POST' })).rejects.toBeInstanceOf(ApiError);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('does not rotate when an authenticated user lacks permission', async () => {
    saveAuthSession('old-token', user);
    vi.mocked(fetch).mockResolvedValueOnce(json(403, { error: { message: 'Sin permiso.' } }));
    await expect(request('/users')).rejects.toMatchObject({ status: 403 });
    expect(readAccessToken()).toBe('old-token');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('clears local authentication when refresh is rejected', async () => {
    saveAuthSession('old-token', user);
    vi.mocked(fetch).mockResolvedValueOnce(unauthorized()).mockResolvedValueOnce(unauthorized());
    await expect(request('/users')).rejects.toMatchObject({ status: 401 });
    expect(readAccessToken()).toBeNull();
    expect(sessionStorage.getItem('carmencita.auth.user')).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('preserves recoverable authentication during an infrastructure outage', async () => {
    saveAuthSession('old-token', user);
    vi.mocked(fetch)
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(json(503, { error: { code: 'AUTH_REFRESH_UNAVAILABLE', message: 'Servicio no disponible.' } }));
    await expect(request('/users')).rejects.toMatchObject({ status: 503 });
    expect(readAccessToken()).toBe('old-token');
  });

  it('does not loop when the retried request is also unauthorized', async () => {
    saveAuthSession('old-token', user);
    vi.mocked(fetch)
      .mockResolvedValueOnce(unauthorized())
      .mockResolvedValueOnce(refreshed())
      .mockResolvedValueOnce(unauthorized());
    await expect(request('/users')).rejects.toMatchObject({ status: 401 });
    expect(readAccessToken()).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('does not revive a session after logout while refresh is pending', async () => {
    saveAuthSession('old-token', user);
    const rotation = deferredResponse();
    vi.mocked(fetch).mockResolvedValueOnce(unauthorized()).mockReturnValueOnce(rotation.promise);
    const result = expect(request('/users')).rejects.toMatchObject({ status: 401 });
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    clearAuthSession();
    rotation.resolve(refreshed());
    await result;
    expect(readAccessToken()).toBeNull();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('does not clear a newer login when an older request returns unauthorized', async () => {
    saveAuthSession('old-token', user);
    const originalRequest = deferredResponse();
    vi.mocked(fetch).mockReturnValueOnce(originalRequest.promise);
    const result = expect(request('/users')).rejects.toMatchObject({ status: 401 });
    saveAuthSession('new-login-token', { ...user, userId: 2 });
    originalRequest.resolve(unauthorized());
    await result;
    expect(readAccessToken()).toBe('new-login-token');
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('waits for pending rotation before revoking the final logout cookie', async () => {
    saveAuthSession('old-token', user);
    const rotation = deferredResponse();
    const fetchMock = vi.mocked(fetch)
      .mockResolvedValueOnce(unauthorized())
      .mockReturnValueOnce(rotation.promise)
      .mockResolvedValueOnce(new Response(null, { status: 204 }));
    const protectedRequest = expect(request('/users')).rejects.toMatchObject({ status: 401 });
    await vi.waitFor(() => expect(fetch).toHaveBeenCalledTimes(2));
    clearAuthSession();
    const logoutRequest = logout();
    expect(fetch).toHaveBeenCalledTimes(2);

    rotation.resolve(refreshed());
    await Promise.all([protectedRequest, logoutRequest]);

    expect(fetchMock.mock.calls[2][0]).toBe('/api/v1/auth/logout');
    expect(readAccessToken()).toBeNull();
  });
});
