import {useState,type FormEvent} from 'react';
import {getApiErrorMessage,request,requestPublic} from '../../services/apiClient';
import type {ClaimCase,PublicClaimCreated} from '../../types/claims';
import {ClaimImageUpload} from './ClaimImageUpload';

export function ClaimForm({internal=false,onCreated}:{internal?:boolean;onCreated?:(claim:ClaimCase)=>void}) {
  const [code,setCode]=useState(()=>new URLSearchParams(location.search).get('codigo')??''),[role,setRole]=useState('SENDER');
  const [type,setType]=useState('DNI'),[document,setDocument]=useState(''),[category,setCategory]=useState('SERVICIO');
  const [description,setDescription]=useState(''),[solution,setSolution]=useState(''),[accepted,setAccepted]=useState(false);
  const [requestKey,setRequestKey]=useState(()=>crypto.randomUUID()),[created,setCreated]=useState<PublicClaimCreated|null>(null);
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  async function submit(event:FormEvent){
    event.preventDefault();if(!accepted)return;setBusy(true);setError('');
    const body={requestKey,shipmentCode:code,claimantRole:role,claimantDocument:{documentType:type,documentNumber:document},
      categoryCode:category,description,requestedSolution:solution||null,privacyAccepted:true,privacyNoticeVersion:'2026-12-02'};
    try{
      if(internal){onCreated?.(await request<ClaimCase>('/claims',{method:'POST',body:JSON.stringify(body)}));setRequestKey(crypto.randomUUID());}
      else setCreated(await requestPublic<PublicClaimCreated>('/public/claims',{method:'POST',body:JSON.stringify(body)}));
    }catch(reason){setError(getApiErrorMessage(reason,'No se pudo registrar el reclamo.'));}
    finally{setBusy(false);}
  }
  if(created)return <article className="card"><h2>Reclamo registrado</h2><p role="status">Código de caso: {created.caseCode} · {created.publicStatus}</p>
    <p>Conserva el código. El permiso de adjuntar imágenes vence a los quince minutos; no habilita leer el expediente.</p>
    <ClaimImageUpload caseCode={created.caseCode} token={created.uploadToken}/>
    <button type="button" className="button button--secondary" onClick={()=>{setCreated(null);setRequestKey(crypto.randomUUID());}}>Registrar otro reclamo</button>
  </article>;
  return <article className="card"><h2>{internal?'Reclamo presencial':'Nuevo reclamo'}</h2>{error&&<div role="alert">{error}</div>}
    <form onSubmit={submit}><fieldset disabled={busy}><div className="form-grid">
      <label className="field"><span>Código de envío reclamado</span><input required pattern="L[0-9]{9,14}" value={code} onChange={(event)=>setCode(event.currentTarget.value.toUpperCase())}/></label>
      <label className="field"><span>Reclamar como</span><select value={role} onChange={(event)=>setRole(event.currentTarget.value)}><option value="SENDER">Remitente</option><option value="RECIPIENT">Destinatario</option></select></label>
      <label className="field"><span>Tipo de documento del reclamante</span><select value={type} onChange={(event)=>setType(event.currentTarget.value)}>{['DNI','RUC','CE','PASAPORTE'].map((t)=><option key={t}>{t}</option>)}</select></label>
      <label className="field"><span>Documento del reclamante</span><input required maxLength={20} autoComplete="off" value={document} onChange={(event)=>setDocument(event.currentTarget.value)}/></label>
      <label className="field"><span>Categoría del reclamo</span><select value={category} onChange={(event)=>setCategory(event.currentTarget.value)}>{['DANIO','PERDIDA','RETRASO','SERVICIO','OTRO'].map((c)=><option key={c}>{c}</option>)}</select></label>
    </div><p>El remitente está seleccionado inicialmente. El destinatario puede reclamar validando su propio documento vinculado; no se revela información a terceros.</p>
      <label className="field"><span>Descripción del reclamo</span><textarea required minLength={10} maxLength={4000} value={description} onChange={(event)=>setDescription(event.currentTarget.value)}/></label>
      <label className="field"><span>Solución solicitada (opcional)</span><textarea maxLength={2000} value={solution} onChange={(event)=>setSolution(event.currentTarget.value)}/></label>
      <p>Aviso de reclamos, versión 2026-12-02: los datos y evidencias se usan para atender este caso. El expediente se conserva hasta 24 meses después del cierre, salvo obligaciones legales superiores.</p>
      <label><input type="checkbox" checked={accepted} onChange={(event)=>setAccepted(event.currentTarget.checked)} required/>Acepto el aviso de privacidad para la atención del reclamo.</label>
      <button className="button button--primary" disabled={!accepted}>Registrar reclamo validado</button>
    </fieldset></form>
  </article>;
}
