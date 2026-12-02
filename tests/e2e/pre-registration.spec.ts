import { expect, test } from '@playwright/test';

test('pre-registro público exige consentimiento y conserva el código temporal sin devolver clave', async ({ page }) => {
  await page.route('**/api/v1/auth/refresh', (route) => route.fulfill({ status: 401, json: {} }));
  await page.route('**/api/v1/public/destinations', (route) => route.fulfill({ json: [
    { agencyId: 1, agencyCode: 'AG_ORIGEN', district: 'Origen', province: null, department: null },
    { agencyId: 2, agencyCode: 'AG_DESTINO', district: 'Destino', province: null, department: null },
  ] }));
  await page.route('**/api/v1/public/pre-registrations', (route) => {
    const payload = route.request().postDataJSON();
    expect(payload.privacyAccepted).toBe(true);
    expect(payload).not.toHaveProperty('shipmentStatus');
    expect(payload).not.toHaveProperty('total');
    expect(route.request().headers()).not.toHaveProperty('authorization');
    return route.fulfill({ status: 201, json: {
      preRegistrationCode: 'P00000000000001', expiresAt: '2026-12-17T12:00:00Z', total: '43.66', currency: 'PEN',
    } });
  });
  await page.goto('/pre-registro');
  for (const [index, person] of ['remitente', 'destinatario'].entries()) {
    await page.getByLabel(`Documento del ${person}`, { exact: true }).fill(`0000000${index}`);
    await page.getByLabel(`Nombre del ${person}`).fill('Persona sintética');
    await page.getByLabel(`Teléfono del ${person}`).fill('000000000');
  }
  await page.getByLabel('Agencia de origen').selectOption('1');
  await page.getByLabel('Agencia de destino').selectOption('2');
  await page.getByLabel('Peso (kg)').fill('1');
  for (const label of ['Largo (cm)', 'Ancho (cm)', 'Alto (cm)']) await page.getByLabel(label).fill('100');
  await page.getByLabel('Descripción del contenido').fill('Paquete de prueba');
  await page.getByLabel('Clave de entrega de cuatro dígitos').fill('1234');
  await expect(page.getByRole('button', { name: 'Crear pre-registro', exact: true })).toBeDisabled();
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Crear pre-registro', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Pre-registro creado' })).toBeVisible();
  await expect(page.getByText('P00000000000001', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Clave de entrega de cuatro dígitos')).toHaveCount(0);
});
