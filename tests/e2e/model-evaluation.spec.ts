import { expect, test } from '@playwright/test';
import { mockIdentityApi } from './support/mockIdentityApi';

test('muestra comparación ML y no permite certificar ni activar un benchmark sintético', async ({ page }) => {
  await mockIdentityApi(page, { permissions: ['LOAD_ORDERS_READ', 'ML_READ', 'ML_MANAGE'] });
  const datasetVersion = `ds1-${'a'.repeat(64)}`;
  const modelVersion = `ml2-${'b'.repeat(64)}`;
  let imported = false;
  await page.route('**/api/v1/ml/**', async (route) => {
    if (route.request().url().endsWith('/benchmarks')) {
      expect(route.request().postDataJSON()).toMatchObject({ source: 'SYNTHETIC', protocol: 'offered-cargo-manual-v1' });
      imported = true;
      await route.fulfill({ json: { datasetVersion } });
      return;
    }
    await route.fulfill({ json: {
      datasets: imported ? [{ datasetVersion, groupCount: 200, trainingGroups: 140, validationGroups: 30, testingGroups: 30, representativeReviewed: false, source: 'SYNTHETIC' }] : [],
      models: imported ? [{ modelVersion, datasetVersion, algorithm: 'supervised-cart-packing-v2' }] : [],
      evaluations: imported ? [{ evaluationId: 1, modelVersion, evaluatedGroupCount: 30, result: 'INCONCLUSIVE', metrics: {
        fit_ratio: 1, physical_violations: 0, relative_volume_improvement: 0, replacement_eligible: false,
        comparisons: {
          model: { packagesPlaced: 150, usedVolumeCm3: 150000, physicalViolations: 0, wallSeconds: .1 },
          previous_neighbors: { packagesPlaced: 150, usedVolumeCm3: 150000, physicalViolations: 0, wallSeconds: .2 },
        },
      } }] : [],
    } });
  });
  await page.route('**/api/v1/load-orders', (route) => route.fulfill({ json: [] }));
  await page.route('**/api/v1/trucks', (route) => route.fulfill({ json: [] }));
  await page.goto('/login');
  await page.getByLabel('Usuario', { exact: true }).fill('operator');
  await page.getByLabel('Contraseña', { exact: true }).fill('password-for-e2e');
  await page.getByRole('button', { name: 'Ingresar', exact: true }).click();
  await page.getByRole('button', { name: /^Carga y acomodo/ }).click();
  await page.getByLabel('Benchmark anonimizado (JSON)').setInputFiles({
    name: 'synthetic-benchmark.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({ source: 'SYNTHETIC', protocol: 'offered-cargo-manual-v1', groups: [] })),
  });
  await expect(page.getByRole('table')).toContainText('ML entrenado');
  await expect(page.getByText('Esta evaluación no autoriza retirar el motor anterior', { exact: false })).toBeVisible();
  await page.getByLabel('Revisión metodológica sin datos personales').fill('Esta fixture sintética verifica el bloqueo, no representatividad real.');
  await page.getByLabel('He revisado la representatividad real del conjunto y documentado el criterio.').check();
  await expect(page.getByRole('button', { name: /^Registrar revisión/ })).toBeDisabled();
  await expect(page.getByRole('button', { name: /^Activar versión aceptada/ })).toHaveCount(0);
});
