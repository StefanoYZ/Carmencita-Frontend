import {useEffect,useState,type FormEvent} from 'react';
import {useAuth} from '../context/AuthContext';
import {getApiErrorMessage,request,requestBlob} from '../services/apiClient';
import {ClaimForm} from '../components/management/ClaimForm';
import {ClaimImageUpload} from '../components/management/ClaimImageUpload';
import type {ClaimCase} from '../types/claims';

const transitions:Record<string,string[]>={EN_ATENCION:['ESPERA_EVIDENCIA','RESUELTO'],ESPERA_EVIDENCIA:['EN_ATENCION'],RESUELTO:['CERRADO']};
export function ClaimsPage(){
  const {user}=useAuth();
  const canRead=Boolean(user?.permissions.includes('CLAIMS_READ'));
  const canManage=Boolean(user?.permissions.includes('CLAIMS_MANAGE')&&user.roles.includes('SECRETARY'));
  const canVerify=Boolean(user?.permissions.includes('CLAIMS_VERIFY')&&user.roles.includes('AGENCY_ADMIN'));
  const [rows,setRows]=useState<ClaimCase[]>([]),[selected,setSelected]=useState<ClaimCase|null>(null);
  const [query,setQuery]=useState(''),[filter,setFilter]=useState(''),[offset,setOffset]=useState(0);
  const [error,setError]=useState(''),[message,setMessage]=useState(''),[busy,setBusy]=useState(false),[note,setNote]=useState('');
  const [type,setType]=useState('NON_MONETARY'),[description,setDescription]=useState(''),[amount,setAmount]=useState(''),[method,setMethod]=useState('CASH'),[reference,setReference]=useState('');
  const [reviewed,setReviewed]=useState(false),[key,setKey]=useState(()=>crypto.randomUUID());
  const path=`/claims?offset=${offset}${filter?`&shipmentCode=${encodeURIComponent(filter)}`:''}`;
  useEffect(()=>{
    let cancelled=false;
    if(canRead)request<ClaimCase[]>(path).then((value)=>{if(!cancelled)setRows(value);})
      .catch((reason)=>{if(!cancelled)setError(getApiErrorMessage(reason,'No se pudieron consultar los reclamos.'));});
    return()=>{cancelled=true;};
  },[canRead,path]);
  function choose(c:ClaimCase){setSelected(c);setReviewed(false);setNote('');setError('');setMessage('');}
  async function perform(action:()=>Promise<ClaimCase>){
    setBusy(true);setError('');setMessage('');
    try{setSelected(await action());setReviewed(false);setRows(await request<ClaimCase[]>(path));setMessage('Expediente actualizado.');}
    catch(reason){setError(getApiErrorMessage(reason,'No se pudo actualizar el expediente.'));}
    finally{setBusy(false);}
  }
  async function refresh(){
    if(selected)await perform(()=>request<ClaimCase>(`/claims/${selected.claimId}`));
  }
  async function resolution(event:FormEvent){
    event.preventDefault();if(!selected)return;
    await perform(async()=>{
      const result=await request<ClaimCase>(`/claims/${selected.claimId}/resolutions`,{method:'POST',body:JSON.stringify({
        requestKey:key,resolutionType:type,description,...(type==='MONETARY'?{amount,currency:'PEN',paymentMethod:method,paymentReference:reference}:{}),
      })});
      setKey(crypto.randomUUID());return result;
    });
  }
  async function download(id:number){
    if(!selected)return;setBusy(true);setError('');
    try{
      const content=await requestBlob(`/claims/${selected.claimId}/attachments/${id}`),url=URL.createObjectURL(content);
      const link=document.createElement('a');link.href=url;link.download=`evidencia-${id}.png`;link.click();URL.revokeObjectURL(url);
    }catch(reason){setError(getApiErrorMessage(reason,'No se pudo descargar la evidencia autorizada.'));}
    finally{setBusy(false);}
  }
  return <section><h1>Reclamos de agencia</h1><p>La secretaría atiende y registra soluciones. Una compensación requiere prueba de pago y revisión independiente del administrador de la agencia. ADMIN global consulta, no suplanta estos roles.</p>
    {error&&<div role="alert">{error}</div>}{message&&<p role="status">{message}</p>}
    {canManage&&<ClaimForm internal onCreated={(c)=>{choose(c);void request<ClaimCase[]>(path).then(setRows).catch((reason)=>setError(getApiErrorMessage(reason,'No se pudo refrescar la lista.')));}}/>}
    {canRead&&<article className="card"><h2>Casos y alertas de primera atención</h2><form onSubmit={(event)=>{event.preventDefault();setFilter(query.trim().toUpperCase());setOffset(0);}}>
      <label className="field"><span>Buscar reclamos por código de envío</span><input value={query} onChange={(event)=>setQuery(event.currentTarget.value)}/></label>
      <button className="button button--secondary" disabled={busy}>Filtrar casos</button></form>
      {rows.map((c)=><p key={c.claimId}>{c.caseCode} · {c.status} {c.overdue&&<strong>⚠ Primera atención vencida (24 h)</strong>}
        <button className="button button--secondary" type="button" disabled={busy} onClick={()=>choose(c)}>Abrir caso {c.caseCode}</button></p>)}
      <button className="button button--secondary" disabled={busy||offset===0} onClick={()=>setOffset((n)=>Math.max(0,n-50))}>Casos anteriores</button>
      <button className="button button--secondary" disabled={busy||rows.length<50} onClick={()=>setOffset((n)=>n+50)}>Más casos</button>
    </article>}
    {selected&&<article className="card"><h2>{selected.caseCode} · {selected.status}</h2><p>{selected.categoryCode}: {selected.description}</p>
      {selected.overdue&&<div role="alert">Primera atención vencida desde {new Date(selected.responseDueAt).toLocaleString()}. Debe atender la secretaría responsable.</div>}
      <p>Primera atención: {selected.firstAttendedAt?new Date(selected.firstAttendedAt).toLocaleString():'pendiente'}</p>
      {canManage&&selected.status==='RECIBIDO'&&<><label className="field"><span>Registro de primera atención</span><textarea minLength={3} maxLength={1000} value={note} onChange={(event)=>setNote(event.currentTarget.value)}/></label>
        <button className="button button--primary" type="button" disabled={busy||note.trim().length<3} onClick={()=>{void perform(()=>
          request<ClaimCase>(`/claims/${selected.claimId}/attention`,{method:'POST',body:JSON.stringify({internalNote:note})}));}}>Registrar primera atención</button></>}
      {canManage&&transitions[selected.status]?.map((target)=><button key={target} className="button button--secondary" type="button" disabled={busy} onClick={()=>{void perform(()=>
        request<ClaimCase>(`/claims/${selected.claimId}/status`,{method:'POST',body:JSON.stringify({expectedStatus:selected.status,status:target})}));}}>Pasar reclamo a {target}</button>)}
      {canManage&&selected.status==='EN_ATENCION'&&<form onSubmit={resolution}><fieldset disabled={busy}><legend>Registrar solución propuesta</legend>
        <label className="field"><span>Tipo de resolución</span><select value={type} onChange={(event)=>setType(event.currentTarget.value)}><option value="NON_MONETARY">No monetaria</option><option value="MONETARY">Compensación monetaria</option></select></label>
        <label className="field"><span>Descripción de la resolución</span><textarea required minLength={3} maxLength={2000} value={description} onChange={(event)=>setDescription(event.currentTarget.value)}/></label>
        {type==='MONETARY'&&<><label className="field"><span>Compensación en PEN</span><input type="number" min=".01" step=".01" required value={amount} onChange={(event)=>setAmount(event.currentTarget.value)}/></label>
          <label className="field"><span>Medio de compensación</span><select value={method} onChange={(event)=>setMethod(event.currentTarget.value)}>{['CASH','CARD','YAPE','TRANSFER'].map((m)=><option key={m}>{m}</option>)}</select></label>
          <label className="field"><span>Referencia de operación de compensación</span><input required maxLength={100} value={reference} onChange={(event)=>setReference(event.currentTarget.value)}/></label>
          <p>No ingreses cuentas, tarjetas, CVV ni credenciales. Registrar esta propuesta no verifica un pago.</p></>}
        <button className="button button--primary">Registrar resolución propuesta</button>
      </fieldset></form>}
      {selected.resolutions.map((r)=><section key={r.resolutionId}><h3>Resolución {r.resolutionId} · {r.verificationStatus}</h3><p>{r.description} {r.amount!==null&&`· PEN ${Number(r.amount).toFixed(2)}`}</p>
        {canManage&&r.verificationStatus==='PENDING'&&<ClaimImageUpload claimId={selected.claimId} resolutionId={r.resolutionId} onUploaded={()=>{void refresh();}}/>}
        {canVerify&&r.verificationStatus==='PENDING'&&String(user?.userId)!==String(r.recordedByUserId)&&<>
          <label><input type="checkbox" checked={reviewed} onChange={(event)=>setReviewed(event.currentTarget.checked)}/>He revisado la evidencia y confirmado el pago real de esta compensación.</label>
          <button className="button button--primary" type="button" disabled={busy||!reviewed} onClick={()=>{void perform(()=>request<ClaimCase>(
            `/claims/${selected.claimId}/resolutions/${r.resolutionId}/verify`,{method:'POST',body:JSON.stringify({verified:true})}));}}>Verificar compensación {r.resolutionId}</button>
          <button className="button button--secondary" type="button" disabled={busy} onClick={()=>{void perform(()=>request<ClaimCase>(
            `/claims/${selected.claimId}/resolutions/${r.resolutionId}/verify`,{method:'POST',body:JSON.stringify({verified:false})}));}}>Rechazar evidencia {r.resolutionId}</button>
        </>}
      </section>)}
      {canManage&&selected.status!=='CERRADO'&&<ClaimImageUpload claimId={selected.claimId} onUploaded={()=>{void refresh();}}/>}
      <h3>Imágenes autorizadas</h3>{selected.attachments.map((a)=><p key={a.attachmentId}>{a.attachmentPurpose} · {a.fileSizeBytes} bytes <button
        className="button button--secondary" type="button" disabled={busy} onClick={()=>{void download(a.attachmentId);}}>Descargar evidencia {a.attachmentId}</button></p>)}
      <h3>Historial interno reciente</h3><ol>{selected.events.map((e)=><li key={e.claimEventId}>{new Date(e.occurredAt).toLocaleString()} · {e.eventType} {e.internalNote}</li>)}</ol>
    </article>}
  </section>;
}
