import {useState,type FormEvent} from 'react';
import {ClaimForm} from '../components/management/ClaimForm';
import {ClaimImageUpload} from '../components/management/ClaimImageUpload';
import {getApiErrorMessage,requestPublic} from '../services/apiClient';
import type {ClaimSummary,PublicClaimCreated} from '../types/claims';

export function PublicClaimsPage(){
  const [mode,setMode]=useState('CASE'),[code,setCode]=useState(''),[document,setDocument]=useState(''),[type,setType]=useState('DNI');
  const [rows,setRows]=useState<ClaimSummary[]>([]),[access,setAccess]=useState<PublicClaimCreated|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const [resolutionId,setResolutionId]=useState('');
  async function search(event:FormEvent){
    event.preventDefault();setBusy(true);setError('');setRows([]);
    try{setRows(await requestPublic<ClaimSummary[]>('/public/claims/search',{method:'POST',body:JSON.stringify(
      mode==='CASE'?{caseCode:code}:{document:{documentType:type,documentNumber:document}})}));}
    catch(reason){setError(getApiErrorMessage(reason,'No se pudieron consultar los casos.'));}
    finally{setBusy(false);}
  }
  async function authorize(){
    setBusy(true);setError('');setAccess(null);
    try{setAccess(await requestPublic<PublicClaimCreated>('/public/claims/evidence-access',{method:'POST',body:JSON.stringify({
      caseCode:code,claimantDocument:{documentType:type,documentNumber:document},
    })}));}catch(reason){setError(getApiErrorMessage(reason,'No se pudo validar el vínculo documental.'));}
    finally{setBusy(false);}
  }
  return <section><h1>Reclamos y seguimiento de casos</h1><ClaimForm/>
    <article className="card"><h2>Consulta pública limitada</h2><p>Solo devuelve código, fecha y estado general. No publica descripciones, eventos, imágenes ni compensaciones.</p>
      {error&&<div role="alert">{error}</div>}<form onSubmit={search}><fieldset disabled={busy}>
        <label className="field"><span>Buscar reclamos por</span><select value={mode} onChange={(event)=>setMode(event.currentTarget.value)}><option value="CASE">Código de caso</option><option value="DOCUMENT">Documento asociado</option></select></label>
        <label className="field"><span>Código de caso para consulta o imagen</span><input value={code} onChange={(event)=>{setCode(event.currentTarget.value.toUpperCase());setAccess(null);}}/></label>
        <label className="field"><span>Tipo de documento para consulta</span><select value={type} onChange={(event)=>setType(event.currentTarget.value)}>{['DNI','RUC','CE','PASAPORTE'].map((t)=><option key={t}>{t}</option>)}</select></label>
        <label className="field"><span>Documento para consulta o autorización</span><input value={document} autoComplete="off" onChange={(event)=>{setDocument(event.currentTarget.value);setAccess(null);}}/></label>
        <button className="button button--primary">Consultar resumen del reclamo</button>
        <button className="button button--secondary" type="button" disabled={!code||!document} onClick={()=>{void authorize();}}>Autorizar imagen para mi caso</button>
      </fieldset></form>
      {rows.map((c)=><p key={c.caseCode}>{c.caseCode} · {new Date(c.createdAt).toLocaleString()} · {c.publicStatus}</p>)}
      {access&&<><label className="field"><span>ID de resolución comunicado por la agencia (opcional)</span><input type="number" min="1" value={resolutionId} onChange={(event)=>setResolutionId(event.currentTarget.value)}/></label>
        <ClaimImageUpload caseCode={access.caseCode} token={access.uploadToken} resolutionId={resolutionId?Number(resolutionId):undefined}/></>}
    </article><p><a href="/tracking">Tracking</a> · <a href="/login">Acceso del personal</a></p>
  </section>;
}
