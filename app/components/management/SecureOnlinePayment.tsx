import { useEffect, useId, useState, type FormEvent } from 'react';
import { loadMercadoPago, type MercadoPagoClient } from '../../services/mercadoPagoSdk';

export interface TokenizedPayment {
  paymentMethod: 'CARD' | 'YAPE'; paymentMethodId: string; providerToken: string; payerEmail: string;
}

export function SecureOnlinePayment({ publicKey, amount, onPay }: {
  publicKey: string; amount: string; onPay: (payment: TokenizedPayment) => Promise<void>;
}) {
  const containerId = 'checkout-' + useId().replace(/:/g, '');
  const [method, setMethod] = useState<'CARD' | 'YAPE'>('CARD');
  const [client, setClient] = useState<MercadoPagoClient | null>(null);
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let cancelled = false;
    let controller: { unmount(): void } | undefined;
    loadMercadoPago().then(async (Constructor) => {
      if (cancelled) return;
      const sdk = new Constructor(publicKey, { locale: 'es-PE' });
      setClient(sdk);
      if (method !== 'CARD') return;
      const mounted = await sdk.bricks().create('cardPayment', containerId, {
        initialization: { amount: Number(amount) },
        callbacks: {
          onReady: () => undefined,
          onError: () => { if (!cancelled) setError('El formulario seguro del proveedor no está disponible.'); },
          onSubmit: async (data) => {
            // Only the tokenized allowlist reaches our API; never PAN, expiration or CVV.
            setBusy(true);
            try {
              await onPay({ paymentMethod: 'CARD', paymentMethodId: data.payment_method_id, providerToken: data.token, payerEmail: data.payer.email });
            } finally { if (!cancelled) setBusy(false); }
          },
        },
      });
      if (cancelled) mounted.unmount(); else controller = mounted;
    }).catch(() => { if (!cancelled) setError('No se pudo cargar el formulario seguro del proveedor.'); });
    return () => { cancelled = true; controller?.unmount(); };
  }, [publicKey, amount, containerId, method, onPay]);

  async function yape(event: FormEvent) {
    event.preventDefault();
    if (!client) return;
    setBusy(true); setError('');
    try {
      const token = await client.yape({ phoneNumber: phone, otp }).create();
      await onPay({ paymentMethod: 'YAPE', paymentMethodId: 'yape', providerToken: token.id, payerEmail: email });
    } catch { setError('No se pudo verificar el intento. Consulta su estado antes de volver a pagar.'); }
    finally { setPhone(''); setOtp(''); setBusy(false); }
  }
  return <article className="card">
    <h2>Checkout seguro de pruebas</h2><p>Modo sandbox. No habilita cobros productivos.</p>
    {error && <div role="alert" className="alert alert--error">{error}</div>}
    <label className="field"><span>Medio online</span><select value={method} disabled={busy} onChange={(event) => {
      setMethod(event.currentTarget.value as 'CARD' | 'YAPE'); setPhone(''); setOtp(''); setError('');
    }}><option value="CARD">Tarjeta mediante formulario del proveedor</option><option value="YAPE">Yape mediante token del proveedor</option></select></label>
    {method === 'CARD' ? <div id={containerId} /> : <form onSubmit={yape}><fieldset disabled={busy}>
      <legend>Tokenización Yape</legend>
      <label className="field"><span>Celular de Yape</span><input type="tel" pattern="[0-9]{9}" maxLength={9} required value={phone} onChange={(event) => setPhone(event.currentTarget.value)} autoComplete="off" /></label>
      <label className="field"><span>Código temporal de Yape</span><input type="password" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required value={otp} onChange={(event) => setOtp(event.currentTarget.value)} autoComplete="off" /></label>
      <label className="field"><span>Correo del pagador</span><input type="email" maxLength={100} required value={email} onChange={(event) => setEmail(event.currentTarget.value)} /></label>
      <button className="button button--primary" type="submit" disabled={!client}>Enviar intento con Yape</button>
    </fieldset></form>}
  </article>;
}
