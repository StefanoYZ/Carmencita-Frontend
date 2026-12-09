import { expect, test } from '@playwright/test';

test('cliente real: fallback RENIEC, registro, búsqueda y actualización explícita', async ({ page }) => {
  const username = process.env.IDENTITY_TEST_USERNAME;
  const password = process.env.IDENTITY_TEST_PASSWORD;
  test.skip(!username || !password, 'Requires explicitly provided local integration credentials.');
  const document = '00' + Math.floor(Math.random() * 1_000_000).toString().padStart(6, '0');
  await page.goto('/login');
  await page.getByLabel('Usuario', { exact: true }).fill(username!);
  await page.getByLabel('Contraseña', { exact: true }).fill(password!);
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await page.getByRole('button', { name: /^Clientes y destinos/ }).click();
  await page.getByLabel('Número de documento').fill(document);
  await page.getByRole('button', { name: 'Consultar RENIEC' }).click();
  await expect(page.getByRole('alert')).toContainText('manualmente');
  await page.getByLabel('Nombre o razón social').fill('Cliente sintético navegador');
  await page.getByLabel('Teléfono del cliente').fill('000000000');
  await page.getByRole('button', { name: 'Registrar cliente', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Cliente guardado correctamente.');
  await page.getByLabel('Teléfono del cliente').fill('000000002');
  await page.getByRole('button', { name: 'Guardar contacto' }).click();
  await expect(page.getByRole('status')).toHaveText('Cliente guardado correctamente.');
  await page.getByRole('button', { name: 'Nuevo cliente', exact: true }).click();
  await page.getByLabel('Número de documento').fill(document);
  await page.getByRole('button', { name: 'Buscar cliente', exact: true }).click();
  await expect(page.getByLabel('Teléfono del cliente')).toHaveValue('000000002');
  await expect(page.getByLabel('Nombre o razón social')).toHaveValue('Cliente sintético navegador');
});
