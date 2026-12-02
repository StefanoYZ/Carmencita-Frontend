import { useEffect, useState, type FormEvent } from 'react';
import { TariffManagement } from '../components/management/TariffManagement';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage } from '../services/apiClient';
import { calculateQuote, quoteDestinations } from '../services/quotesService';
import type { Destination } from '../types/clients';
import type { Quote, QuoteInput } from '../types/quotes';

const emptyCargo = { weightKg: '', lengthCm: '', widthCm: '', heightCm: '', fragility: 'BAJA' as const };

export function QuotesPage({ publicMode = false }: { publicMode?: boolean }) {
  const { user } = useAuth();
  const [destinations, setDestinations] = useState<Destination[]>([]);
  const [form, setForm] = useState<QuoteInput>({ ...emptyCargo, originAgencyId: user?.agencyId ?? 0, destinationAgencyId: 0 });
  const [quote, setQuote] = useState<Quote | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const canManageTariffs = !publicMode && Boolean(user?.permissions.includes('TARIFFS_MANAGE'));
  useEffect(() => {
    let cancelled = false;
    quoteDestinations().then((items) => { if (!cancelled) setDestinations(items); })
      .catch((reason) => { if (!cancelled) setError(getApiErrorMessage(reason, 'No se pudieron cargar las agencias.')); });
    return () => { cancelled = true; };
  }, []);

  function change<K extends keyof QuoteInput>(key: K, value: QuoteInput[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setQuote(null);
    setError('');
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setQuote(null);
    setError('');
    try { setQuote(await calculateQuote(form, publicMode)); }
    catch (reason) { setError(getApiErrorMessage(reason, 'No se pudo calcular la cotización.')); }
    finally { setBusy(false); }
  }
  const money = (value: string) => new Intl.NumberFormat('es-PE', { style: 'currency', currency: 'PEN' }).format(Number(value));
  return <section className="management-section">
    <div className="section-intro"><h1>Cotizar envío</h1><p>Ingresa la ruta y los datos físicos. La cotización no registra ni paga un envío.</p></div>
    {error && <div role="alert" className="alert alert--error">{error}</div>}
    <article className="card"><h2>Ruta y carga</h2>
      <form onSubmit={submit}><fieldset disabled={busy} className="form-grid">
        <legend>Datos para cotizar</legend>
        {([['originAgencyId', 'Agencia de origen'], ['destinationAgencyId', 'Agencia de destino']] as const).map(([key, label]) =>
          <label className="field" key={key}><span>{label}</span><select required value={form[key] || ''} onChange={(event) => change(key, Number(event.currentTarget.value))}>
            <option value="">Seleccionar agencia</option>
            {destinations.map((destination) => <option key={destination.agencyId} value={destination.agencyId}>{destination.district} ({destination.agencyCode})</option>)}
          </select></label>)}
        {([['weightKg', 'Peso (kg)'], ['lengthCm', 'Largo (cm)'], ['widthCm', 'Ancho (cm)'], ['heightCm', 'Alto (cm)']] as const).map(([key, label]) =>
          <label className="field" key={key}><span>{label}</span><input type="number" required min="0.01" max={key === 'weightKg' ? '9999.99' : '999.99'} step="0.01"
            value={form[key]} onChange={(event) => change(key, event.currentTarget.value)} /></label>)}
        <label className="field"><span>Fragilidad</span><select value={form.fragility} onChange={(event) => change('fragility', event.currentTarget.value as QuoteInput['fragility'])}>
          <option value="BAJA">Baja</option><option value="MEDIA">Media</option><option value="ALTA">Alta</option>
        </select></label>
        <button className="button button--primary" type="submit">Calcular cotización</button>
      </fieldset></form>
    </article>
    {quote && <article className="card" aria-labelledby="quote-result"><h2 id="quote-result">Resultado de cotización</h2>
      <dl>
        {([['baseRate', 'Base'], ['weightCost', 'Peso'], ['volumeCost', 'Volumen'], ['fragilitySurcharge', 'Fragilidad'], ['subtotal', 'Subtotal'], ['igv', 'IGV'], ['total', 'Total']] as const)
          .map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{money(quote[key])}</dd></div>)}
      </dl>
      <p>Tarifa versión {quote.tariffVersion} · Volumen {quote.volumeM3} m³</p>
    </article>}
    {canManageTariffs && <TariffManagement originAgencyId={form.originAgencyId} destinationAgencyId={form.destinationAgencyId} onChange={() => setQuote(null)} />}
    {publicMode && <a href="/login">Acceso del personal</a>}
  </section>;
}
