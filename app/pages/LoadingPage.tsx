import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage, request } from '../services/apiClient';
import { LoadScene } from '../components/management/LoadScene';
import { ModelEvaluationPanel } from '../components/management/ModelEvaluationPanel';
import type { LoadOrder, PlacementInput, Truck } from '../types/loading';

const truckLabels = { truckCode: 'Código del vehículo', name: 'Nombre del vehículo', lengthCm: 'Largo interior (cm)', widthCm: 'Ancho interior (cm)', heightCm: 'Alto interior (cm)', loadCapacityKg: 'Capacidad del vehículo (kg)' };
export function LoadingPage() {
  const { user } = useAuth();
  const [orders, setOrders] = useState<LoadOrder[]>([]), [trucks, setTrucks] = useState<Truck[]>([]);
  const [selected, setSelected] = useState<LoadOrder | null>(null), [positions, setPositions] = useState<PlacementInput[]>([]);
  const [error, setError] = useState(''), [message, setMessage] = useState(''), [busy, setBusy] = useState(false);
  const [truckId, setTruckId] = useState(''), [driverId, setDriverId] = useState(''), [agencyId, setAgencyId] = useState(String(user?.agencyId ?? ''));
  const [shipmentId, setShipmentId] = useState(''), [context, setContext] = useState('');
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  const [flowMode, setFlowMode] = useState<'TRAINING' | 'RECOMMENDATION'>('TRAINING');
  const [truckForm, setTruckForm] = useState({ truckCode: '', name: '', lengthCm: '', widthCm: '', heightCm: '', loadCapacityKg: '' });
  const canRead = Boolean(user?.permissions.includes('LOAD_ORDERS_READ')), canWrite = Boolean(user?.permissions.includes('LOAD_ORDERS_MANAGE'));
  const canTrain = Boolean(user?.permissions.includes('LOAD_TRAIN')), canTruck = Boolean(user?.permissions.includes('TRUCKS_MANAGE'));
  useEffect(() => {
    let cancelled = false;
    if (canRead) Promise.all([request<LoadOrder[]>('/load-orders'), request<Truck[]>('/trucks')])
      .then(([o, t]) => { if (!cancelled) { setOrders(o); setTrucks(t); } })
      .catch((reason) => { if (!cancelled) setError(getApiErrorMessage(reason, 'No se pudo cargar la operación.')); });
    return () => { cancelled = true; };
  }, [canRead]);
  function select(order: LoadOrder) {
    setSelected(order); setError(''); setMessage('');
    setPositions(order.packages.map((pkg) => {
      const p = order.placements.find((p) => p.shipmentId === pkg.shipmentId);
      return { shipmentId: pkg.shipmentId, positionXCm: p?.positionXCm ?? '0', positionYCm: p?.positionYCm ?? '0',
        positionZCm: p?.positionZCm ?? '0', orientationCode: p?.orientationCode ?? 'LWH' };
    }));
  }
  async function perform(action: () => Promise<unknown>, success: string) {
    setBusy(true); setError(''); setMessage('');
    try {
      const result = await action(); setOrders(await request<LoadOrder[]>('/load-orders'));
      const currentId = result && typeof result === 'object' && 'loadOrderId' in result && typeof result.loadOrderId === 'number'
        ? result.loadOrderId : selected?.loadOrderId;
      if (currentId) select(await request<LoadOrder>(`/load-orders/${currentId}`));
      setTrucks(await request<Truck[]>('/trucks')); setMessage(success);
    } catch (reason) { setError(getApiErrorMessage(reason, 'No se pudo guardar la operación.')); }
    finally { setBusy(false); }
  }
  async function create(event: FormEvent) {
    event.preventDefault();
    await perform(async () => {
      const order = await request<LoadOrder>('/load-orders', { method: 'POST', body: JSON.stringify({
        requestKey, truckId: Number(truckId), driverUserId: Number(driverId), originAgencyId: Number(agencyId), flowMode,
      }) });
      select(order); setRequestKey(crypto.randomUUID()); return order;
    }, flowMode === 'TRAINING' ? 'Orden de entrenamiento creada.' : 'Orden de recomendación creada.');
  }
  return <section><h1>Carga y acomodo</h1><ModelEvaluationPanel />
    {error && <div role="alert" className="alert alert--error">{error}</div>}{message && <p role="status">{message}</p>}
    {canTruck && <article className="card"><h2>Registrar vehículo</h2><form onSubmit={(event) => { event.preventDefault(); void perform(() =>
      request('/trucks', { method: 'POST', body: JSON.stringify(truckForm) }), 'Vehículo registrado.'); }}>
      <fieldset disabled={busy}><div className="form-grid">{(Object.keys(truckForm) as (keyof typeof truckForm)[]).map((key) =>
        <label className="field" key={key}><span>{truckLabels[key]}</span>
          <input required value={truckForm[key]} type={['truckCode','name'].includes(key) ? 'text' : 'number'} min=".01" step=".01"
            onChange={(event) => { const value = event.currentTarget.value; setTruckForm((current) => ({ ...current, [key]: value })); }} /></label>)}</div>
      <button className="button button--primary">Registrar vehículo</button></fieldset></form></article>}
    {canWrite && <article className="card"><h2>Nueva orden</h2><p>Asigna una identidad DRIVER activa de la misma agencia, sin acceso a la aplicación.</p>
      <form onSubmit={create}><fieldset disabled={busy}><div className="form-grid">
        <label className="field"><span>Vehículo para carga</span><select required value={truckId} onChange={(event) => setTruckId(event.currentTarget.value)}>
          <option value="">Seleccionar</option>{trucks.filter((t) => t.status === 'ACTIVO').map((t) => <option key={t.truckId} value={t.truckId}>{t.truckCode} · {t.name}</option>)}</select></label>
        <label className="field"><span>ID de conductor DRIVER</span><input type="number" min="1" required value={driverId} onChange={(event) => setDriverId(event.currentTarget.value)} /></label>
        <label className="field"><span>ID de agencia de origen para carga</span><input type="number" min="1" required readOnly={!user?.roles.includes('ADMIN')} value={agencyId} onChange={(event) => setAgencyId(event.currentTarget.value)} /></label>
        <label className="field"><span>Modo de acomodo</span><select value={flowMode} onChange={(event) => { setFlowMode(event.currentTarget.value as typeof flowMode); setRequestKey(crypto.randomUUID()); }}>
          <option value="TRAINING">Entrenamiento humano</option><option value="RECOMMENDATION">Recomendación de modelo aceptado (solo lectura)</option></select></label>
      </div><button className="button button--primary">{flowMode === 'TRAINING' ? 'Crear orden de entrenamiento' : 'Crear orden de recomendación'}</button></fieldset></form></article>}
    {canRead && <article className="card"><h2>Órdenes autorizadas</h2>{orders.map((o) =>
      <p key={o.loadOrderId}>{o.loadOrderCode} · {o.status} <button className="button button--secondary" type="button" disabled={busy} onClick={() => select(o)}>Abrir orden {o.loadOrderCode}</button></p>)}</article>}
    {selected && <article className="card"><h2>{selected.loadOrderCode} · {selected.status}</h2><LoadScene order={selected} />
      {canWrite && selected.status === 'PLANNED' && <form onSubmit={(event) => { event.preventDefault(); void perform(() =>
        request(`/load-orders/${selected.loadOrderId}/shipments`, { method: 'POST', body: JSON.stringify({ shipmentId: Number(shipmentId) }) }), 'Paquete asociado.'); }}>
        <label className="field"><span>ID de envío para carga</span><input required min="1" type="number" value={shipmentId} onChange={(event) => setShipmentId(event.currentTarget.value)} /></label>
        <button className="button button--secondary" disabled={busy}>Asociar paquete apto</button></form>}
      {canTrain && selected.status === 'PLANNED' && selected.flowMode === 'TRAINING' && <form onSubmit={(event) => { event.preventDefault(); void perform(() =>
        request(`/load-orders/${selected.loadOrderId}/training-placements`, { method: 'PUT', body: JSON.stringify({ expectedRevision: selected.currentRevision, correctionContext: context, placements: positions }) }), 'Acomodo validado y etiquetado.'); }}>
        <fieldset disabled={busy}><legend>Correcciones humanas de entrenamiento</legend>
          {positions.map((p, index) => <div key={p.shipmentId}><h3>Paquete {p.shipmentId}</h3><div className="form-grid">
            {(['positionXCm','positionYCm','positionZCm'] as const).map((key) => <label className="field" key={key}><span>{key} paquete {p.shipmentId}</span>
              <input type="number" min="0" step=".01" required value={p[key]} onChange={(event) => {
                const value = event.currentTarget.value; setPositions((current) => current.map((entry, i) => i === index ? { ...entry, [key]: value } : entry));
              }} /></label>)}
            <label className="field"><span>Orientación paquete {p.shipmentId}</span><select value={p.orientationCode} onChange={(event) => {
              const value = event.currentTarget.value; setPositions((current) => current.map((entry, i) => i === index ? { ...entry, orientationCode: value } : entry));
            }}>{['LWH','WLH','LHW','HLW','WHL','HWL'].map((code) => <option key={code}>{code}</option>)}</select></label>
          </div></div>)}
          <label className="field"><span>Contexto de corrección sin datos personales</span><input required minLength={3} maxLength={255} value={context} onChange={(event) => setContext(event.currentTarget.value)} /></label>
          <button className="button button--primary" disabled={!positions.length}>Validar y guardar entrenamiento</button>
        </fieldset></form>}
      {canWrite && ['PLANNED','LOADING','DEPARTED'].includes(selected.status) && <button className="button button--primary" disabled={busy} type="button" onClick={() => {
        const action = selected.status === 'PLANNED' ? 'confirm' : selected.status === 'LOADING' ? 'depart' : 'complete';
        void perform(() => request(`/load-orders/${selected.loadOrderId}/actions/${action}`, { method: 'POST', body: JSON.stringify({ expectedRevision: selected.currentRevision }) }), 'Estado de carga actualizado.');
      }}>{selected.status === 'PLANNED' ? 'Confirmar acomodo y bloquear edición' : selected.status === 'LOADING' ? 'Registrar salida del vehículo' : 'Completar viaje recibido'}</button>}
      {selected.flowMode === 'RECOMMENDATION' && <><p>Recomendación operativa de solo lectura; requiere modelo aceptado.</p>
        {canWrite && selected.status === 'PLANNED' && <button type="button" className="button button--secondary" disabled={busy} onClick={() => { void perform(() =>
          request(`/load-orders/${selected.loadOrderId}/recommend`, { method: 'POST', body: JSON.stringify({ expectedRevision: selected.currentRevision }) }), 'Recomendación físicamente validada.'); }}>Solicitar recomendación aceptada</button>}</>}
    </article>}
  </section>;
}
