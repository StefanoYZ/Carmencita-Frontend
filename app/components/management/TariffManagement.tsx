import { useEffect, useState, type FormEvent } from 'react';
import { createTariff, listTariffs } from '../../services/quotesService';
import { getApiErrorMessage } from '../../services/apiClient';
import type { Tariff, TariffRates } from '../../types/quotes';

const emptyRates: TariffRates = { baseRate: '', weightRate: '', volumeRate: '', mediumSurcharge: '', highSurcharge: '', igvRate: '' };

export function TariffManagement({ originAgencyId, destinationAgencyId, onChange }: {
  originAgencyId: number; destinationAgencyId: number; onChange: () => void;
}) {
  const [tariffs, setTariffs] = useState<Tariff[]>([]);
  const [rates, setRates] = useState(emptyRates);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  useEffect(() => {
    let cancelled = false;
    listTariffs().then((items) => { if (!cancelled) setTariffs(items); })
      .catch((reason) => { if (!cancelled) setError(getApiErrorMessage(reason, 'No se pudieron cargar las tarifas.')); });
    return () => { cancelled = true; };
  }, []);

  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const updated = await createTariff({ ...rates, originAgencyId, destinationAgencyId });
      setTariffs((current) => [...current.filter((item) => item.originAgencyId !== updated.originAgencyId || item.destinationAgencyId !== updated.destinationAgencyId), updated]);
      setMessage(`Tarifa versión ${updated.version} guardada. Las versiones anteriores se conservan.`);
      onChange();
    } catch (reason) {
      setError(getApiErrorMessage(reason, 'No se pudo guardar la tarifa.'));
    } finally { setBusy(false); }
  }

  return <article className="card">
    <h2>Configurar tarifa de la ruta seleccionada</h2>
    <p>Los importes no se precargan. Cada cambio crea una versión nueva; no modifica cotizaciones históricas.</p>
    {error && <div role="alert" className="alert alert--error">{error}</div>}
    {message && <div role="status" className="alert alert--success">{message}</div>}
    <form onSubmit={save}><fieldset className="form-grid" disabled={busy}>
      <legend>Tarifa e impuesto</legend>
      {([
        ['baseRate', 'Base de ruta (PEN)'], ['weightRate', 'Precio por kg (PEN)'],
        ['volumeRate', 'Precio por m³ (PEN)'], ['mediumSurcharge', 'Recargo fragilidad media (PEN)'],
        ['highSurcharge', 'Recargo fragilidad alta (PEN)'], ['igvRate', 'Tasa IGV (fracción)'],
      ] as const).map(([key, label]) => <label className="field" key={key}><span>{label}</span><input type="number" required
        min={key === 'baseRate' ? '0.01' : '0'} max={key === 'igvRate' ? '1' : '99999999.99'} step={key === 'igvRate' ? '0.0001' : '0.01'}
        value={rates[key]} onChange={(event) => { const value = event.currentTarget.value; setRates((current) => ({ ...current, [key]: value })); }} /></label>)}
      <button className="button button--primary" type="submit" disabled={!originAgencyId || !destinationAgencyId || originAgencyId === destinationAgencyId}>Guardar nueva versión de tarifa</button>
    </fieldset></form>
    <h3>Tarifas vigentes</h3>
    {tariffs.length ? <ul>{tariffs.map((tariff) => <li key={tariff.tariffId}>Agencia {tariff.originAgencyId} → {tariff.destinationAgencyId} · versión {tariff.version}</li>)}</ul> : <p>No hay tarifas configuradas.</p>}
  </article>;
}
