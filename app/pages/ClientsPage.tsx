import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../services/apiClient';
import { createClient, listDestinations, lookupIdentity, searchClient, updateClient } from '../services/clientsService';
import type { Client, ClientContact, ClientDocument, Destination, DocumentType } from '../types/clients';

const emptyContact: ClientContact = { fullName: '', phone: '', email: null };

export function ClientsPage() {
  const { user } = useAuth();
  const [document, setDocument] = useState<ClientDocument>({ documentType: 'DNI', documentNumber: '' });
  const [contact, setContact] = useState<ClientContact>(emptyContact);
  const [selected, setSelected] = useState<Client | null>(null);
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const canCreate = Boolean(user?.permissions.includes('CLIENTS_CREATE'));
  const canRead = Boolean(user?.permissions.includes('CLIENTS_READ'));
  const canUpdate = Boolean(user?.permissions.includes('CLIENTS_UPDATE'));
  const canReadDestinations = Boolean(user?.permissions.includes('DESTINATIONS_READ'));

  useEffect(() => {
    if (!canReadDestinations) return;
    let cancelled = false;
    listDestinations().then((items) => { if (!cancelled) setDestinations(items); })
      .catch((reason) => { if (!cancelled) setError(getApiErrorMessage(reason, 'No se pudieron consultar los destinos.')); });
    return () => { cancelled = true; };
  }, [canReadDestinations]);

  function changeDocument(value: ClientDocument) {
    setDocument(value);
    setSelected(null);
    setContact(emptyContact);
    setError('');
    setMessage('');
  }

  function show(client: Client) {
    setSelected(client);
    setDocument({ documentType: client.documentType, documentNumber: client.documentNumber });
    setContact({ fullName: client.fullName, phone: client.phone, email: client.email });
  }

  async function perform(operation: () => Promise<void>) {
    if (busy) return;
    setBusy(true);
    setError('');
    setMessage('');
    try { await operation(); }
    catch (reason) { setError(getApiErrorMessage(reason, 'La operación no pudo completarse.')); }
    finally { setBusy(false); }
  }

  function save(event: FormEvent) {
    event.preventDefault();
    void perform(async () => {
      const updated = selected ? await updateClient(selected.clientId, contact) : await createClient({ ...document, ...contact });
      show(updated);
      setMessage('Cliente guardado correctamente.');
    });
  }

  return <section className="management-section">
    <div className="section-intro"><h1>Clientes y destinos</h1><p>Busca por documento exacto y registra o actualiza los datos de contacto.</p></div>
    {error && <div role="alert" className="alert alert--error">{error}</div>}
    {message && <div role="status" className="alert alert--success">{message}</div>}
    <article className="card">
      <h2>Documento del cliente</h2>
      <form onSubmit={(event) => {
        event.preventDefault();
        void perform(async () => {
          show(await searchClient(document));
          setMessage('Cliente encontrado. Puedes revisar sus datos de contacto.');
        });
      }}>
        <fieldset disabled={busy} className="form-grid">
          <legend>Identificación</legend>
          <label className="field"><span>Tipo de documento</span><select value={document.documentType}
            onChange={(event) => changeDocument({ documentType: event.currentTarget.value as DocumentType, documentNumber: '' })}>
            {(['DNI', 'RUC', 'CE', 'PASAPORTE'] as const).map((type) => <option key={type}>{type}</option>)}
          </select></label>
          <label className="field"><span>Número de documento</span><input required value={document.documentNumber} maxLength={20}
            onChange={(event) => changeDocument({ ...document, documentNumber: event.currentTarget.value })} autoComplete="off" /></label>
          {canRead && <button className="button button--secondary" type="submit">Buscar cliente</button>}
          {canCreate && document.documentType === 'DNI' && <button className="button button--secondary" type="button"
            disabled={!/^[0-9]{8}$/.test(document.documentNumber)}
            onClick={() => { void perform(async () => {
              const identity = await lookupIdentity(document.documentNumber);
              setContact((current) => ({ ...current, fullName: identity.fullName }));
              setMessage('Datos consultados. Revisa la información antes de guardar.');
            }); }}>Consultar RENIEC</button>}
          <button className="button button--secondary" type="button" onClick={() => changeDocument({ documentType: 'DNI', documentNumber: '' })}>Nuevo cliente</button>
        </fieldset>
      </form>
    </article>
    <article className="card">
      <h2>{selected ? 'Actualizar contacto' : 'Registro manual'}</h2>
      <p>El registro manual permanece disponible aunque RENIEC no esté configurado o no responda.</p>
      <form onSubmit={save}>
        <fieldset disabled={busy || (selected ? !canUpdate : !canCreate)} className="form-grid">
          <legend>Datos de contacto</legend>
          <label className="field"><span>Nombre o razón social</span><input required maxLength={100} value={contact.fullName}
            onChange={(event) => { const fullName = event.currentTarget.value; setContact((current) => ({ ...current, fullName })); }} /></label>
          <label className="field"><span>Teléfono del cliente</span><input required maxLength={15} value={contact.phone} type="tel"
            onChange={(event) => { const phone = event.currentTarget.value; setContact((current) => ({ ...current, phone })); }} /></label>
          <label className="field"><span>Correo del cliente (opcional)</span><input maxLength={100} value={contact.email ?? ''} type="email"
            onChange={(event) => { const email = event.currentTarget.value; setContact((current) => ({ ...current, email: email || null })); }} /></label>
          <button className="button button--primary" type="submit" disabled={!document.documentNumber}>{selected ? 'Guardar contacto' : 'Registrar cliente'}</button>
        </fieldset>
      </form>
    </article>
    {canReadDestinations && <article className="card">
      <h2>Agencias disponibles para rutas</h2>
      <p>Solo se muestran agencias activas. Su administración se realiza en Agencias.</p>
      {destinations.length ? <ul>{destinations.map((destination) => <li key={destination.agencyId}>
        {destination.district} · {destination.agencyCode}
      </li>)}</ul> : <p>No hay agencias activas disponibles.</p>}
    </article>}
  </section>;
}
