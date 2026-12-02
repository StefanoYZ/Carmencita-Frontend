import { useEffect,useState,type FormEvent } from 'react';
import { ClientPicker } from '../components/management/ClientPicker';
import { useAuth } from '../context/AuthContext';
import { getApiErrorMessage,request } from '../services/apiClient';

interface Pickup { pickupId:number; pickupCode:string; originAgencyId:number; pickupAddress:string; contactPhone:string; status:string }
const next:Record<string,string[]>={REQUESTED:['ACCEPTED','CANCELED'],ACCEPTED:['EN_ROUTE','CANCELED'],EN_ROUTE:['COLLECTED','CANCELED']};
export function PickupsPage() {
  const {user}=useAuth();
  const [rows,setRows]=useState<Pickup[]>([]),[agency,setAgency]=useState(String(user?.agencyId??''));
  const [client,setClient]=useState(0),[address,setAddress]=useState(''),[key,setKey]=useState(()=>crypto.randomUUID());
  const [busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState(''),[offset,setOffset]=useState(0);
  const [cancellationReason,setCancellationReason]=useState('');
  const canRead=Boolean(user?.permissions.includes('PICKUPS_READ')),canManage=Boolean(user?.permissions.includes('PICKUPS_MANAGE'));
  useEffect(()=>{
    let cancelled=false;
    if(canRead) request<Pickup[]>(`/pickups?offset=${offset}`).then((value)=>{if(!cancelled)setRows(value);})
      .catch((reason)=>{if(!cancelled)setError(getApiErrorMessage(reason,'No se pudo consultar los recojos.'));});
    return()=>{cancelled=true;};
  },[canRead,offset]);
  async function run(action:()=>Promise<unknown>) {
    setBusy(true);setError('');setMessage('');
    try {await action();setRows(await request<Pickup[]>(`/pickups?offset=${offset}`));setMessage('Solicitud de recojo actualizada.');}
    catch(reason){setError(getApiErrorMessage(reason,'No se pudo registrar la operación de recojo.'));}
    finally{setBusy(false);}
  }
  async function create(event:FormEvent) {
    event.preventDefault();
    if(!client){setError('Selecciona al cliente solicitante.');return;}
    await run(async()=>{
      await request('/pickups',{method:'POST',body:JSON.stringify({requestKey:key,originAgencyId:Number(agency),requesterClientId:client,pickupAddress:address})});
      setKey(crypto.randomUUID());setAddress('');
    });
  }
  return <section><h1>Recojos externos</h1><p>Registro por la secretaría de origen. La solicitud no cambia automáticamente el estado de una encomienda.</p>
    {error&&<div role="alert">{error}</div>}{message&&<p role="status">{message}</p>}
    {canManage&&<article className="card"><h2>Nueva solicitud de recojo</h2><form onSubmit={create}><fieldset disabled={busy}>
      <ClientPicker label="Solicitante de recojo" selectedId={client} onSelect={setClient}/>
      <label className="field"><span>Agencia de origen del recojo (ID)</span><input required type="number" min="1" readOnly={!user?.roles.includes('ADMIN')} value={agency} onChange={(event)=>setAgency(event.currentTarget.value)}/></label>
      <label className="field"><span>Dirección del recojo</span><input required minLength={3} maxLength={255} value={address} onChange={(event)=>setAddress(event.currentTarget.value)}/></label>
      <button className="button button--primary">Registrar solicitud de recojo</button>
    </fieldset></form></article>}
    {canRead&&<article className="card"><h2>Solicitudes autorizadas</h2>
      {canManage&&<label className="field"><span>Motivo para cancelar un recojo</span><select value={cancellationReason} onChange={(event)=>setCancellationReason(event.currentTarget.value)}>
        <option value="">Selecciona el motivo real antes de cancelar</option><option value="CLIENT_CANCELLED">Cancelado por el cliente</option>
        <option value="UNAVAILABLE">Servicio no disponible</option><option value="ADDRESS_NOT_FOUND">Dirección no encontrada</option>
      </select></label>}
      {rows.map((p)=><section key={p.pickupId} aria-label={`Recojo ${p.pickupCode}`}><h3>{p.pickupCode}</h3>
      <p>{p.status} · {p.pickupAddress} · {p.contactPhone}</p>{canManage&&next[p.status]?.map((target)=>
        <button key={target} type="button" className="button button--secondary" disabled={busy||(target==='CANCELED'&&!cancellationReason)} onClick={()=>{void run(()=>request(`/pickups/${p.pickupId}/status`,{
          method:'POST',body:JSON.stringify({expectedStatus:p.status,status:target,...(target==='CANCELED'?{cancellationReason}:{})}),
        }));}}>{target} {p.pickupCode}</button>)}
    </section>)}
      <button className="button button--secondary" disabled={busy||offset===0} onClick={()=>setOffset((n)=>Math.max(0,n-50))}>Recojos anteriores</button>
      <button className="button button--secondary" disabled={busy||rows.length<50} onClick={()=>setOffset((n)=>n+50)}>Más recojos</button>
    </article>}
  </section>;
}
