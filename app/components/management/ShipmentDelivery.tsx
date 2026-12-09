import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../../context/AuthContext';
import { ApiError, getApiErrorMessage, request, requestBlob } from '../../services/apiClient';
import type { Shipment } from '../../types/shipments';

interface Delivery { deliveryId: number; receiverType: string; receiverName: string; deliveredAt: string }
export function ShipmentDelivery({ shipment, onChange }: { shipment: Shipment; onChange: () => void }) {
  const { user } = useAuth();
  const [busy, setBusy] = useState(false), [error, setError] = useState('');
  const [evidence, setEvidence] = useState<Delivery | null>(null);
  const [dni, setDni] = useState(''), [name, setName] = useState(''), [phone, setPhone] = useState(''), [pin, setPin] = useState('');
  const canRead = Boolean(user?.permissions.includes('SHIPMENTS_READ'));
  const canDeliver = Boolean(user?.permissions.includes('DELIVERIES_CREATE') && (user.roles.includes('ADMIN') || user.agencyId === shipment.destinationAgencyId));
  useEffect(() => {
    let cancelled = false;
    if (canRead && shipment.shipmentStatus === 'ENTREGADA') request<Delivery>(`/shipments/${shipment.shipmentId}/delivery`)
      .then((value) => { if (!cancelled) setEvidence(value); })
      .catch((reason) => { if (!cancelled && !(reason instanceof ApiError && reason.status === 404)) setError(getApiErrorMessage(reason, 'No se pudo consultar la evidencia.')); });
    return () => { cancelled = true; };
  }, [canRead, shipment.shipmentId, shipment.shipmentStatus]);
  async function arrive() {
    setBusy(true); setError('');
    try { await request(`/shipments/${shipment.shipmentId}/arrive`, { method: 'POST' }); onChange(); }
    catch (reason) { setError(getApiErrorMessage(reason, 'No se pudo recibir el envío.')); }
    finally { setBusy(false); }
  }
  async function deliver(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    try {
      setEvidence(await request<Delivery>(`/shipments/${shipment.shipmentId}/delivery`, { method: 'POST', body: JSON.stringify({
        shipmentCode: shipment.shipmentCode, receiverDni: dni, fullName: name, phone, deliveryPin: pin,
      }) }));
      setPin(''); onChange();
    } catch (reason) { setError(getApiErrorMessage(reason, 'No se pudo validar la entrega.')); }
    finally { setBusy(false); }
  }
  async function label() {
    setBusy(true); setError('');
    try {
      const blob = await requestBlob(`/shipments/${shipment.shipmentId}/label`), url = URL.createObjectURL(blob);
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = `etiqueta-${shipment.shipmentCode}.svg`; anchor.click(); URL.revokeObjectURL(url);
    } catch (reason) { setError(getApiErrorMessage(reason, 'No se pudo generar la etiqueta.')); }
    finally { setBusy(false); }
  }
  return <article className="card"><h2>Recepción y entrega</h2>
    {error && <div role="alert">{error}</div>}
    {canRead && shipment.shipmentCode && <button className="button button--secondary" disabled={busy} type="button" onClick={() => { void label(); }}>Descargar etiqueta QR</button>}
    {canDeliver && shipment.shipmentStatus === 'EN_TRANSITO' && <button className="button button--primary" disabled={busy} type="button" onClick={() => { void arrive(); }}>Recibir en destino</button>}
    {canDeliver && shipment.shipmentStatus === 'EN_DESTINO' && <form onSubmit={deliver}><fieldset disabled={busy}><legend>Validación presencial del receptor</legend>
      <p>Destinatario: el DNI debe corresponder al destinatario y el teléfono al guardado en este envío, aunque su contacto actual haya cambiado. Un tercero autorizado presenta su DNI, nombre, teléfono y la clave recibida. Registra primero el cobro.</p>
      <label className="field"><span>DNI de quien recoge</span><input required pattern="[0-9]{8}" value={dni} onChange={(event) => setDni(event.currentTarget.value)} /></label>
      <label className="field"><span>Nombre de quien recoge</span><input required maxLength={100} value={name} onChange={(event) => setName(event.currentTarget.value)} /></label>
      <label className="field"><span>Teléfono de quien recoge</span><input required maxLength={15} value={phone} onChange={(event) => setPhone(event.currentTarget.value)} /></label>
      <label className="field"><span>Clave para confirmar entrega</span><input type="password" required pattern="[0-9]{4}" maxLength={4} autoComplete="off" value={pin} onChange={(event) => setPin(event.currentTarget.value)} /></label>
      <button className="button button--primary">Confirmar entrega validada</button>
    </fieldset></form>}
    {evidence && <p role="status">Entrega confirmada: {evidence.receiverName} · {evidence.receiverType} · {new Date(evidence.deliveredAt).toLocaleString()}</p>}
  </article>;
}
