import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../app/App';

let root: Root | undefined;

(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean })
  .IS_REACT_ACT_ENVIRONMENT = true;

beforeEach(() => {
  sessionStorage.clear();
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(
    JSON.stringify({ error: { message: 'Sin sesión.', code: 'AUTHENTICATION_REQUIRED' } }),
    { status: 401, headers: { 'Content-Type': 'application/json' } },
  )));
});

afterEach(() => {
  act(() => root?.unmount());
  root = undefined;
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

describe('application shell', () => {
  it('renders the login page when no session exists', async () => {
    window.history.replaceState({}, '', '/login');
    const container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);

    await act(async () => root?.render(<App />));

    expect(container.querySelector('h1')?.textContent).toContain('Acceso operativo');
    expect(container.querySelector('input[name="username"]')).not.toBeNull();
    expect(container.querySelector('input[name="password"]')?.getAttribute('maxlength')).toBe('128');
  });
});
