import { expect, test } from '@playwright/test';
import { mockIdentityApi } from './support/mockIdentityApi';

test('permite iniciar sesión con la respuesta camelCase del backend', async ({ page }) => {
  const modules: string[] = [];
  page.on('request', (request) => { modules.push(request.url()); });
  await mockIdentityApi(page);
  await page.addInitScript(() => sessionStorage.clear());
  await page.goto('/login');
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();

  await expect(page.getByLabel('Usuario')).toBeVisible();
  await page.getByLabel('Usuario').fill('operator');
  await page.getByLabel('Contraseña').fill('password-for-e2e');
  await page.getByRole('button', { name: 'Ingresar' }).click();

  await expect(page).toHaveURL(/\/admin$/);
  await expect(page.getByRole('heading', { name: 'Usuarios' })).toBeVisible();
  expect(modules.some((url) => /LoadingPage|ClaimsPage|ShipmentsPage|ReportsPage/.test(url))).toBe(false);
});

test('permite introducir una contraseña larga del administrador', async ({ page }) => {
  await mockIdentityApi(page);
  await page.goto('/login');
  const password = page.getByLabel('Contraseña');
  await expect(password).toHaveAttribute('maxlength', '128');
  await page.getByLabel('Usuario').fill('operator');
  await password.fill('synthetic-administrator-password-'.repeat(3));
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await expect(page.getByRole('heading', { name: 'Usuarios' })).toBeVisible();
});

test('recupera la sesión al recargar y permite cerrarla', async ({ page }) => {
  await mockIdentityApi(page);
  // Clearing sessionStorage on every page load exercises restoration from the cookie contract.
  await page.addInitScript(() => sessionStorage.clear());
  await page.goto('/login');
  await page.getByLabel('Usuario').fill('operator');
  await page.getByLabel('Contraseña').fill('password-for-e2e');
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await expect(page.getByRole('heading', { name: 'Usuarios' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('heading', { name: 'Usuarios' })).toBeVisible();
  await expect(page).toHaveURL(/\/admin$/);
  await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).last().click();
  await expect(page.getByLabel('Usuario')).toBeVisible();
  await expect(page).toHaveURL(/\/login$/);
  await page.reload();
  await expect(page.getByLabel('Usuario')).toBeVisible();
});
