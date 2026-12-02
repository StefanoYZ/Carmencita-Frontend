import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { SecureOnlinePayment, type TokenizedPayment } from '../components/management/SecureOnlinePayment';
import { getApiErrorMessage } from '../services/apiClient';
import { getPaymentContext, getPaymentOptions, refreshPaymentStatus, submitOnlinePayment } from '../services/paymentsService';
import type { DocumentType } from '../types/clients';
import type { PaymentContext, PaymentLookup, PublicPaymentResult } from '../types/payments';

export function PublicPaymentPage() {
  const [lookup, setLookup] = useState<PaymentLookup>({
    preRegistrationCode: new URLSearchParams(window.location.search).get('codigo') ?? '',
    senderDocument: { documentType: 'DNI', documentNumber: '' },
  });
  const [verified, setVerified] = useState<PaymentLookup | null>(null);
  const [context, setContext] = useState<PaymentContext | null>(null);
  const [options, setOptions] = useState<{ enabled: boolean; publicKey: string | null } | null>(null);
  const [requestKey, setRequestKey] = useState<string>(() => crypto.randomUUID());
  const [result, setResult] = useState<PublicPaymentResult | null>(null);
  const [uncertain, setUncertain] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let cancelled = false;
    getPaymentOptions().then((value) => { if (!cancelled) setOptions(value); })
      .catch(() => { if (!cancelled) setOptions({ enabled: false, publicKey: null }); });
    return () => { cancelled = true; };
  }, []);

  const applyResult = useCallback((value: PublicPaymentResult) => {
    setResult(value); setUncertain(false);
    setContext((current) => current ? {
      ...current, canPay: value.paymentStatus === 'REJECTED',
      pendingRequestKey: value.paymentStatus === 'PENDING' ? value.requestKey : null,
    } : current);
  }, []);

  const onPay = useCallback(async (payment: TokenizedPayment) => {
    if (!verified) return;
    setBusy(true); setError('');
    try {
      applyResult(await submitOnlinePayment({ ...verified, ...payment, requestKey }));
    } catch (reason) {
      setError(getApiErrorMessage(reason, 'No se pudo verificar el intento.'));
      // Preserve the idempotency key even if the network result is unknown.
      setUncertain(true);
      throw new Error('El intento requiere consulta de estado.');
    } finally { setBusy(false); }
  }, [verified, requestKey, applyResult]);

  async function verify(event: FormEvent) {
    event.preventDefault();
    setBusy(true); setError('');
    try {
      const value = await getPaymentContext(lookup);
      setContext(value); setVerified(lookup); setResult(null); setUncertain(false); setRequestKey(value.pendingRequestKey ?? crypto.randomUUID());
    } catch (reason) { setError(getApiErrorMessage(reason, 'No se encontró la solicitud autorizada.')); }
    finally { setBusy(false); }
  }
  async function refresh() {
    if (!verified) return;
    setBusy(true); setError('');
    try { applyResult(await refreshPaymentStatus({ ...verified, requestKey })); }
    catch (reason) { setError(getApiErrorMessage(reason, 'El intento sigue pendiente de verificación.')); }
    finally { setBusy(false); }
  }
  return <section className="management-section">
    <h1>Pago online del envío</h1>
    {error && <div role="alert" className="alert alert--error">{error}</div>}
    {options && !options.enabled && <div role="status" className="alert alert--info">El proveedor online no está habilitado en este entorno. Puedes completar el cobro en agencia. No se simulan aprobaciones.</div>}
    <form className="card" onSubmit={verify}><fieldset disabled={busy || Boolean(verified)}>
      <legend>Verificar solicitud del remitente</legend>
      <label className="field"><span>Código de pre-registro</span><input required pattern="P[A-F0-9]{14}" maxLength={15} value={lookup.preRegistrationCode}
        onChange={(event) => { const preRegistrationCode = event.currentTarget.value; setLookup((current) => ({ ...current, preRegistrationCode })); }} /></label>
      <label className="field"><span>Tipo de documento del pagador</span><select value={lookup.senderDocument.documentType}
        onChange={(event) => { const documentType = event.currentTarget.value as DocumentType; setLookup((current) => ({ ...current, senderDocument: { documentType, documentNumber: '' } })); }}>
        {['DNI', 'RUC', 'CE', 'PASAPORTE'].map((kind) => <option key={kind}>{kind}</option>)}
      </select></label>
      <label className="field"><span>Documento del remitente</span><input required maxLength={20} value={lookup.senderDocument.documentNumber}
        onChange={(event) => { const documentNumber = event.currentTarget.value; setLookup((current) => ({ ...current, senderDocument: { ...current.senderDocument, documentNumber } })); }} /></label>
      <button className="button button--secondary" type="submit">Verificar solicitud de pago</button>
    </fieldset></form>
    {context && <p>Importe del servidor: S/ {Number(context.amount).toFixed(2)} · PEN</p>}
    {result && <article className="card"><h2>Resultado del intento</h2><p>{result.paymentStatus}</p>
      {result.shipmentCode && <p>Código de envío: {result.shipmentCode}</p>}
      {result.paymentStatus === 'REJECTED' && <button className="button button--secondary" type="button" disabled={busy} onClick={() => { setResult(null); setRequestKey(crypto.randomUUID()); }}>Preparar otro intento</button>}
    </article>}
    {uncertain && <p>El resultado no está verificado. No se afirma que el cobro haya sido aprobado o rechazado; consulta el intento antes de repetir.</p>}
    {(uncertain || result?.paymentStatus === 'PENDING' || (!result && context?.pendingRequestKey)) && <button className="button button--secondary" type="button" disabled={busy} onClick={() => { void refresh(); }}>Consultar resultado pendiente</button>}
    {context && !context.canPay && !context.pendingRequestKey && !result && <p>Esta solicitud no admite un pago online pendiente en origen.</p>}
    {options?.enabled && options.publicKey && verified && context?.canPay && !result && !uncertain && <SecureOnlinePayment publicKey={options.publicKey} amount={context.amount} onPay={onPay} />}
    <p><a href="/pre-registro">Pre-registrar otro envío</a> · <a href="/cotizar">Cotización</a></p>
  </section>;
}
