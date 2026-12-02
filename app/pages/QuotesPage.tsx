import { useEffect, useState, type FormEvent } from 'react';
import { TariffManagement } from '../components/management/TariffManagement';
import { CargoFields } from '../components/management/CargoFields';
import { AssistantGuide } from '../components/management/AssistantGuide';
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

  function change(patch: Partial<QuoteInput>) {
    setForm((current) => ({ ...current, ...patch }));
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
    {publicMode && <AssistantGuide intent="QUOTE" draft={form} />}
    <article className="card"><h2>Ruta y carga</h2>
      <form onSubmit={submit}><fieldset disabled={busy} className="form-grid">
        <legend>Datos para cotizar</legend>
        <CargoFields value={form} destinations={destinations} onChange={change} />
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
    {publicMode && <p><a href="/pre-registro">Iniciar pre-registro</a> · <a href="/login">Acceso del personal</a></p>}
  </section>;
}
