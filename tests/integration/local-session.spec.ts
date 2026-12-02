import { expect, test } from '@playwright/test';

const username = process.env.IDENTITY_TEST_USERNAME;
const password = process.env.IDENTITY_TEST_PASSWORD;

test('sesión real: login, recarga con refresh HttpOnly y logout', async ({ page }) => {
  test.skip(!username || !password, 'Requires explicitly provided local integration credentials.');
  await page.goto('/login');
  await page.getByLabel('Usuario').fill(username!);
  await page.getByLabel('Contraseña').fill(password!);
  await page.getByRole('button', { name: 'Ingresar' }).click();
  await expect(page.getByRole('heading', { name: 'Usuarios' })).toBeVisible();
  const cookies = await page.context().cookies();
  const refresh = cookies.find((cookie) => cookie.name === 'refresh_token');
  expect(refresh?.httpOnly).toBe(true);
  expect(refresh?.sameSite).toBe('Lax');

  // Keep the real HttpOnly cookie; force recovery without a JavaScript access token.
  await page.evaluate(() => sessionStorage.clear());
  await page.reload();
  await expect(page.getByRole('heading', { name: 'Usuarios' })).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).last().click();
  await expect(page.getByLabel('Usuario')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Usuario')).toBeVisible();
  expect((await page.context().cookies()).some((cookie) => cookie.name === 'refresh_token')).toBe(false);
});
