import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getApiErrorMessage, request } from '../../services/apiClient';

interface Dataset { datasetVersion: string; groupCount: number; trainingGroups: number; validationGroups: number; testingGroups: number; representativeReviewed: boolean }
interface Model { modelVersion: string; datasetVersion: string }
interface Evaluation { evaluationId: number; modelVersion: string; evaluatedGroupCount: number; result: string; metrics: Record<string, number> }
interface Status { datasets: Dataset[]; models: Model[]; evaluations: Evaluation[] }
export function ModelEvaluationPanel() {
  const { user } = useAuth();
  const canRead = Boolean(user?.permissions.includes('ML_READ')), canManage = Boolean(user?.permissions.includes('ML_MANAGE'));
  const [status, setStatus] = useState<Status>({ datasets: [], models: [], evaluations: [] });
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [message, setMessage] = useState('');
  const [note, setNote] = useState(''), [reviewed, setReviewed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    if (canRead) request<Status>('/ml/status').then((value) => { if (!cancelled) setStatus(value); })
      .catch((reason) => { if (!cancelled) setError(getApiErrorMessage(reason, 'No se pudo consultar el modelo.')); });
    return () => { cancelled = true; };
  }, [canRead]);
  async function run(path: string, body?: unknown) {
    setBusy(true); setError(''); setMessage('');
    try {
      await request(path, { method: 'POST', ...(body ? { body: JSON.stringify(body) } : {}) });
      setStatus(await request<Status>('/ml/status')); setMessage('Operación del modelo registrada. Solo una evaluación aceptada habilita recomendaciones.');
    } catch (reason) { setError(getApiErrorMessage(reason, 'No se pudo completar la operación del modelo.')); }
    finally { setBusy(false); }
  }
  if (!canRead) return null;
  return <article className="card"><h2>Entrenamiento y evaluación</h2>
    <p>Separación por órdenes: 70 % entrenamiento, 15 % validación y 15 % prueba. Se requieren al menos 30 órdenes de prueba representativas, cero violaciones, ≥95 % de paquetes frente al manual y ≥15 % de mejora de volumen. No se fabrican métricas ni aceptación.</p>
    {error && <div role="alert">{error}</div>}{message && <p role="status">{message}</p>}
    {canManage && <button className="button button--secondary" disabled={busy} type="button" onClick={() => { void run('/ml/datasets'); }}>Preparar dataset humano validado</button>}
    {canManage && <><label className="field"><span>Revisión metodológica sin datos personales</span><textarea minLength={30} maxLength={500} value={note} onChange={(event) => setNote(event.currentTarget.value)} /></label>
      <label><input type="checkbox" checked={reviewed} onChange={(event) => setReviewed(event.currentTarget.checked)} />He revisado la representatividad real del conjunto y documentado el criterio.</label></>}
    {!status.datasets.length && <p>No hay conjuntos preparados. Las pruebas sintéticas no acreditan representatividad.</p>}
    {status.datasets.map((d) => <section key={d.datasetVersion}><h3>{d.datasetVersion.slice(0,20)}</h3>
      <p>{d.groupCount} órdenes · {d.trainingGroups}/{d.validationGroups}/{d.testingGroups} · Revisión representativa: {d.representativeReviewed ? 'registrada' : 'pendiente'}</p>
      {canManage && <><button className="button button--secondary" disabled={busy || !reviewed || note.trim().length < 30} type="button" onClick={() => { void run(`/ml/datasets/${d.datasetVersion}/review`, { representativenessConfirmed: reviewed, methodologyNote: note }); }}>Registrar revisión {d.datasetVersion.slice(0,12)}</button>
        <button className="button button--secondary" disabled={busy} type="button" onClick={() => { void run(`/ml/datasets/${d.datasetVersion}/train`); }}>Entrenar {d.datasetVersion.slice(0,12)}</button></>}
    </section>)}
    {status.models.map((m) => <p key={m.modelVersion}>Modelo {m.modelVersion.slice(0,20)} {canManage && <button className="button button--secondary" type="button" disabled={busy}
      onClick={() => { void run(`/ml/models/${m.modelVersion}/evaluate`); }}>Evaluar {m.modelVersion.slice(0,12)}</button>}</p>)}
    {status.evaluations.map((e) => <section key={e.evaluationId}><h3>Evaluación {e.evaluationId}: {e.result}</h3>
      <p>{e.evaluatedGroupCount} órdenes · fit {e.metrics.fit_ratio.toFixed(3)} · violaciones {e.metrics.physical_violations} · mejora {(e.metrics.relative_volume_improvement * 100).toFixed(2)} %</p>
      {canManage && e.result === 'ACCEPTED' && <button className="button button--primary" type="button" disabled={busy} onClick={() => { void run(`/ml/evaluations/${e.evaluationId}/activate`); }}>Activar versión aceptada {e.evaluationId}</button>}
    </section>)}
  </article>;
}
