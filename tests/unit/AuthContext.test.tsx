import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readAccessToken, saveAuthSession } from '../../app/auth/session';
import { AuthProvider, useAuth } from '../../app/context/AuthContext';
import type { AuthUser } from '../../app/types/identity';

const user: AuthUser = {
  userId: 1, username: 'operator', fullName: 'Test Operator',
  agencyId: null, roles: ['ADMIN'], permissions: ['USERS_READ'],
};

let root: Root | undefined;
let container: HTMLDivElement;
let auth: ReturnType<typeof useAuth>;

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

function Probe() {
  auth = useAuth();
  return (
    <div>
      <span data-testid="state">{auth.isInitializing ? 'checking' : auth.isAuthenticated ? 'authenticated' : 'anonymous'}</span>
      <span data-testid="name">{auth.user?.fullName}</span>
    </div>
  );
}

async function renderProvider() {
  await act(async () => {
    root?.render(<AuthProvider><Probe /></AuthProvider>);
  });
}

beforeEach(() => {
  sessionStorage.clear();
  vi.stubGlobal('fetch', vi.fn());
  container = document.createElement('div');
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = '';
  sessionStorage.clear();
  vi.unstubAllGlobals();
});

describe('session lifecycle', () => {
  it('restores a cookie-only session and retrieves the current user from the server', async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(json(200, { accessToken: 'fresh-token', tokenType: 'Bearer', expiresIn: 600 }))
      .mockResolvedValueOnce(json(200, { user }));

    await renderProvider();

    expect(container.querySelector('[data-testid="state"]')?.textContent).toBe('authenticated');
    expect(container.querySelector('[data-testid="name"]')?.textContent).toBe(user.fullName);
    expect(readAccessToken()).toBe('fresh-token');
    expect(vi.mocked(fetch).mock.calls.map(([url]) => url)).toEqual(['/api/v1/auth/refresh', '/api/v1/auth/me']);
  });

  it('does not trust cached user permissions before server verification', async () => {
    saveAuthSession('existing-token', user);
    let complete!: (response: Response) => void;
    vi.mocked(fetch).mockReturnValueOnce(new Promise<Response>((resolve) => { complete = resolve; }));
    await renderProvider();
    expect(container.querySelector('[data-testid="state"]')?.textContent).toBe('checking');
    expect(container.querySelector('[data-testid="name"]')?.textContent).toBe('');

    await act(async () => {
      complete(json(200, { user: { ...user, fullName: 'Verified Operator', roles: ['SECRETARY'], permissions: [] } }));
    });
    expect(container.querySelector('[data-testid="name"]')?.textContent).toBe('Verified Operator');
    expect(auth.user?.permissions).toEqual([]);
  });

  it('shows an anonymous session when there is no valid refresh cookie', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(json(401, { error: { message: 'Sin sesión.' } }));
    await renderProvider();
    expect(container.querySelector('[data-testid="state"]')?.textContent).toBe('anonymous');
    expect(readAccessToken()).toBeNull();
  });

  it('preserves storage but does not authenticate on a temporary current-user outage', async () => {
    saveAuthSession('existing-token', user);
    vi.mocked(fetch).mockResolvedValueOnce(json(503, { error: { message: 'Servicio no disponible.' } }));
    await renderProvider();
    expect(container.querySelector('[data-testid="state"]')?.textContent).toBe('anonymous');
    expect(readAccessToken()).toBe('existing-token');
  });

  it('renews an expired cached access token before verifying the user', async () => {
    saveAuthSession('expired-token', user);
    vi.mocked(fetch)
      .mockResolvedValueOnce(json(401, { error: { message: 'Token vencido.' } }))
      .mockResolvedValueOnce(json(200, { accessToken: 'fresh-token', tokenType: 'Bearer', expiresIn: 600 }))
      .mockResolvedValueOnce(json(200, { user }));
    await renderProvider();
    expect(container.querySelector('[data-testid="state"]')?.textContent).toBe('authenticated');
    expect(readAccessToken()).toBe('fresh-token');
  });

  it('calls logout and clears local state even if the server is unavailable', async () => {
    saveAuthSession('existing-token', user);
    vi.mocked(fetch).mockResolvedValueOnce(json(200, { user }));
    await renderProvider();
    vi.mocked(fetch).mockRejectedValueOnce(new TypeError('Network unavailable'));

    await act(async () => {
      await expect(auth.logout()).rejects.toThrow('Network unavailable');
    });

    expect(container.querySelector('[data-testid="state"]')?.textContent).toBe('anonymous');
    expect(readAccessToken()).toBeNull();
    expect(vi.mocked(fetch).mock.calls.at(-1)?.[0]).toBe('/api/v1/auth/logout');
  });

  it('calls logout even when no access token is stored', async () => {
    vi.mocked(fetch).mockResolvedValueOnce(json(401, { error: { message: 'Sin sesión.' } }));
    await renderProvider();
    vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 204 }));

    await act(async () => { await auth.logout(); });
    expect(vi.mocked(fetch).mock.calls.at(-1)?.[0]).toBe('/api/v1/auth/logout');
  });
});
