import { expect, test } from '@playwright/test';

test('tracking público no adjunta sesión y limpia resultados al editar código', async ({ page }) => {
  const modules: string[] = [];
  page.on('request', (request) => { modules.push(request.url()); });
  await page.route('**/api/v1/auth/refresh', (route) => route.fulfill({ status: 401, json: {} }));
  await page.route('**/api/v1/public/tracking/L000000001', (route) => {
    expect(route.request().headers().authorization).toBeUndefined();
    return route.fulfill({ json: { shipmentCode: 'L000000001', origin: 'Origen', destination: 'Destino', receiverName: 'Destinatario sintético', shipmentStatus: 'EN_DESTINO' } });
  });
  await page.goto('/tracking?codigo=L000000001');
  await page.getByRole('button', { name: 'Consultar tracking' }).click();
  await expect(page.getByRole('status')).toContainText('EN_DESTINO');
  await page.getByLabel('Código de envío', { exact: true }).fill('L000000002');
  await expect(page.getByText('Destinatario sintético')).toHaveCount(0);
  // Public tracking must not download the internal management/3D/ML application.
  expect(modules.some((url) => /ManagementPage|PublicPaymentPage|PublicClaimsPage|PreRegistrationPage/.test(url))).toBe(false);
});
