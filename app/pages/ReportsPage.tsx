import { useState, type FormEvent } from 'react';
import { getApiErrorMessage, requestBlob } from '../services/apiClient';

export function ReportsPage() {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' });
  const [from, setFrom] = useState(today), [to, setTo] = useState(today), [status, setStatus] = useState(''), [code, setCode] = useState('');
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  async function download(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      const query = new URLSearchParams({ fromDate: from, toDate: to });
      if (status) query.set('status',status); if (code.trim()) query.set('code',code.trim().toUpperCase());
      const blob = await requestBlob(`/reports/operational.csv?${query}`), url = URL.createObjectURL(blob);
      const anchor = document.createElement('a'); anchor.href=url; anchor.download=`operaciones-${from}-${to}.csv`; anchor.click(); URL.revokeObjectURL(url);
    } catch (reason) { setError(getApiErrorMessage(reason,'No se pudo exportar el reporte.')); }
    finally { setBusy(false); }
  }
  return <section><h1>Reportes operativos</h1><p>CSV autorizado, hasta 31 días y 10 000 filas. No incluye documentos, nombres ni teléfonos de clientes. Totales históricos, sin recalcular tarifas.</p>
    {error && <div role="alert">{error}</div>}<form onSubmit={download}><fieldset disabled={busy}><div className="form-grid">
      <label className="field"><span>Reporte desde</span><input type="date" required value={from} onChange={(event)=>setFrom(event.currentTarget.value)} /></label>
      <label className="field"><span>Reporte hasta</span><input type="date" required value={to} onChange={(event)=>setTo(event.currentTarget.value)} /></label>
      <label className="field"><span>Estado para reporte</span><select value={status} onChange={(event)=>setStatus(event.currentTarget.value)}>
        <option value="">Todos</option>{['PRE_REGISTRADA','REGISTRADA','EN_PREPARACION','EN_TRANSITO','EN_DESTINO','ENTREGADA','ANULADA'].map((s)=><option key={s}>{s}</option>)}</select></label>
      <label className="field"><span>Código exacto para reporte</span><input value={code} onChange={(event)=>setCode(event.currentTarget.value)} /></label>
    </div><button className="button button--primary">Descargar reporte CSV</button></fieldset></form>
  </section>;
}
