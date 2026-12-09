import { expect, test } from '@playwright/test';

test('checkout tokenizado simulado nunca envía PAN, CVV ni importe del navegador', async ({ page }) => {
  await page.route('**/api/v1/auth/refresh', (route) => route.fulfill({ status: 401, json: {} }));
  await page.route('**/api/v1/public/payment-options', (route) => route.fulfill({ json: { enabled: true, publicKey: 'TEST-synthetic-public-key', mode: 'SANDBOX' } }));
  await page.route('**/api/v1/public/payment-context', (route) => route.fulfill({ json: { amount: '43.66', currency: 'PEN', canPay: true, pendingRequestKey: null } }));
  await page.route('https://sdk.mercadopago.com/js/v2', (route) => route.fulfill({ contentType: 'application/javascript', body: `
    window.MercadoPago = class {
      bricks() { return { create: async (kind, id, options) => {
        const button = document.createElement('button');
        button.textContent = 'Enviar token sintético';
        button.onclick = () => options.callbacks.onSubmit({
          token: 'synthetic-token', payment_method_id: 'visa', payer: { email: 'synthetic@example.invalid' },
          card_number: 'must-not-reach-api', security_code: 'must-not-reach-api'
        });
        document.getElementById(id).appendChild(button);
        return { unmount() { button.remove(); } };
      }}; }
    };
  ` }));
  await page.route('**/api/v1/public/payments', (route) => {
    const input = route.request().postDataJSON();
    expect(input).not.toHaveProperty('amount');
    expect(input).not.toHaveProperty('card_number');
    expect(input).not.toHaveProperty('security_code');
    expect(input.providerToken).toBe('synthetic-token');
    return route.fulfill({ json: { requestKey: input.requestKey, paymentStatus: 'APPROVED', amount: '43.66', currency: 'PEN', shipmentCode: 'L000000001' } });
  });
  await page.goto('/pagar?codigo=P00000000000001');
  await page.getByLabel('Documento del remitente', { exact: true }).fill('00000001');
  await page.getByRole('button', { name: 'Verificar solicitud de pago' }).click();
  await page.getByRole('button', { name: 'Enviar token sintético' }).click();
  await expect(page.getByText('APPROVED', { exact: true })).toBeVisible();
  await expect(page.getByText('Código de envío: L000000001')).toBeVisible();
});
