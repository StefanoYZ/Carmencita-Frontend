import { expect, test, type Page } from '@playwright/test';
import { createLocalRoute } from './support/localRoute';

async function fillCargo(page: Page, origin: number, destination: number) {
  await page.getByLabel('Agencia de origen').selectOption(String(origin));
  await page.getByLabel('Agencia de destino').selectOption(String(destination));
  await page.getByLabel('Peso (kg)').fill('1');
  for (const label of ['Largo (cm)', 'Ancho (cm)', 'Alto (cm)']) await page.getByLabel(label).fill('100');
  await page.getByLabel('Descripción del contenido').fill('Paquete sintético de pruebas');
  await page.getByLabel('Clave de entrega de cuatro dígitos').fill('1234');
}

test('envío real: pre-registro público, admisión y nuevo envío presencial contraentrega', async ({ page, request }) => {
  const api = process.env.IDENTITY_API_BASE_URL;
  const username = process.env.IDENTITY_TEST_USERNAME;
  const password = process.env.IDENTITY_TEST_PASSWORD;
  test.skip(!api || !username || !password, 'Requires explicitly provided local integration credentials.');
  const route = await createLocalRoute(request, api!);
  const docs = ['00', '01'].map((prefix) => prefix + Math.floor(Math.random() * 1_000_000).toString().padStart(6, '0'));
  await page.goto('/pre-registro');
  for (const [index, person] of ['remitente', 'destinatario'].entries()) {
    await page.getByLabel(`Documento del ${person}`, { exact: true }).fill(docs[index]);
    await page.getByLabel(`Nombre del ${person}`).fill(`Persona sintética ${index}`);
    await page.getByLabel(`Teléfono del ${person}`).fill('000000000');
  }
  await fillCargo(page, route.origin, route.destination);
  await page.getByRole('combobox', { name: 'Modalidad de cobro' }).selectOption('DESTINATION');
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Crear pre-registro', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Pre-registro creado' })).toBeVisible();
  const code = await page.locator('strong').innerText();
  expect(code).toMatch(/^P[A-F0-9]{14}$/);
  await page.goto('/login');
  await page.getByLabel('Usuario', { exact: true }).fill(username!);
  await page.getByLabel('Contraseña', { exact: true }).fill(password!);
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await page.getByRole('button', { name: /^Envíos/ }).click();
  await page.getByRole('button', { name: `Abrir ${code}`, exact: true }).click();
  await page.getByRole('button', { name: 'Admitir pre-registro', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Pre-registro admitido.');
  await expect(page.getByRole('heading', { name: /^L[0-9]+$/ })).toBeVisible();
  await page.getByRole('button', { name: 'Nuevo envío contraentrega' }).click();
  await page.getByLabel('Documento del remitente', { exact: true }).fill(docs[0]);
  await page.getByRole('button', { name: 'Buscar remitente', exact: true }).click();
  await expect(page.getByText(/Persona sintética 0 ·/)).toBeVisible();
  await page.getByLabel('Documento del destinatario', { exact: true }).fill(docs[1]);
  await page.getByRole('button', { name: 'Buscar destinatario', exact: true }).click();
  await expect(page.getByText(/Persona sintética 1 ·/)).toBeVisible();
  await fillCargo(page, route.origin, route.destination);
  await page.getByRole('button', { name: 'Admitir envío contraentrega', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Envío admitido con cobro pendiente en destino.');
  await expect(page.getByRole('heading', { name: /^L[0-9]+$/ })).toBeVisible();
});
