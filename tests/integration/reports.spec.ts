import { expect, test } from '@playwright/test';

test('reporte real descarga CSV sin identificadores de clientes', async ({ page }) => {
  const api=process.env.IDENTITY_API_BASE_URL, username=process.env.IDENTITY_TEST_USERNAME, password=process.env.IDENTITY_TEST_PASSWORD;
  test.skip(!api || !username || !password, 'Requires explicit local configuration.');
  if (!['localhost','127.0.0.1'].includes(new URL(api!).hostname)) throw new Error('Local only.');
  await page.goto('/login');
  await page.getByLabel('Usuario',{exact:true}).fill(username!);
  await page.getByLabel('Contraseña',{exact:true}).fill(password!);
  await page.getByRole('button',{name:'Ingresar',exact:true}).click();
  await page.getByRole('button',{name:/^Reportes/}).click();
  const response=page.waitForResponse((r)=>r.url().includes('/reports/operational.csv') && r.request().method()==='GET');
  const downloaded=page.waitForEvent('download');
  await page.getByRole('button',{name:'Descargar reporte CSV',exact:true}).click();
  const csv=await response;
  expect(csv.status()).toBe(200);
  const artifact=await downloaded;
  expect(artifact.suggestedFilename()).toMatch(/^operaciones-.*\.csv$/);
  const stream=await artifact.createReadStream();
  let content='';
  for await (const chunk of stream) content+=chunk.toString('utf8');
  expect(content).toContain('Total PEN'); expect(content).not.toContain('documentNumber');
});
