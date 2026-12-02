import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../../context/AuthContext';
import { getApiErrorMessage } from '../../services/apiClient';
import { collectInAgency, listPayments, reconcilePayment } from '../../services/paymentsService';
import type { Payment, PaymentMethod } from '../../types/payments';
import type { Shipment } from '../../types/shipments';
import { CollectionFields } from './CollectionFields';
import { ReceiptPanel } from './ReceiptPanel';

export function ShipmentPayments({ shipment, onChange }: { shipment: Shipment; onChange: () => void }) {
  const { user } = useAuth();
  const [payments, setPayments] = useState<Payment[]>([]);
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [reference, setReference] = useState('');
  const [confirmed, setConfirmed] = useState(false);
  const [requestKey] = useState(() => crypto.randomUUID());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [revision, setRevision] = useState(0);
  const canRead = Boolean(user?.permissions.includes('PAYMENTS_READ'));
  const canCollect = Boolean(user?.permissions.includes('PAYMENTS_CREATE'));
  const requiredAgency = shipment.collectionMode === 'DESTINATION' ? shipment.destinationAgencyId : shipment.originAgencyId;
  const inScope = user?.roles.includes('ADMIN') || user?.agencyId === requiredAgency;
  const eligible = !shipment.priceLocked && (shipment.collectionMode === 'DESTINATION' ? shipment.shipmentStatus === 'EN_DESTINO' : shipment.shipmentStatus === 'PRE_REGISTRADA');
  useEffect(() => {
    if (!canRead) return;
    let cancelled = false;
    listPayments(shipment.shipmentId).then((items) => { if (!cancelled) setPayments(items); })
      .catch((reason) => { if (!cancelled) setError(getApiErrorMessage(reason, 'No se pudieron consultar los pagos.')); });
    return () => { cancelled = true; };
  }, [canRead, shipment.shipmentId, revision]);

  async function collect(event: FormEvent) {
    event.preventDefault();
    if (!confirmed) return;
    setBusy(true); setError(''); setMessage('');
    try {
      await collectInAgency(shipment.shipmentId, {
        requestKey, paymentMethod: method, externalReference: method === 'CASH' ? null : reference, collected: true,
      });
      setRevision((value) => value + 1);
      setConfirmed(false);
      setMessage('Cobro registrado. No se puede aprobar otro pago para este envío.');
      onChange();
    } catch (reason) { setError(getApiErrorMessage(reason, 'No se pudo registrar el cobro.')); }
    finally { setBusy(false); }
  }
  async function reconcile(id: number) {
    setBusy(true); setError('');
    try {
      await reconcilePayment(id);
      setRevision((value) => value + 1);
      onChange();
    } catch (reason) { setError(getApiErrorMessage(reason, 'No se pudo conciliar el intento.')); }
    finally { setBusy(false); }
  }
  return <article className="card">
    <h2>Pagos del envío</h2>
    {error && <div role="alert" className="alert alert--error">{error}</div>}
    {message && <div role="status" className="alert alert--success">{message}</div>}
    {canRead && (payments.length ? <ul>{payments.map((payment) => <li key={payment.paymentId}>
      {payment.paymentChannel} · {payment.paymentMethod} · {payment.paymentStatus} · S/ {Number(payment.amount).toFixed(2)}
      {canCollect && payment.paymentStatus === 'PENDING' && <button className="button button--secondary" type="button" disabled={busy}
        onClick={() => { void reconcile(payment.paymentId); }}>Conciliar intento {payment.paymentId}</button>}
      {payment.paymentStatus === 'APPROVED' && <ReceiptPanel paymentId={payment.paymentId} />}
    </li>)}</ul> : <p>No hay intentos de pago registrados.</p>)}
    {canCollect && inScope && eligible && <form onSubmit={collect}><fieldset disabled={busy}>
      <legend>Registro de cobro</legend>
      <p>Pagador: {shipment.collectionMode === 'DESTINATION' ? 'Destinatario' : 'Remitente'} · Total del servidor: S/ {Number(shipment.total).toFixed(2)}</p>
      <CollectionFields method={method} reference={reference} confirmed={confirmed} onChange={(patch) => {
        if (patch.method) setMethod(patch.method);
        if (patch.reference !== undefined) setReference(patch.reference);
        if (patch.confirmed !== undefined) setConfirmed(patch.confirmed);
      }} />
      <button className="button button--primary" type="submit" disabled={!confirmed}>Registrar cobro recibido</button>
    </fieldset></form>}
    {shipment.collectionMode === 'DESTINATION' && shipment.shipmentStatus !== 'EN_DESTINO' && !shipment.priceLocked && <p>La contraentrega se cobra en la agencia de destino después de la llegada.</p>}
  </article>;
}
