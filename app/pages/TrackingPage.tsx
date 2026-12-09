import { useState, type FormEvent } from 'react';
import { getApiErrorMessage, requestPublic } from '../services/apiClient';

interface Tracking { shipmentCode: string; origin: string; destination: string; shipmentStatus: string; receiverName: string }
export function TrackingPage() {
  const [code, setCode] = useState(() => new URLSearchParams(location.search).get('codigo') ?? '');
  const [result, setResult] = useState<Tracking | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function search(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError(''); setResult(null);
    try { setResult(await requestPublic<Tracking>(`/public/tracking/${encodeURIComponent(code.trim().toUpperCase())}`)); }
    catch (reason) { setError(getApiErrorMessage(reason, 'No se pudo consultar el envío.')); }
    finally { setBusy(false); }
  }
  return <section><h1>Rastrea tu envío</h1><form onSubmit={search}>
    <label className="field"><span>Código de envío</span><input required pattern="L[0-9]{9,14}" value={code} onChange={(event) => { setCode(event.currentTarget.value.toUpperCase()); setResult(null); }} /></label>
    <button className="button button--primary" disabled={busy}>Consultar tracking</button>
  </form>{error && <div role="alert">{error}</div>}
    {result && <article className="card" role="status"><h2>{result.shipmentCode}</h2><p>{result.origin} → {result.destination}</p>
      <p>Estado: {result.shipmentStatus}</p><p>Destinatario: {result.receiverName}</p></article>}
    <p><a href={`/reclamos${result?`?codigo=${encodeURIComponent(result.shipmentCode)}`:''}`}>Registrar o consultar un reclamo</a></p>
  </section>;
}
