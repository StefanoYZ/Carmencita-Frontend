import type { Destination } from '../../types/clients';
import type { QuoteInput } from '../../types/quotes';

export function CargoFields({ value, destinations, onChange }: {
  value: QuoteInput; destinations: Destination[]; onChange: (patch: Partial<QuoteInput>) => void;
}) {
  return <>
    {([['originAgencyId', 'Agencia de origen'], ['destinationAgencyId', 'Agencia de destino']] as const).map(([key, label]) =>
      <label className="field" key={key}><span>{label}</span><select required value={value[key] || ''} onChange={(event) => onChange({ [key]: Number(event.currentTarget.value) })}>
        <option value="">Seleccionar agencia</option>
        {destinations.map((destination) => <option key={destination.agencyId} value={destination.agencyId}>{destination.district} ({destination.agencyCode})</option>)}
      </select></label>)}
    {([['weightKg', 'Peso (kg)'], ['lengthCm', 'Largo (cm)'], ['widthCm', 'Ancho (cm)'], ['heightCm', 'Alto (cm)']] as const).map(([key, label]) =>
      <label className="field" key={key}><span>{label}</span><input type="number" required min="0.01" max={key === 'weightKg' ? '9999.99' : '999.99'} step="0.01"
        value={value[key]} onChange={(event) => onChange({ [key]: event.currentTarget.value })} /></label>)}
    <label className="field"><span>Fragilidad</span><select value={value.fragility} onChange={(event) => onChange({ fragility: event.currentTarget.value as QuoteInput['fragility'] })}>
      <option value="BAJA">Baja</option><option value="MEDIA">Media</option><option value="ALTA">Alta</option>
    </select></label>
  </>;
}
