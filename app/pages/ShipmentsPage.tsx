import { useEffect, useState, type FormEvent } from 'react';
import { ClientPicker } from '../components/management/ClientPicker';
import { ShipmentCargoFields } from '../components/management/ShipmentCargoFields';
import { CollectionFields } from '../components/management/CollectionFields';
import { ShipmentPayments } from '../components/management/ShipmentPayments';
import { ShipmentDelivery } from '../components/management/ShipmentDelivery';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../services/apiClient';
import { quoteDestinations } from '../services/quotesService';
import { admitShipment, cancelShipment, getShipment, listShipments, registerCashOnDelivery, updateShipment } from '../services/shipmentsService';
import { registerPrepaidShipment } from '../services/paymentsService';
import type { PaymentMethod } from '../types/payments';
import type { Destination } from '../types/clients';
import { cargoOf, emptyShipmentCargo, type Shipment, type ShipmentCargo } from '../types/shipments';

export function ShipmentsPage() {
  const { user } = useAuth();
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [selected, setSelected] = useState<Shipment | null>(null);
  const [cargo, setCargo] = useState<ShipmentCargo>({ ...emptyShipmentCargo, originAgencyId: user?.agencyId ?? 0 });
  const [senderClientId, setSenderClientId] = useState(0);
  const [receiverClientId, setReceiverClientId] = useState(0);
  const [deliveryPin, setDeliveryPin] = useState('');
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  const [collectionMode, setCollectionMode] = useState<'ORIGIN' | 'DESTINATION'>('DESTINATION');
  const [paymentKey, setPaymentKey] = useState(() => crypto.randomUUID());
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('CASH');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentConfirmed, setPaymentConfirmed] = useState(false);
  const [offset, setOffset] = useState(0);
  const [revision, setRevision] = useState(0);
  const [reason, setReason] = useState<'ANULADO_SECRETARIA' | 'ANULADO_AGENCIA_INACTIVA'>('ANULADO_SECRETARIA');
  const [declinesChange, setDeclinesChange] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const canRead = Boolean(user?.permissions.includes('SHIPMENTS_READ'));
  const canCreate = Boolean(user?.permissions.includes('SHIPMENTS_CREATE'));
  const canUpdate = Boolean(user?.permissions.includes('SHIPMENTS_UPDATE'));
  const canCancel = Boolean(user?.permissions.includes('SHIPMENTS_CANCEL'));
  const canCollect = Boolean(user?.permissions.includes('PAYMENTS_CREATE'));
  const canReadPayments = Boolean(user?.permissions.includes('PAYMENTS_READ'));
  const canWriteSelected = !selected || user?.roles.includes('ADMIN') || selected.originAgencyId === user?.agencyId;
  const editable = !selected || (['PRE_REGISTRADA', 'REGISTRADA'].includes(selected.shipmentStatus) && !selected.priceLocked && canWriteSelected);
  useEffect(() => {
    if (!canRead) return;
    let cancelled = false;
    listShipments(offset).then((items) => { if (!cancelled) setShipments(items); })
      .catch((reason) => { if (!cancelled) setError(getApiErrorMessage(reason, 'No se pudieron cargar los envíos.')); });
    return () => { cancelled = true; };
  }, [canRead, offset, revision]);
  useEffect(() => {
    let cancelled = false;
    quoteDestinations().then((items) => { if (!cancelled) setDestinations(items); })
      .catch((reason) => { if (!cancelled) setError(getApiErrorMessage(reason, 'No se pudieron cargar las agencias.')); });
    return () => { cancelled = true; };
  }, []);

  function select(shipment: Shipment | null) {
    setSelected(shipment);
    setCargo(shipment ? cargoOf(shipment) : { ...emptyShipmentCargo, originAgencyId: user?.agencyId ?? 0 });
    setSenderClientId(shipment?.senderClientId ?? 0); setReceiverClientId(shipment?.receiverClientId ?? 0);
    setDeliveryPin(''); setRequestKey(crypto.randomUUID()); setReason('ANULADO_SECRETARIA'); setDeclinesChange(false);
    setCollectionMode(shipment?.collectionMode ?? 'DESTINATION'); setPaymentKey(crypto.randomUUID());
    setPaymentConfirmed(false); setPaymentReference(''); setPaymentMethod('CASH');
    setError(''); setMessage('');
  }
  async function perform(operation: () => Promise<Shipment>, success: string) {
    if (busy) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const updated = await operation();
      select(updated);
      setMessage(success);
      setRevision((current) => current + 1);
    } catch (reason) { setError(getApiErrorMessage(reason, 'La operación no pudo completarse.')); }
    finally { setBusy(false); }
  }
  function save(event: FormEvent) {
    event.preventDefault();
    if (!senderClientId || !receiverClientId) { setError('Busca y selecciona remitente y destinatario registrados.'); return; }
    if (!selected && collectionMode === 'ORIGIN' && !paymentConfirmed) { setError('Confirma el cobro recibido antes de registrar.'); return; }
    void perform(() => selected
      ? updateShipment(selected.shipmentId, { ...cargo, senderClientId, receiverClientId })
      : collectionMode === 'ORIGIN' ? registerPrepaidShipment({
        ...cargo, senderClientId, receiverClientId, requestKey, deliveryPin,
        payment: { requestKey: paymentKey, paymentMethod, externalReference: paymentMethod === 'CASH' ? null : paymentReference, collected: true },
      }) : registerCashOnDelivery({ ...cargo, senderClientId, receiverClientId, requestKey, deliveryPin, collectionMode: 'DESTINATION' }),
    selected ? 'Envío corregido correctamente.' : collectionMode === 'ORIGIN' ? 'Envío admitido con cobro registrado.' : 'Envío admitido con cobro pendiente en destino.');
  }
  return <section className="management-section">
    <div className="section-intro"><h1>Envíos y pre-registros</h1><p>El código definitivo de contraentrega nace al admitir el envío; no equivale a pago aprobado.</p></div>
    {error && <div role="alert" className="alert alert--error">{error}</div>}
    {message && <div role="status" className="alert alert--success">{message}</div>}
    {canCreate && <button className="button button--secondary" type="button" disabled={busy} onClick={() => select(null)}>Nuevo envío</button>}
    {canRead && <article className="card"><h2>Envíos autorizados</h2>
      <div className="table-wrapper"><table><thead><tr><th>Código</th><th>Estado</th><th>Total</th><th>Acciones</th></tr></thead><tbody>
        {shipments.map((shipment) => <tr key={shipment.shipmentId}>
          <td>{shipment.shipmentCode ?? shipment.preRegistrationCode}</td><td>{shipment.shipmentStatus}</td><td>S/ {Number(shipment.total).toFixed(2)}</td>
          <td><button className="button button--secondary" type="button" disabled={busy} onClick={() => select(shipment)}>Abrir {shipment.shipmentCode ?? shipment.preRegistrationCode}</button></td>
        </tr>)}
      </tbody></table></div>
      {!shipments.length && <p>No hay envíos autorizados para mostrar.</p>}
      <button className="button button--secondary" type="button" disabled={offset === 0 || busy} onClick={() => setOffset((current) => Math.max(0, current - 50))}>Página anterior</button>
      <button className="button button--secondary" type="button" disabled={shipments.length < 50 || busy} onClick={() => setOffset((current) => current + 50)}>Página siguiente</button>
    </article>}
    {selected && (canReadPayments || canCollect) && <ShipmentPayments key={selected.shipmentId} shipment={selected} onChange={() => {
      setRevision((current) => current + 1);
      // Refresh the selected shipment after collection changes its state/code or price lock.
      getShipment(selected.shipmentId)
        .then((updated) => setSelected((current) => current?.shipmentId === updated.shipmentId ? updated : current))
        .catch((reason) => setError(getApiErrorMessage(reason, 'No se pudo actualizar el envío.')));
    }} />}
    {selected && <ShipmentDelivery key={`delivery-${selected.shipmentId}`} shipment={selected} onChange={() => {
      setRevision((current) => current + 1);
      getShipment(selected.shipmentId).then((updated) => setSelected((current) => current?.shipmentId === updated.shipmentId ? updated : current))
        .catch((reason) => setError(getApiErrorMessage(reason, 'No se pudo actualizar el envío.')));
    }} />}
    {selected && <article className="card"><h2>{selected.shipmentCode ?? selected.preRegistrationCode}</h2>
      <p>Estado: {selected.shipmentStatus} · {selected.collectionMode === 'DESTINATION' ? 'Cobro en destino' : 'Cobro en origen'}</p>
      <p>Total: S/ {Number(selected.total).toFixed(2)} · {selected.priceLocked ? 'Importe bloqueado por pago' : 'Sin bloqueo de pago'}</p>
      {!selected.agenciesActive && <div role="alert" className="alert alert--error">Una agencia está inactiva. Corrige la ruta o anula el pre-registro si el cliente no acepta el cambio.</div>}
      {selected.shipmentStatus === 'PRE_REGISTRADA' && canWriteSelected && <>
        {canCreate && <button className="button button--primary" type="button" disabled={busy || !selected.agenciesActive}
          onClick={() => { void perform(() => admitShipment(selected.shipmentId), 'Pre-registro admitido.'); }}>Admitir pre-registro</button>}
        {canCancel && <fieldset disabled={busy}><legend>Anulación de pre-registro</legend>
          <label className="field"><span>Motivo de anulación</span><select value={reason} onChange={(event) => setReason(event.currentTarget.value as typeof reason)}>
            <option value="ANULADO_SECRETARIA">Anulación manual después de tres días</option>
            <option value="ANULADO_AGENCIA_INACTIVA">Agencia inactiva</option>
          </select></label>
          {reason === 'ANULADO_AGENCIA_INACTIVA' && <label><input type="checkbox" checked={declinesChange} onChange={(event) => setDeclinesChange(event.currentTarget.checked)} />El cliente rechazó cambiar la agencia inactiva.</label>}
          <button className="button button--secondary" type="button" onClick={() => { void perform(() => cancelShipment(selected.shipmentId, reason, declinesChange), 'Pre-registro anulado.'); }}>Anular pre-registro</button>
        </fieldset>}
      </>}
    </article>}
    {(selected ? canUpdate : canCreate) && <article className="card"><h2>{selected ? 'Corregir datos del envío' : 'Admisión presencial'}</h2>
      <form onSubmit={save}><fieldset disabled={busy || !editable}>
        <legend>Participantes y carga</legend>
        <ClientPicker key={`sender-${selected?.shipmentId ?? requestKey}`} label="Remitente" selectedId={senderClientId} onSelect={setSenderClientId} />
        <ClientPicker key={`receiver-${selected?.shipmentId ?? requestKey}`} label="Destinatario" selectedId={receiverClientId} onSelect={setReceiverClientId} />
        <div className="form-grid"><ShipmentCargoFields value={cargo} destinations={destinations} onChange={(patch) => setCargo((current) => ({ ...current, ...patch }))} />
          {!selected && <label className="field"><span>Clave de entrega de cuatro dígitos</span><input type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4} required autoComplete="new-password"
            value={deliveryPin} onChange={(event) => setDeliveryPin(event.currentTarget.value)} /></label>}
        </div>
        {!selected && <label className="field"><span>Modalidad presencial de cobro</span><select value={collectionMode} onChange={(event) => setCollectionMode(event.currentTarget.value as 'ORIGIN' | 'DESTINATION')}>
          <option value="DESTINATION">Contraentrega por el destinatario</option>
          {canCollect && <option value="ORIGIN">Cobro recibido del remitente en origen</option>}
        </select></label>}
        {!selected && collectionMode === 'ORIGIN' && <CollectionFields method={paymentMethod} reference={paymentReference} confirmed={paymentConfirmed} onChange={(patch) => {
          if (patch.method) setPaymentMethod(patch.method);
          if (patch.reference !== undefined) setPaymentReference(patch.reference);
          if (patch.confirmed !== undefined) setPaymentConfirmed(patch.confirmed);
        }} />}
        <button className="button button--primary" type="submit">{selected ? 'Guardar corrección' : collectionMode === 'ORIGIN' ? 'Admitir envío con cobro' : 'Admitir envío contraentrega'}</button>
      </fieldset></form>
    </article>}
  </section>;
}
