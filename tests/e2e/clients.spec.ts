import { expect, test } from '@playwright/test';
import { mockIdentityApi } from './support/mockIdentityApi';

test('mantiene ingreso manual sin RENIEC y no sobrescribe duplicados', async ({ page }) => {
  await mockIdentityApi(page, { permissions: ['CLIENTS_READ', 'CLIENTS_CREATE', 'CLIENTS_UPDATE', 'DESTINATIONS_READ'] });
  await page.route('**/api/v1/destinations', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/v1/clients**', (route) => route.request().url().endsWith('identity-lookup')
    ? route.fulfill({ status: 503, json: { error: { message: 'RENIEC no está disponible. Puedes ingresar los datos manualmente.' } } })
    : route.fulfill({ status: 409, json: { error: { message: 'El documento ya está registrado.' } } }));
  await page.goto('/login');
  await page.getByLabel('Usuario', { exact: true }).fill('operator');
  await page.getByLabel('Contraseña', { exact: true }).fill('password-for-e2e');
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await page.getByRole('button', { name: /^Clientes y destinos/ }).click();
  await page.getByLabel('Número de documento').fill('00000001');
  await page.getByRole('button', { name: 'Consultar RENIEC' }).click();
  await expect(page.getByRole('alert')).toContainText('manualmente');
  await page.getByLabel('Nombre o razón social').fill('Cliente sintético');
  await page.getByLabel('Teléfono del cliente').fill('000000000');
  await page.getByRole('button', { name: 'Registrar cliente', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('ya está registrado');
  await expect(page.getByLabel('Nombre o razón social')).toHaveValue('Cliente sintético');
  await expect(page.getByRole('heading', { name: 'Registro manual' })).toBeVisible();
});
