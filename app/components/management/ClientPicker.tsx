import { useState } from 'react';
import { searchClient } from '../../services/clientsService';
import { getApiErrorMessage } from '../../services/apiClient';
import type { ClientDocument, DocumentType } from '../../types/clients';

export function ClientPicker({ label, selectedId, onSelect }: {
  label: string; selectedId: number; onSelect: (id: number) => void;
}) {
  const [document, setDocument] = useState<ClientDocument>({ documentType: 'DNI', documentNumber: '' });
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function find() {
    setBusy(true);
    setError('');
    try {
      const person = await searchClient(document);
      onSelect(person.clientId);
      setName(person.fullName);
    } catch (reason) { setError(getApiErrorMessage(reason, 'No se encontró el cliente.')); }
    finally { setBusy(false); }
  }
  return <fieldset disabled={busy}>
    <legend>{label}</legend>
    {error && <div role="alert" className="alert alert--error">{error}</div>}
    <label className="field"><span>Tipo de documento del {label.toLowerCase()}</span><select value={document.documentType} onChange={(event) => {
      setDocument({ documentType: event.currentTarget.value as DocumentType, documentNumber: '' }); setName(''); onSelect(0);
    }}>{['DNI', 'RUC', 'CE', 'PASAPORTE'].map((type) => <option key={type}>{type}</option>)}</select></label>
    <label className="field"><span>Documento del {label.toLowerCase()}</span><input value={document.documentNumber} maxLength={20} onChange={(event) => {
      const documentNumber = event.currentTarget.value;
      setDocument((current) => ({ ...current, documentNumber })); setName(''); onSelect(0);
    }} /></label>
    <button className="button button--secondary" type="button" onClick={() => { void find(); }} disabled={!document.documentNumber}>Buscar {label.toLowerCase()}</button>
    <p>{selectedId ? `${name || 'Cliente seleccionado'} · #${selectedId}` : 'Busca un cliente previamente registrado.'}</p>
  </fieldset>;
}
