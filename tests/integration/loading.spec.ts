import { expect, test } from '@playwright/test';
import { createLocalRoute } from './support/localRoute';

test('flujo local completo: carga 3D validada, salida, cobro y entrega', async ({ page, request }) => {
  test.setTimeout(60_000);
  const api = process.env.IDENTITY_API_BASE_URL, username = process.env.IDENTITY_TEST_USERNAME, password = process.env.IDENTITY_TEST_PASSWORD;
  test.skip(!api || !username || !password, 'Requires explicit local configuration.');
  const route = await createLocalRoute(request, api!);
  const suffix = Date.now().toString().slice(-9), document = '06' + Math.floor(Math.random() * 1_000_000).toString().padStart(6, '0');
  const roles = await (await request.get(`${api}/roles`, { headers: route.headers })).json();
  const driverRole = roles.find((r: { roleName: string }) => r.roleName === 'DRIVER');
  const driver = await request.post(`${api}/agencies/${route.origin}/users`, { headers: route.headers,
    data: { roleId: driverRole.roleId, fullName: 'Conductor de carga sintético', phone: `04${suffix}` } });
  expect(driver.status()).toBe(201);
  const driverId = (await driver.json()).userId;
  const customer = await request.post(`${api}/clients`, { headers: route.headers,
    data: { documentType: 'DNI', documentNumber: document, fullName: 'Receptor de carga sintético', phone: '000000000' } });
  expect(customer.status()).toBe(201);
  const clientId = (await customer.json()).clientId;
  const registered = await request.post(`${api}/shipments/cash-on-delivery`, { headers: route.headers, data: {
    requestKey: crypto.randomUUID(), senderClientId: clientId, receiverClientId: clientId,
    originAgencyId: route.origin, destinationAgencyId: route.destination, collectionMode: 'DESTINATION',
    weightKg: '1', lengthCm: '10', widthCm: '10', heightCm: '10', fragility: 'BAJA', contentType: 'OTROS',
    description: 'Paquete de carga sintético', baseOrientation: 'LARGO_ANCHO', deliveryPin: '1234',
  } });
  expect(registered.status()).toBe(201);
  const shipment = await registered.json();
  await page.goto('/login');
  await page.getByLabel('Usuario', { exact: true }).fill(username!);
  await page.getByLabel('Contraseña', { exact: true }).fill(password!);
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await page.getByRole('button', { name: /^Carga y acomodo/ }).click();
  const code = `T${suffix}`;
  await page.getByLabel('Código del vehículo', { exact: true }).fill(code);
  await page.getByLabel('Nombre del vehículo', { exact: true }).fill('Vehículo de prueba de carga');
  for (const label of ['Largo interior (cm)', 'Ancho interior (cm)', 'Alto interior (cm)', 'Capacidad del vehículo (kg)']) await page.getByLabel(label, { exact: true }).fill('100');
  await page.getByRole('button', { name: 'Registrar vehículo', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Vehículo registrado.');
  await page.getByRole('combobox', { name: 'Vehículo para carga', exact: true }).selectOption({ label: `${code} · Vehículo de prueba de carga` });
  await page.getByLabel('ID de conductor DRIVER', { exact: true }).fill(String(driverId));
  await page.getByLabel('ID de agencia de origen para carga', { exact: true }).fill(String(route.origin));
  await page.getByRole('button', { name: 'Crear orden de entrenamiento', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Orden de entrenamiento creada.');
  await page.getByLabel('ID de envío para carga', { exact: true }).fill(String(shipment.shipmentId));
  await page.getByRole('button', { name: 'Asociar paquete apto', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Paquete asociado.');
  await page.getByLabel('Contexto de corrección sin datos personales', { exact: true }).fill('Paquete apoyado en piso para entrenamiento');
  await page.getByRole('button', { name: 'Validar y guardar entrenamiento', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Acomodo validado y etiquetado.');
  await expect(page.getByRole('img', { name: 'Simulación 3D del camión y paquetes' })).toBeVisible();
  await expect(page.getByText(/1 paquetes posicionados/)).toBeVisible();
  await page.getByRole('button', { name: 'Confirmar acomodo y bloquear edición', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Validar y guardar entrenamiento', exact: true })).toHaveCount(0);
  await page.getByRole('button', { name: 'Registrar salida del vehículo', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Completar viaje recibido', exact: true })).toBeVisible();
  await page.getByRole('button', { name: /^Envíos/ }).click();
  await page.getByRole('button', { name: `Abrir ${shipment.shipmentCode}`, exact: true }).click();
  await page.getByRole('button', { name: 'Recibir en destino', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Confirmar entrega validada', exact: true })).toBeVisible();
  await page.getByRole('checkbox', { name: 'Confirmo que el cobro fue recibido y verificado.' }).check();
  await page.getByRole('button', { name: 'Registrar cobro recibido', exact: true }).click();
  await expect(page.getByText(/AGENCY · CASH · APPROVED/)).toBeVisible();
  const updatedContact = await request.patch(`${api}/clients/${clientId}`, { headers: route.headers,
    data: { fullName: 'Receptor de carga sintético', phone: '000000009', email: null } });
  expect(updatedContact.status()).toBe(200);
  await page.getByLabel('DNI de quien recoge', { exact: true }).fill(document);
  await page.getByLabel('Nombre de quien recoge', { exact: true }).fill('Receptor de carga sintético');
  await page.getByLabel('Teléfono de quien recoge', { exact: true }).fill('000000009');
  await page.getByLabel('Clave para confirmar entrega', { exact: true }).fill('1234');
  const invalidPhone = page.waitForResponse((r) => r.url() === `${api}/shipments/${shipment.shipmentId}/delivery` && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Confirmar entrega validada', exact: true }).click();
  expect((await invalidPhone).status()).toBe(422);
  await expect(page.getByRole('alert')).toContainText('Los datos de validación no coinciden.');
  // The master contact changed, but this shipment must still use its original phone.
  await page.getByLabel('Teléfono de quien recoge', { exact: true }).fill('000000000');
  const validPhone = page.waitForResponse((r) => r.url() === `${api}/shipments/${shipment.shipmentId}/delivery` && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Confirmar entrega validada', exact: true }).click();
  const delivery = await validPhone;
  expect(delivery.status()).toBe(200);
  expect((await delivery.json()).receiverPhone).toBe('000000000');
  await expect(page.getByText(/Entrega confirmada: Receptor de carga sintético/)).toBeVisible();
});
