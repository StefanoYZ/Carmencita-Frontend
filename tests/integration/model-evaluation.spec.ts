import { expect, test } from '@playwright/test';

test('modelo local conserva evaluación inconclusa sin habilitar aprobación ficticia', async ({ page }) => {
  const api = process.env.IDENTITY_API_BASE_URL, username = process.env.IDENTITY_TEST_USERNAME, password = process.env.IDENTITY_TEST_PASSWORD;
  test.skip(!api || !username || !password, 'Requires explicit local configuration.');
  if (!['localhost','127.0.0.1'].includes(new URL(api!).hostname)) throw new Error('Local services only.');
  await page.goto('/login');
  await page.getByLabel('Usuario', { exact: true }).fill(username!);
  await page.getByLabel('Contraseña', { exact: true }).fill(password!);
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await page.getByRole('button', { name: /^Carga y acomodo/ }).click();
  const preparedResponse = page.waitForResponse((r) => r.url() === `${api}/ml/datasets` && r.request().method() === 'POST');
  await page.getByRole('button', { name: 'Preparar dataset humano validado', exact: true }).click();
  const prepared = await preparedResponse;
  // An empty local database is also legitimately unready; no seed is invented.
  if (prepared.status() === 409) {
    await expect(page.getByRole('alert')).toContainText('No existen correcciones');
    return;
  }
  expect(prepared.status()).toBe(200);
  const dataset = await prepared.json();
  const trainedResponse = page.waitForResponse((r) => r.url() === `${api}/ml/datasets/${dataset.datasetVersion}/train`);
  await page.getByRole('button', { name: `Entrenar ${dataset.datasetVersion.slice(0,12)}`, exact: true }).click();
  const trained = await trainedResponse;
  if (trained.status() === 409) {
    await expect(page.getByRole('alert')).toContainText('entrenamiento');
    return;
  }
  expect(trained.status()).toBe(200);
  const model = await trained.json();
  const evaluatedResponse = page.waitForResponse((r) => r.url() === `${api}/ml/models/${model.modelVersion}/evaluate`);
  await page.getByRole('button', { name: `Evaluar ${model.modelVersion.slice(0,12)}`, exact: true }).click();
  const evaluated = await evaluatedResponse;
  expect(evaluated.status()).toBe(200);
  const evaluation = await evaluated.json();
  expect(evaluation.result).toBe('INCONCLUSIVE');
  await expect(page.getByRole('heading', { name: `Evaluación ${evaluation.evaluationId}: INCONCLUSIVE`, exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: `Activar versión aceptada ${evaluation.evaluationId}`, exact: true })).toHaveCount(0);
});
