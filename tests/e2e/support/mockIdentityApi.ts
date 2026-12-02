import type { Page } from '@playwright/test';

export async function mockIdentityApi(page: Page, options: { permissions?: string[] } = {}): Promise<void> {
  let authenticated = false;
  const user = {
    userId: 1,
    username: 'operator',
    fullName: 'Test Operator',
    agencyId: null,
    roles: ['ADMIN'],
    permissions: options.permissions ?? ['USERS_CREATE', 'USERS_READ', 'USERS_ASSIGN_ROLE', 'ROLES_READ', 'PERMISSIONS_READ'],
  };
  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^.*\/api\/v1/, '');

    if (path === '/auth/login' && request.method() === 'POST') {
      authenticated = true;
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          accessToken: 'e2e-token',
          tokenType: 'Bearer',
          expiresIn: 600,
          user,
        }),
      });
      return;
    }

    if (path === '/auth/refresh' || path === '/auth/me') {
      await route.fulfill({
        status: authenticated ? 200 : 401,
        contentType: 'application/json',
        body: JSON.stringify(authenticated
          ? path === '/auth/me' ? { user } : { accessToken: 'renewed-e2e-token', tokenType: 'Bearer', expiresIn: 600 }
          : { error: { code: 'AUTHENTICATION_REQUIRED', message: 'Sin sesión.' } }),
      });
      return;
    }

    if (path === '/auth/logout') {
      authenticated = false;
      await route.fulfill({ status: 204 });
      return;
    }

    const responses: Record<string, unknown> = {
      '/users': [
        {
          userId: 1,
          username: 'operator',
          fullName: 'Test Operator',
          agencyId: 12,
          phone: '+51999999999',
          isActive: true,
          roles: ['SECRETARY'],
          permissions: ['USERS_CREATE', 'USERS_READ'],
        },
      ],
      '/roles': [
        {
          roleId: 1,
          roleName: 'ADMIN',
          description: 'Administrador global del sistema.',
          isActive: true,
          permissions: ['USERS_CREATE', 'USERS_READ'],
        },
        {
          roleId: 2,
          roleName: 'SECRETARY',
          description: 'Operaciones de agencia y atención al cliente.',
          isActive: true,
          permissions: [],
        },
        {
          roleId: 3,
          roleName: 'LOADER',
          description: 'Operaciones de carga y acomodo.',
          isActive: true,
          permissions: [],
        },
        {
          roleId: 4, roleName: 'DRIVER', description: 'Identidad sin acceso.',
          isActive: true, permissions: [],
        },
      ],
      '/permissions': [
        {
          permissionId: 1,
          permissionName: 'USERS_CREATE',
          description: 'Crear usuarios internos.',
          isActive: true,
        },
      ],
    };

    if (path === '/users' && request.method() === 'POST') {
      await route.fulfill({
        status: 201,
        contentType: 'application/json',
        body: JSON.stringify({
          userId: 2,
          username: 'new-user',
          fullName: 'New User',
          agencyId: 12,
          phone: '+51123456789',
          isActive: true,
          roles: ['SECRETARY'],
          permissions: [],
        }),
      });
      return;
    }

    if (path === '/users/1/roles/3' && request.method() === 'POST') {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          userId: 1,
          username: 'operator',
          fullName: 'Test Operator',
          agencyId: 12,
          phone: '+51999999999',
          isActive: true,
          roles: ['LOADER'],
          permissions: ['USERS_CREATE', 'USERS_READ'],
        }),
      });
      return;
    }

    if (responses[path]) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(responses[path]) });
      return;
    }

    await route.fulfill({
      status: 404, contentType: 'application/json',
      body: JSON.stringify({ error: { code: 'RESOURCE_NOT_FOUND', message: 'Ruta no simulada.' } }),
    });
  });
}
