import {useEffect,useRef,useState} from 'react';
import {getApiErrorMessage,requestPublic} from '../../services/apiClient';
interface Guide {ready:boolean;missingFields:string[];message:string;classification:string;providerStatus:string;quote:{total:string}|null}
const labels:Record<string,string>={originAgencyId:'agencia de origen',destinationAgencyId:'agencia de destino',weightKg:'peso',lengthCm:'largo',widthCm:'ancho',heightCm:'alto',fragility:'fragilidad',sender:'datos del remitente',receiver:'datos del destinatario',deliveryPin:'clave de entrega',privacyAccepted:'aceptación del aviso',description:'descripción',contentType:'categoría',baseOrientation:'cara base',package:'coherencia de categoría, peso y orientación'};
export function AssistantGuide({intent,draft}:{intent:'QUOTE'|'PREREGISTER';draft:object}) {
  const [result,setResult]=useState<Guide|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState('');
  const signature=JSON.stringify(draft);
  const currentSignature=useRef(signature);
  currentSignature.current=signature;
  useEffect(()=>{setResult(null);setError('');},[signature]);
  async function guide(){
    setBusy(true);setError('');
    try{
      const value=await requestPublic<Guide>('/public/assistant/guide',{method:'POST',body:JSON.stringify({intent,draft})});
      if(currentSignature.current===signature)setResult(value);
    }
    catch(reason){setError(getApiErrorMessage(reason,'El asistente no está disponible; puedes continuar con el formulario validado.'));}
    finally{setBusy(false);}
  }
  return <aside className="card"><h2>Ayuda paso a paso</h2><p>Solicita el siguiente dato faltante o revisa el resumen. Nunca registra ni paga sin tu confirmación. No enviamos nombres, documentos, teléfonos, claves ni texto libre a Groq.</p>
    <button className="button button--secondary" type="button" disabled={busy} onClick={()=>{void guide();}}>Ayudar con los datos del envío</button>
    {error&&<div role="alert">{error}</div>}{result&&<div role="status">
      <p>{result.ready?result.message:`Siguiente paso: ${labels[result.missingFields[0]?.split('.')[0]]??result.missingFields[0]}. Completa o corrige ese campo y vuelve a pedir ayuda.`}</p>
      {result.ready&&<><p>Total de referencia: S/ {Number(result.quote?.total??0).toFixed(2)}</p>
        {intent==='PREREGISTER'&&<p>Clasificación orientativa: {result.classification} · {result.providerStatus}. La confirmación depende de las reglas deterministas.</p>}</>}
    </div>}
  </aside>;
}
