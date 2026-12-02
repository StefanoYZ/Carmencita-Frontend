import { expect, test } from '@playwright/test';

test('cotización real: configura una tarifa y verifica el mismo total público sin sesión', async ({ page, request, browser }) => {
  const api = process.env.IDENTITY_API_BASE_URL;
  const username = process.env.IDENTITY_TEST_USERNAME;
  const password = process.env.IDENTITY_TEST_PASSWORD;
  test.skip(!api || !username || !password, 'Requires explicitly provided local integration credentials.');
  if (!['localhost', '127.0.0.1'].includes(new URL(api!).hostname)) throw new Error('Integration writes are restricted to local services.');
  const login = await request.post(`${api}/auth/login`, { data: { username, password } });
  expect(login.status()).toBe(200);
  const headers = { Authorization: `Bearer ${(await login.json()).accessToken}` };
  const suffix = Date.now().toString().slice(-9);
  const agencies: Array<{ agencyId: number; agencyCode: string }> = [];
  for (const index of [0, 1]) {
    const created = await request.post(`${api}/agencies`, { headers, data: { district: `Cotización ${index} ${suffix}`, phone: '000000000' } });
    expect(created.status()).toBe(201);
    const agency = await created.json();
    agencies.push(agency);
    expect((await request.post(`${api}/agencies/${agency.agencyId}/agency-admin`, { headers, data: {
      username: `quoteadmin${index}${suffix}`, fullName: 'Administración sintética',
      phone: `00${index}${suffix}`, password: 'SyntheticBrowserPassword123',
    } })).status()).toBe(201);
    expect((await request.post(`${api}/agencies/${agency.agencyId}/activate`, { headers })).status()).toBe(200);
  }
  await page.goto('/login');
  await page.getByLabel('Usuario', { exact: true }).fill(username!);
  await page.getByLabel('Contraseña', { exact: true }).fill(password!);
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await page.getByRole('button', { name: /^Cotización/ }).click();
  await page.getByLabel('Agencia de origen').selectOption(String(agencies[0].agencyId));
  await page.getByLabel('Agencia de destino').selectOption(String(agencies[1].agencyId));
  for (const [label, value] of [
    ['Base de ruta (PEN)', '10'], ['Precio por kg (PEN)', '2'], ['Precio por m³ (PEN)', '20'],
    ['Recargo fragilidad media (PEN)', '5'], ['Recargo fragilidad alta (PEN)', '10'], ['Tasa IGV (fracción)', '0.18'],
  ]) await page.getByLabel(label, { exact: true }).fill(value);
  await page.getByRole('button', { name: 'Guardar nueva versión de tarifa' }).click();
  await expect(page.getByRole('status')).toContainText('Tarifa versión 1');
  await page.getByLabel('Peso (kg)').fill('1');
  for (const label of ['Largo (cm)', 'Ancho (cm)', 'Alto (cm)']) await page.getByLabel(label).fill('100');
  await page.getByRole('combobox', { name: 'Fragilidad', exact: true }).selectOption('MEDIA');
  await page.getByRole('button', { name: 'Calcular cotización' }).click();
  await expect(page.getByText(/43[.,]66/)).toBeVisible();

  const anonymous = await browser.newContext();
  try {
    const publicPage = await anonymous.newPage();
    await publicPage.goto(new URL('/cotizar', page.url()).toString());
    await publicPage.getByLabel('Agencia de origen').selectOption(String(agencies[0].agencyId));
    await publicPage.getByLabel('Agencia de destino').selectOption(String(agencies[1].agencyId));
    await publicPage.getByLabel('Peso (kg)').fill('1');
    for (const label of ['Largo (cm)', 'Ancho (cm)', 'Alto (cm)']) await publicPage.getByLabel(label).fill('100');
    await publicPage.getByRole('combobox', { name: 'Fragilidad', exact: true }).selectOption('MEDIA');
    await publicPage.getByRole('button', { name: 'Calcular cotización' }).click();
    await expect(publicPage.getByText(/43[.,]66/)).toBeVisible();
    expect((await anonymous.cookies()).some((cookie) => cookie.name === 'refresh_token')).toBe(false);
  } finally { await anonymous.close(); }
});
