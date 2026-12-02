import { useEffect, useState, type FormEvent } from 'react';
import { PublicPersonFields } from '../components/management/PublicPersonFields';
import { ShipmentCargoFields } from '../components/management/ShipmentCargoFields';
import { AssistantGuide } from '../components/management/AssistantGuide';
import { getApiErrorMessage } from '../services/apiClient';
import { quoteDestinations } from '../services/quotesService';
import { preregisterShipment } from '../services/shipmentsService';
import type { Destination } from '../types/clients';
import { emptyShipmentCargo, type ClientInput, type PreRegistrationResult, type ShipmentCargo } from '../types/shipments';

const emptyPerson: ClientInput = { documentType: 'DNI', documentNumber: '', fullName: '', phone: '', email: null };

export function PreRegistrationPage() {
  const [cargo, setCargo] = useState<ShipmentCargo>(emptyShipmentCargo);
  const [sender, setSender] = useState(emptyPerson);
  const [receiver, setReceiver] = useState(emptyPerson);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [deliveryPin, setDeliveryPin] = useState('');
  const [collectionMode, setCollectionMode] = useState<'ORIGIN' | 'DESTINATION'>('ORIGIN');
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [requestKey, setRequestKey] = useState(() => crypto.randomUUID());
  const [result, setResult] = useState<PreRegistrationResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  useEffect(() => {
    let cancelled = false;
    quoteDestinations().then((items) => { if (!cancelled) setDestinations(items); })
      .catch((reason) => { if (!cancelled) setError(getApiErrorMessage(reason, 'No se pudieron cargar las agencias.')); });
    return () => { cancelled = true; };
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!privacyAccepted) return;
    setBusy(true);
    setError('');
    try {
      setResult(await preregisterShipment({
        ...cargo, sender, receiver, deliveryPin, collectionMode, requestKey,
        privacyAccepted: true, privacyNoticeVersion: '2026-12-02',
      }));
      setDeliveryPin('');
    } catch (reason) { setError(getApiErrorMessage(reason, 'No se pudo crear el pre-registro.')); }
    finally { setBusy(false); }
  }
  function reset() {
    setCargo(emptyShipmentCargo); setSender(emptyPerson); setReceiver(emptyPerson);
    setResult(null); setPrivacyAccepted(false); setDeliveryPin(''); setRequestKey(crypto.randomUUID()); setError('');
  }
  return <section className="management-section">
    <div className="section-intro"><h1>Pre-registro de envío</h1><p>Adelanta los datos; la agencia validará físicamente el envío antes de admitirlo.</p></div>
    {error && <div role="alert" className="alert alert--error">{error}</div>}
    {!result && <AssistantGuide intent="PREREGISTER" draft={{...cargo,sender,receiver,deliveryPin,collectionMode,requestKey,
      privacyAccepted,privacyNoticeVersion:'2026-12-02'}} />}
    {result ? <article className="card">
      <h2>Pre-registro creado</h2>
      <p>Código temporal: <strong>{result.preRegistrationCode}</strong></p>
      <p>Vence: {new Date(result.expiresAt).toLocaleString('es-PE')}</p>
      <p>Total cotizado: S/ {Number(result.total).toFixed(2)}</p>
      <p>Conserva tu clave de entrega elegida. No se muestra ni devuelve en las consultas.</p>
      {collectionMode === 'ORIGIN' && <p><a href={`/pagar?codigo=${encodeURIComponent(result.preRegistrationCode)}`}>Consultar pago online o completar en agencia</a></p>}
      <button className="button button--secondary" type="button" onClick={reset}>Crear otro pre-registro</button>
    </article> : <form onSubmit={submit} className="card">
      <fieldset disabled={busy}>
        <legend>Información del envío</legend>
        <PublicPersonFields label="Remitente" value={sender} onChange={(patch) => setSender((current) => ({ ...current, ...patch }))} />
        <PublicPersonFields label="Destinatario" value={receiver} onChange={(patch) => setReceiver((current) => ({ ...current, ...patch }))} />
        <div className="form-grid"><ShipmentCargoFields value={cargo} destinations={destinations} onChange={(patch) => setCargo((current) => ({ ...current, ...patch }))} />
          <label className="field"><span>Clave de entrega de cuatro dígitos</span><input type="password" inputMode="numeric" pattern="[0-9]{4}" maxLength={4}
            autoComplete="new-password" value={deliveryPin} required onChange={(event) => setDeliveryPin(event.currentTarget.value)} /></label>
          <label className="field"><span>Modalidad de cobro</span><select value={collectionMode} onChange={(event) => setCollectionMode(event.currentTarget.value as 'ORIGIN' | 'DESTINATION')}>
            <option value="ORIGIN">Pago por el remitente en origen</option><option value="DESTINATION">Contraentrega por el destinatario</option>
          </select></label>
        </div>
        <p>Los datos se utilizan para gestionar este envío y contactar a sus participantes. Aviso de pre-registro, versión 2026-12-02.</p>
        <label><input type="checkbox" required checked={privacyAccepted} onChange={(event) => setPrivacyAccepted(event.currentTarget.checked)} />Acepto el tratamiento de los datos para gestionar este envío.</label>
        <button className="button button--primary" type="submit" disabled={!privacyAccepted}>Crear pre-registro</button>
      </fieldset>
    </form>}
    <p><a href="/cotizar">Volver a cotización</a> · <a href="/login">Acceso del personal</a></p>
  </section>;
}
