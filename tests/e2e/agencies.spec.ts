import { expect, test } from '@playwright/test';
import { mockIdentityApi } from './support/mockIdentityApi';

test('configura una agencia y crea un conductor sin enviar credenciales', async ({ page }) => {
  await mockIdentityApi(page, { permissions: [
    'USERS_CREATE', 'USERS_READ', 'USERS_ASSIGN_ROLE', 'ROLES_READ', 'PERMISSIONS_READ',
    'AGENCIES_READ', 'AGENCIES_CREATE', 'AGENCIES_ASSIGN_ADMIN', 'AGENCIES_CHANGE_STATUS',
  ] });
  const agency = {
    agencyId: 1, agencyCode: 'AG_TRUJILLO', district: 'Trujillo', phone: '000000000',
    province: null, department: null, address: null, status: 'INACTIVA', administratorUserId: null as number | null,
  };
  const users: unknown[] = [];
  let driverPayload: Record<string, unknown> | undefined;
  let created = false;
  await page.route('**/api/v1/agencies**', async (route) => {
    const path = new URL(route.request().url()).pathname;
    const method = route.request().method();
    let body: unknown = agency;
    let status = 200;
    if (path.endsWith('/agencies')) {
      if (method === 'POST') { created = true; status = 201; }
      else body = created ? [agency] : [];
    } else if (path.endsWith('/users')) {
      if (method === 'POST') {
        driverPayload = route.request().postDataJSON();
        body = {
          ...driverPayload, userId: 2, agencyId: 1, username: null, canAuthenticate: false,
          roles: ['DRIVER'], permissions: [], isActive: true,
        };
        users.push(body);
        status = 201;
      } else body = users;
    } else if (path.endsWith('/agency-admin')) {
      agency.administratorUserId = 5;
      status = 201;
    } else if (path.endsWith('/activate')) {
      agency.status = 'ACTIVA';
    }
    await route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });
  });
  await page.goto('/login');
  await page.getByLabel('Usuario', { exact: true }).fill('operator');
  await page.getByLabel('Contraseña', { exact: true }).fill('password-for-e2e');
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await page.getByRole('button', { name: /^Agencias/ }).click();
  await page.getByLabel('Distrito', { exact: true }).fill('Trujillo');
  await page.getByLabel('Teléfono de agencia').fill('000000000');
  await page.getByRole('button', { name: 'Crear agencia', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Activar agencia', exact: true })).toBeDisabled();
  await page.getByLabel('Usuario del administrador').fill('agencyadmin');
  await page.getByLabel('Nombre del administrador').fill('Administración sintética');
  await page.getByLabel('Teléfono del administrador').fill('000000001');
  await page.getByLabel('Contraseña del administrador').fill('SyntheticPassword123');
  await page.getByRole('button', { name: 'Asignar administrador', exact: true }).click();
  await page.getByRole('button', { name: 'Activar agencia', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Desactivar agencia', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Administrar usuarios de esta agencia' }).click();
  await page.getByLabel('Perfil para la nueva cuenta').selectOption('4');
  await page.getByLabel('Nombre completo', { exact: true }).fill('Conductor sintético');
  await page.getByLabel('Teléfono', { exact: true }).fill('000000002');
  await page.getByRole('button', { name: 'Crear cuenta', exact: true }).click();
  await expect(page.getByText('Conductor sintético', { exact: true })).toBeVisible();
  expect(driverPayload).toBeDefined();
  expect(driverPayload).not.toHaveProperty('username');
  expect(driverPayload).not.toHaveProperty('password');
  expect(driverPayload).not.toHaveProperty('agencyId');
});
