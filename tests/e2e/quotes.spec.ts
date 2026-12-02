import { expect, test } from '@playwright/test';

test('cotiza sin sesión, muestra desglose y descarta resultados al editar la carga', async ({ page }) => {
  await page.route('**/api/v1/auth/refresh', (route) => route.fulfill({ status: 401, json: {} }));
  await page.route('**/api/v1/public/destinations', (route) => route.fulfill({ json: [
    { agencyId: 1, agencyCode: 'AG_ORIGEN', district: 'Origen sintético', province: null, department: null },
    { agencyId: 2, agencyCode: 'AG_DESTINO', district: 'Destino sintético', province: null, department: null },
  ] }));
  await page.route('**/api/v1/public/quotes', (route) => {
    expect(route.request().headers()).not.toHaveProperty('authorization');
    expect(route.request().postDataJSON()).not.toHaveProperty('total');
    return route.fulfill({ json: {
      tariffId: 1, tariffVersion: 1, baseRate: '10.00', weightCost: '2.00', volumeM3: '1',
      volumeCost: '20.00', fragilitySurcharge: '5.00', subtotal: '37.00', igv: '6.66', total: '43.66', currency: 'PEN',
    } });
  });
  await page.goto('/cotizar');
  await page.getByLabel('Agencia de origen').selectOption('1');
  await page.getByLabel('Agencia de destino').selectOption('2');
  await page.getByLabel('Peso (kg)').fill('1');
  for (const label of ['Largo (cm)', 'Ancho (cm)', 'Alto (cm)']) await page.getByLabel(label).fill('100');
  await page.getByRole('combobox', { name: 'Fragilidad', exact: true }).selectOption('MEDIA');
  await page.getByRole('button', { name: 'Calcular cotización' }).click();
  await expect(page.getByRole('heading', { name: 'Resultado de cotización' })).toBeVisible();
  await expect(page.getByText(/43[.,]66/)).toBeVisible();
  await page.getByLabel('Peso (kg)').fill('2');
  await expect(page.getByRole('heading', { name: 'Resultado de cotización' })).toHaveCount(0);
});
