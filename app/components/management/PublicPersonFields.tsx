import type { DocumentType } from '../../types/clients';
import type { ClientInput } from '../../types/shipments';

export function PublicPersonFields({ label, value, onChange }: {
  label: string; value: ClientInput; onChange: (patch: Partial<ClientInput>) => void;
}) {
  return <fieldset className="form-grid">
    <legend>{label}</legend>
    <label className="field"><span>Tipo de documento del {label.toLowerCase()}</span><select value={value.documentType}
      onChange={(event) => onChange({ documentType: event.currentTarget.value as DocumentType, documentNumber: '' })}>
      {['DNI', 'RUC', 'CE', 'PASAPORTE'].map((type) => <option key={type}>{type}</option>)}
    </select></label>
    <label className="field"><span>Documento del {label.toLowerCase()}</span><input required maxLength={20} value={value.documentNumber}
      onChange={(event) => onChange({ documentNumber: event.currentTarget.value })} /></label>
    <label className="field"><span>Nombre del {label.toLowerCase()}</span><input required maxLength={100} value={value.fullName}
      onChange={(event) => onChange({ fullName: event.currentTarget.value })} /></label>
    <label className="field"><span>Teléfono del {label.toLowerCase()}</span><input required maxLength={15} value={value.phone} type="tel"
      onChange={(event) => onChange({ phone: event.currentTarget.value })} /></label>
  </fieldset>;
}
