import { expect, test } from '@playwright/test';
import { createLocalRoute } from './support/localRoute';

test('tracking real publica solo resumen y permite etiqueta sin clave ni documentos', async ({ page, request }) => {
  const api = process.env.IDENTITY_API_BASE_URL;
  test.skip(!api || !process.env.IDENTITY_TEST_USERNAME || !process.env.IDENTITY_TEST_PASSWORD, 'Requires explicit local configuration.');
  const route = await createLocalRoute(request, api!);
  const document = '05' + Math.floor(Math.random() * 1_000_000).toString().padStart(6, '0');
  const created = await request.post(`${api}/clients`, { headers: route.headers, data: { documentType: 'DNI', documentNumber: document, fullName: 'Destinatario tracking sintético', phone: '000000000' } });
  expect(created.status()).toBe(201);
  const clientId = (await created.json()).clientId;
  const registered = await request.post(`${api}/shipments/cash-on-delivery`, { headers: route.headers, data: {
    requestKey: crypto.randomUUID(), senderClientId: clientId, receiverClientId: clientId,
    originAgencyId: route.origin, destinationAgencyId: route.destination, collectionMode: 'DESTINATION',
    weightKg: '1', lengthCm: '10', widthCm: '10', heightCm: '10', fragility: 'BAJA', contentType: 'OTROS',
    description: 'Carga de tracking sintética', baseOrientation: 'LARGO_ANCHO', deliveryPin: '1234',
  } });
  expect(registered.status()).toBe(201);
  const shipment = await registered.json();
  await page.goto(`/tracking?codigo=${shipment.shipmentCode}`);
  await page.getByRole('button', { name: 'Consultar tracking' }).click();
  await expect(page.getByRole('status')).toContainText('REGISTRADA');
  await expect(page.getByRole('status')).toContainText('Destinatario tracking sintético');
  await expect(page.getByRole('status')).not.toContainText(document);
  const label = await request.get(`${api}/shipments/${shipment.shipmentId}/label`, { headers: route.headers });
  expect(label.status()).toBe(200); expect(await label.text()).toContain('<svg');
});
