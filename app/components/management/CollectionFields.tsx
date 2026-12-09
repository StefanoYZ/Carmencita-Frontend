import type { PaymentMethod } from '../../types/payments';

export function CollectionFields({ method, reference, confirmed, onChange }: {
  method: PaymentMethod; reference: string; confirmed: boolean;
  onChange: (patch: { method?: PaymentMethod; reference?: string; confirmed?: boolean }) => void;
}) {
  return <fieldset className="form-grid">
    <legend>Cobro recibido en agencia</legend>
    <p>Registra únicamente dinero ya recibido o una operación confirmada en el terminal/Yape. Esta pantalla no procesa tarjetas ni simula al proveedor.</p>
    <label className="field"><span>Medio de cobro</span><select value={method} onChange={(event) => onChange({ method: event.currentTarget.value as PaymentMethod, reference: '', confirmed: false })}>
      <option value="CASH">Efectivo</option><option value="CARD">Tarjeta en terminal de agencia</option><option value="YAPE">Yape confirmado en agencia</option>
    </select></label>
    {method !== 'CASH' && <label className="field"><span>Código de operación confirmado</span><input required maxLength={50} pattern="[A-Za-z0-9._/-]+"
      value={reference} onChange={(event) => onChange({ reference: event.currentTarget.value })} autoComplete="off" /></label>}
    <label><input type="checkbox" checked={confirmed} required onChange={(event) => onChange({ confirmed: event.currentTarget.checked })} />Confirmo que el cobro fue recibido y verificado.</label>
  </fieldset>;
}
