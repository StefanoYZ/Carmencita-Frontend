import { expect, test } from '@playwright/test';
import { createLocalRoute } from './support/localRoute';

test('cobro real local: admisión presencial con efectivo y precio bloqueado', async ({ page, request }) => {
  const api = process.env.IDENTITY_API_BASE_URL;
  const username = process.env.IDENTITY_TEST_USERNAME;
  const password = process.env.IDENTITY_TEST_PASSWORD;
  test.skip(!api || !username || !password, 'Requires explicitly provided local integration credentials.');
  const route = await createLocalRoute(request, api!);
  const docs = ['02', '03'].map((prefix) => prefix + Math.floor(Math.random() * 1_000_000).toString().padStart(6, '0'));
  for (const [index, doc] of docs.entries()) {
    expect((await request.post(`${api}/clients`, { headers: route.headers, data: {
      documentType: 'DNI', documentNumber: doc, fullName: `Persona pago sintética ${index}`, phone: '000000000',
    } })).status()).toBe(201);
  }
  await page.goto('/login');
  await page.getByLabel('Usuario', { exact: true }).fill(username!);
  await page.getByLabel('Contraseña', { exact: true }).fill(password!);
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await page.getByRole('button', { name: /^Envíos/ }).click();
  for (const [index, person] of ['remitente', 'destinatario'].entries()) {
    await page.getByLabel(`Documento del ${person}`, { exact: true }).fill(docs[index]);
    await page.getByRole('button', { name: `Buscar ${person}`, exact: true }).click();
    await expect(page.getByText(new RegExp(`Persona pago sintética ${index} ·`))).toBeVisible();
  }
  await page.getByLabel('Agencia de origen').selectOption(String(route.origin));
  await page.getByLabel('Agencia de destino').selectOption(String(route.destination));
  await page.getByLabel('Peso (kg)').fill('1');
  for (const label of ['Largo (cm)', 'Ancho (cm)', 'Alto (cm)']) await page.getByLabel(label).fill('100');
  await page.getByLabel('Descripción del contenido').fill('Paquete sintético de cobro');
  await page.getByLabel('Clave de entrega de cuatro dígitos').fill('1234');
  await page.getByRole('combobox', { name: 'Modalidad presencial de cobro' }).selectOption('ORIGIN');
  await page.getByRole('checkbox', { name: 'Confirmo que el cobro fue recibido y verificado.' }).check();
  await page.getByRole('button', { name: 'Admitir envío con cobro', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Envío admitido con cobro registrado.');
  await expect(page.getByText(/AGENCY · CASH · APPROVED/)).toBeVisible();
  await expect(page.getByText(/Importe bloqueado por pago/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Guardar corrección' })).toBeDisabled();
});

test('checkout real local sin configuración no carga SDK ni simula cobros', async ({ page, request }) => {
  const api = process.env.IDENTITY_API_BASE_URL;
  test.skip(!api, 'Requires explicitly provided local integration URL.');
  if (!['localhost', '127.0.0.1'].includes(new URL(api!).hostname)) throw new Error('Restricted to local services.');
  const options = await (await request.get(`${api}/public/payment-options`)).json();
  test.skip(options.enabled, 'This case verifies the explicitly disabled provider environment.');
  const providerRequests: string[] = [];
  page.on('request', (request) => { if (request.url().includes('mercadopago.com')) providerRequests.push(request.url()); });
  await page.goto('/pagar');
  await expect(page.getByRole('status')).toContainText('No se simulan aprobaciones');
  expect(providerRequests).toEqual([]);
});
