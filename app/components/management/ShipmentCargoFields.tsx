import type { Destination } from '../../types/clients';
import type { BaseOrientation, ContentType, ShipmentCargo } from '../../types/shipments';
import { CargoFields } from './CargoFields';

export function ShipmentCargoFields({ value, destinations, onChange }: {
  value: ShipmentCargo; destinations: Destination[]; onChange: (patch: Partial<ShipmentCargo>) => void;
}) {
  return <>
    <CargoFields value={value} destinations={destinations} onChange={onChange} />
    <label className="field"><span>Categoría del contenido</span><select value={value.contentType} onChange={(event) => {
      const contentType = event.currentTarget.value as ContentType;
      onChange({ contentType, baseOrientation: contentType === 'DOCUMENTOS' ? null : value.baseOrientation ?? 'LARGO_ANCHO' });
    }}>
      <option value="DOCUMENTOS">Documentos</option><option value="ALIMENTOS">Alimentos</option>
      <option value="ELECTRODOMESTICOS">Electrodomésticos</option><option value="MEDICAMENTOS">Medicamentos</option><option value="OTROS">Otros</option>
    </select></label>
    <label className="field"><span>Descripción del contenido</span><textarea minLength={3} maxLength={255} required value={value.description}
      onChange={(event) => onChange({ description: event.currentTarget.value })} /></label>
    {value.contentType !== 'DOCUMENTOS' && <label className="field"><span>Cara base del paquete</span><select required value={value.baseOrientation ?? ''}
      onChange={(event) => onChange({ baseOrientation: event.currentTarget.value as BaseOrientation })}>
      <option value="LARGO_ANCHO">Largo × ancho (alto vertical)</option>
      <option value="LARGO_ALTO">Largo × alto (ancho vertical)</option>
      <option value="ANCHO_ALTO">Ancho × alto (largo vertical)</option>
    </select></label>}
  </>;
}
