import {useState,type FormEvent} from 'react';
import {getApiErrorMessage,request,requestPublic} from '../../services/apiClient';

export function ClaimImageUpload({claimId,caseCode,token,resolutionId,onUploaded}:{claimId?:number;caseCode?:string;token?:string;resolutionId?:number;onUploaded?:()=>void}) {
  const [file,setFile]=useState<File|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[message,setMessage]=useState('');
  async function upload(event:FormEvent){
    event.preventDefault();if(!file)return;setBusy(true);setError('');setMessage('');
    try{
      const extension=file.name.split('.').pop()?.toLowerCase()??'';
      if(!['jpg','jpeg','png','webp'].includes(extension)||file.size>10*1024*1024)throw new Error('Usa JPG, PNG o WebP de hasta 10 MiB.');
      const mime=file.type||({jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp'} as Record<string,string>)[extension];
      const path=claimId?`/claims/${claimId}/attachments?extension=${extension}${resolutionId?`&resolutionId=${resolutionId}`:''}`
        :`/public/claims/${caseCode}/attachments?extension=${extension}${resolutionId?`&resolutionId=${resolutionId}`:''}`;
      const headers:Record<string,string>={'Content-Type':mime};if(token)headers['X-Claim-Capability']=token;
      await (claimId?request:requestPublic)(path,{method:'POST',headers,body:file});
      setMessage('Imagen validada, sin metadatos y almacenada de forma privada.');setFile(null);onUploaded?.();
    }catch(reason){setError(getApiErrorMessage(reason,'No se pudo adjuntar la imagen.'));}
    finally{setBusy(false);}
  }
  return <form onSubmit={upload}><fieldset disabled={busy}><legend>{resolutionId?'Prueba del pago de compensación':'Imagen de evidencia del reclamo'}</legend>
    <p>JPEG, PNG o WebP hasta 10 MiB. El servidor verifica contenido y elimina EXIF/GPS; el nombre original no se conserva.</p>
    <label className="field"><span>{resolutionId?`Imagen de prueba para resolución ${resolutionId}`:'Imagen del reclamo'}</span><input type="file" accept="image/jpeg,image/png,image/webp" required onChange={(event)=>setFile(event.currentTarget.files?.[0]??null)}/></label>
    <button className="button button--secondary" disabled={!file}>{resolutionId?'Adjuntar prueba de compensación':'Adjuntar imagen del reclamo'}</button>
  </fieldset>{error&&<div role="alert">{error}</div>}{message&&<p role="status">{message}</p>}</form>;
}
