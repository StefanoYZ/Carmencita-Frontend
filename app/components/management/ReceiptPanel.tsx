import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { ApiError, getApiErrorMessage, request, requestBlob } from '../../services/apiClient';

interface Receipt {
  receiptId: number; receiptStatus: string; receiptType: string; series: string | null;
  number: number | null; providerMessage: string | null; files: string[]; environment: 'BETA';
}
export function ReceiptPanel({ paymentId }: { paymentId: number }) {
  const { user } = useAuth();
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [type, setType] = useState('BOLETA');
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const canRead = Boolean(user?.permissions.includes('RECEIPTS_READ'));
  const canIssue = Boolean(user?.permissions.includes('RECEIPTS_ISSUE'));
  useEffect(() => {
    if (!canRead) return;
    let cancelled = false;
    request<Receipt>(`/payments/${paymentId}/receipt`).then((value) => { if (!cancelled) setReceipt(value); })
      .catch((reason) => { if (!cancelled && !(reason instanceof ApiError && reason.status === 404)) setError(getApiErrorMessage(reason, 'No se pudo consultar el comprobante.')); });
    return () => { cancelled = true; };
  }, [paymentId, canRead]);
  async function issue() {
    setBusy(true); setError('');
    try {
      setReceipt(await request<Receipt>(`/payments/${paymentId}/receipt`, { method: 'POST', body: JSON.stringify({ receiptType: receipt?.receiptType ?? type, requestKey }) }));
    } catch (reason) {
      setError(getApiErrorMessage(reason, 'No se pudo verificar la emisión.'));
      if (canRead) {
        const current = await request<Receipt>(`/payments/${paymentId}/receipt`).catch(() => null);
        setReceipt(current);
      }
    } finally { setBusy(false); }
  }
  async function download(kind: string) {
    if (!receipt) return;
    setBusy(true); setError('');
    try {
      const blob = await requestBlob(`/receipts/${receipt.receiptId}/files/${kind}`);
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url; anchor.download = `comprobante-${receipt.receiptId}.${kind === 'cdr' ? 'zip' : kind}`;
      anchor.click(); URL.revokeObjectURL(url);
    } catch (reason) { setError(getApiErrorMessage(reason, 'No se pudo descargar el archivo autorizado.')); }
    finally { setBusy(false); }
  }
  if (!canRead && !canIssue) return null;
  return <section><h3>Comprobante del pago {paymentId}</h3>
    <p>Entorno beta: no representa emisión tributaria productiva.</p>
    {error && <div role="alert" className="alert alert--error">{error}</div>}
    {receipt && <p>{receipt.receiptType} · {receipt.receiptStatus} · {receipt.series ?? ''} {receipt.number ?? ''} · {receipt.providerMessage}</p>}
    {canIssue && receipt?.receiptStatus !== 'ISSUED' && <>
      {!receipt && <label className="field"><span>Tipo de comprobante</span><select disabled={busy} value={type} onChange={(event) => setType(event.currentTarget.value)}>
        <option value="BOLETA">Boleta</option><option value="FACTURA">Factura (RUC del pagador)</option>
      </select></label>}
      <button className="button button--secondary" type="button" disabled={busy} onClick={() => { void issue(); }}>Solicitar comprobante beta</button>
      {receipt && <button className="button button--secondary" type="button" disabled={busy} onClick={() => { setRequestKey(crypto.randomUUID()); setError('Nueva solicitud preparada; se conservará el mismo documento fiscal.'); }}>Preparar reintento del comprobante</button>}
    </>}
    {canRead && receipt?.files.map((kind) => <button className="button button--secondary" type="button" key={kind} disabled={busy} onClick={() => { void download(kind); }}>Descargar {kind.toUpperCase()}</button>)}
  </section>;
}
