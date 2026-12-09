import { useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../context/AuthContext';
import { assignAgencyAdministrator, changeAgencyStatus, createAgency, listAgencies, updateAgency } from '../services/agenciesService';
import { getApiErrorMessage } from '../services/apiClient';
import type { Agency, AgencyAdministratorInput, AgencyInput } from '../types/agencies';

const emptyAgency: AgencyInput = { district: '', province: '', department: '', address: '', phone: '' };
const emptyAdministrator: AgencyAdministratorInput = { username: '', fullName: '', phone: '', password: '' };

export function AgenciesPage({ onSelectAgency }: { onSelectAgency: (agency: Agency) => void }) {
  const { user } = useAuth();
  const [agencies, setAgencies] = useState<Agency[]>([]);
  const [selected, setSelected] = useState<Agency | null>(null);
  const [form, setForm] = useState<AgencyInput>(emptyAgency);
  const [administrator, setAdministrator] = useState(emptyAdministrator);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const isGlobal = Boolean(user?.roles.includes('ADMIN'));

  useEffect(() => {
    let cancelled = false;
    listAgencies().then((items) => { if (!cancelled) setAgencies(items); })
      .catch((reason) => { if (!cancelled) setError(getApiErrorMessage(reason, 'No se pudieron cargar las agencias.')); });
    return () => { cancelled = true; };
  }, []);

  function select(agency: Agency | null) {
    setSelected(agency);
    setForm(agency ? {
      district: agency.district, province: agency.province, department: agency.department,
      address: agency.address, phone: agency.phone,
    } : emptyAgency);
    setAdministrator(emptyAdministrator);
    setError('');
    setMessage('');
  }

  async function perform(operation: () => Promise<Agency>, success: string) {
    setBusy(true);
    setError('');
    try {
      const updated = await operation();
      setAgencies((current) => current.some((agency) => agency.agencyId === updated.agencyId)
        ? current.map((agency) => agency.agencyId === updated.agencyId ? updated : agency) : [...current, updated]);
      select(updated);
      setMessage(success);
    } catch (reason) {
      setError(getApiErrorMessage(reason, 'La operación no pudo completarse.'));
    } finally {
      setBusy(false);
    }
  }

  function saveAgency(event: FormEvent) {
    event.preventDefault();
    void perform(() => selected ? updateAgency(selected.agencyId, form) : createAgency(form), 'Datos de agencia guardados.');
  }

  return (
    <section className="management-section">
      <div className="section-intro"><h1>Agencias</h1><p>Configura cada agencia y habilita su operación de forma controlada.</p></div>
      {error && <div role="alert" className="alert alert--error">{error}</div>}
      {message && <div role="status" className="alert alert--success">{message}</div>}
      {selected ? (
        <>
          <button className="button button--secondary" type="button" onClick={() => select(null)}>Volver a agencias</button>
          <article className="card">
            <h2>{selected.district}</h2>
            <p>{selected.agencyCode} · {selected.status === 'ACTIVA' ? 'Activa' : 'Inactiva'}</p>
            <button className="button button--primary" type="button" onClick={() => onSelectAgency(selected)}>Administrar usuarios de esta agencia</button>
            {isGlobal && (
              <button className="button button--secondary" type="button" disabled={busy || (selected.status === 'INACTIVA' && selected.administratorUserId === null)}
                onClick={() => { void perform(() => changeAgencyStatus(selected), 'Estado de agencia actualizado.'); }}>
                {selected.status === 'ACTIVA' ? 'Desactivar agencia' : 'Activar agencia'}
              </button>
            )}
            {selected.administratorUserId === null && <p>Asigna un administrador antes de activar la agencia.</p>}
          </article>
        </>
      ) : (
        <div className="form-grid">
          {agencies.map((agency) => (
            <article className="card" key={agency.agencyId}>
              <h2>{agency.district}</h2><p>{agency.agencyCode} · {agency.status === 'ACTIVA' ? 'Activa' : 'Inactiva'}</p>
              <button className="button button--secondary" type="button" onClick={() => select(agency)}>Abrir {agency.agencyCode}</button>
            </article>
          ))}
          {!agencies.length && <p>No hay agencias autorizadas para mostrar.</p>}
        </div>
      )}
      {isGlobal && (
        <article className="card">
          <h2>{selected ? 'Datos de la agencia' : 'Nueva agencia'}</h2>
          <form className="form-grid" onSubmit={saveAgency}>
            {([
              ['district', 'Distrito'], ['province', 'Provincia'], ['department', 'Departamento'],
              ['address', 'Dirección'], ['phone', 'Teléfono de agencia'],
            ] as const).map(([key, label]) => (
              <label className="field" key={key}><span>{label}</span><input
                value={form[key] ?? ''} maxLength={key === 'address' ? 100 : key === 'phone' ? 15 : 50}
                required={key === 'district' || key === 'phone'}
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  setForm((current) => ({ ...current, [key]: value }));
                }}
              /></label>
            ))}
            <button className="button button--primary" disabled={busy} type="submit">{selected ? 'Guardar agencia' : 'Crear agencia'}</button>
          </form>
        </article>
      )}
      {selected && isGlobal && (
        <article className="card">
          <h2>{selected.administratorUserId === null ? 'Asignar administrador' : 'Reemplazar administrador'}</h2>
          {selected.administratorUserId !== null && <p>El reemplazo desactiva la cuenta anterior e invalida sus sesiones.</p>}
          <form className="form-grid" onSubmit={(event) => {
            event.preventDefault();
            void perform(() => assignAgencyAdministrator(selected, administrator), 'Administrador de agencia asignado.');
          }}>
            {([
              ['username', 'Usuario del administrador'], ['fullName', 'Nombre del administrador'],
              ['phone', 'Teléfono del administrador'], ['password', 'Contraseña del administrador'],
            ] as const).map(([key, label]) => (
              <label className="field" key={key}><span>{label}</span><input
                value={administrator[key]} type={key === 'password' ? 'password' : 'text'}
                minLength={key === 'password' ? 8 : 1} maxLength={key === 'fullName' ? 100 : key === 'phone' ? 15 : 30}
                autoComplete={key === 'password' ? 'new-password' : 'off'} required
                onChange={(event) => {
                  const value = event.currentTarget.value;
                  setAdministrator((current) => ({ ...current, [key]: value }));
                }}
              /></label>
            ))}
            <button className="button button--primary" type="submit" disabled={busy}>
              {selected.administratorUserId === null ? 'Asignar administrador' : 'Confirmar reemplazo de administrador'}
            </button>
          </form>
        </article>
      )}
    </section>
  );
}
