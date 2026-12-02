import { expect, test } from '@playwright/test';
import { createLocalRoute } from './support/localRoute';

test('comprobante real local sin proveedor conserva observación y no muestra emisión exitosa', async ({ page, request }) => {
  const api = process.env.IDENTITY_API_BASE_URL;
  const username = process.env.IDENTITY_TEST_USERNAME, password = process.env.IDENTITY_TEST_PASSWORD;
  test.skip(!api || !username || !password, 'Requires explicitly provided local credentials.');
  const route = await createLocalRoute(request, api!);
  const doc = '04' + Math.floor(Math.random() * 1_000_000).toString().padStart(6, '0');
  const client = await request.post(`${api}/clients`, { headers: route.headers, data: {
    documentType: 'DNI', documentNumber: doc, fullName: 'Cliente comprobante sintético', phone: '000000000',
  } });
  expect(client.status()).toBe(201);
  const id = (await client.json()).clientId;
  const created = await request.post(`${api}/shipments/prepaid`, { headers: route.headers, data: {
    requestKey: crypto.randomUUID(), senderClientId: id, receiverClientId: id,
    originAgencyId: route.origin, destinationAgencyId: route.destination,
    weightKg: '1', lengthCm: '10', widthCm: '10', heightCm: '10', fragility: 'BAJA',
    contentType: 'OTROS', description: 'Paquete de comprobante sintético', baseOrientation: 'LARGO_ANCHO',
    deliveryPin: '1234', payment: { requestKey: crypto.randomUUID(), paymentMethod: 'CASH', collected: true },
  } });
  expect(created.status()).toBe(201);
  const shipment = await created.json();
  await page.goto('/login');
  await page.getByLabel('Usuario', { exact: true }).fill(username!);
  await page.getByLabel('Contraseña', { exact: true }).fill(password!);
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await page.getByRole('button', { name: /^Envíos/ }).click();
  await page.getByRole('button', { name: `Abrir ${shipment.shipmentCode}`, exact: true }).click();
  await page.getByRole('button', { name: 'Solicitar comprobante beta' }).click();
  await expect(page.getByRole('alert')).toContainText('no está configurado');
  await expect(page.getByText(/BOLETA · OBSERVED/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Descargar PDF' })).toHaveCount(0);
});
