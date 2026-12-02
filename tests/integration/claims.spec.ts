import {expect,test,type Page} from '@playwright/test';
import {createLocalRoute} from './support/localRoute';

async function login(page:Page,username:string,password:string){
  await page.goto('/login');
  await page.getByLabel('Usuario',{exact:true}).fill(username);
  await page.getByLabel('Contraseña',{exact:true}).fill(password);
  await page.getByRole('button',{name:'Ingresar',exact:true}).click();
  await page.getByRole('button',{name:/^Reclamos Casos/}).click();
}

test('reclamo real: vínculo, imagen privada, atención y compensación con roles separados',async({page,request})=>{
  test.setTimeout(90_000);
  const api=process.env.IDENTITY_API_BASE_URL;
  test.skip(!api||!process.env.IDENTITY_TEST_USERNAME||!process.env.IDENTITY_TEST_PASSWORD,'Requires explicit local configuration.');
  const route=await createLocalRoute(request,api!);
  const suffix=Date.now().toString().slice(-9),doc='08'+Math.floor(Math.random()*1_000_000).toString().padStart(6,'0');
  const customer=await request.post(`${api}/clients`,{headers:route.headers,data:{documentType:'DNI',documentNumber:doc,fullName:'Reclamante sintético',phone:'000000000'}});
  expect(customer.status()).toBe(201);const clientId=(await customer.json()).clientId;
  const shipmentResponse=await request.post(`${api}/shipments/cash-on-delivery`,{headers:route.headers,data:{
    requestKey:crypto.randomUUID(),senderClientId:clientId,receiverClientId:clientId,originAgencyId:route.origin,destinationAgencyId:route.destination,
    collectionMode:'DESTINATION',weightKg:'1',lengthCm:'10',widthCm:'10',heightCm:'10',fragility:'BAJA',contentType:'OTROS',
    description:'Paquete sintético para reclamo',baseOrientation:'LARGO_ANCHO',deliveryPin:'1234',
  }});
  expect(shipmentResponse.status()).toBe(201);const shipment=await shipmentResponse.json();
  const roles=await(await request.get(`${api}/roles`,{headers:route.headers})).json();
  const secretRole=roles.find((r:{roleName:string})=>r.roleName==='SECRETARY').roleId;
  const adminRole=roles.find((r:{roleName:string})=>r.roleName==='AGENCY_ADMIN').roleId;
  const secretary={username:`claimsec${suffix}`,password:'SyntheticClaimBrowser123',fullName:'Secretaría sintética reclamos',phone:`05${suffix}`,roleId:secretRole};
  expect((await request.post(`${api}/agencies/${route.origin}/users`,{headers:route.headers,data:secretary})).status()).toBe(201);
  const permissions=await(await request.get(`${api}/permissions`,{headers:route.headers})).json();
  for(const p of permissions){
    if(['CLAIMS_READ','CLAIMS_MANAGE'].includes(p.permissionName))expect((await request.put(`${api}/roles/${secretRole}/permissions/${p.permissionId}`,{headers:route.headers})).status()).toBe(200);
    if(['CLAIMS_READ','CLAIMS_VERIFY'].includes(p.permissionName))expect((await request.put(`${api}/roles/${adminRole}/permissions/${p.permissionId}`,{headers:route.headers})).status()).toBe(200);
  }
  const users=await(await request.get(`${api}/agencies/${route.origin}/users`,{headers:route.headers})).json();
  const manager=users.find((u:{roles:string[]})=>u.roles.includes('AGENCY_ADMIN'));
  await page.goto(`/reclamos?codigo=${shipment.shipmentCode}`);
  await page.getByLabel('Documento del reclamante',{exact:true}).fill(doc);
  await page.getByLabel('Descripción del reclamo',{exact:true}).fill('Descripción sintética para validar el flujo de atención.');
  await expect(page.getByRole('button',{name:'Registrar reclamo validado',exact:true})).toBeDisabled();
  await page.getByRole('checkbox',{name:'Acepto el aviso de privacidad para la atención del reclamo.'}).check();
  const response=page.waitForResponse((r)=>r.url()===`${api}/public/claims`&&r.request().method()==='POST');
  await page.getByRole('button',{name:'Registrar reclamo validado',exact:true}).click();
  const createdResponse=await response;expect(createdResponse.status()).toBe(201);const created=await createdResponse.json();
  await expect(page.getByText(new RegExp(`Código de caso: ${created.caseCode}`))).toBeVisible();
  const image=await page.screenshot({type:'png',clip:{x:0,y:0,width:2,height:2}});
  await page.getByLabel('Imagen del reclamo',{exact:true}).setInputFiles({name:'sintetica.png',mimeType:'image/png',buffer:image});
  await page.getByRole('button',{name:'Adjuntar imagen del reclamo',exact:true}).click();
  await expect(page.getByText('Imagen validada, sin metadatos y almacenada de forma privada.')).toBeVisible();
  await page.getByLabel('Código de caso para consulta o imagen',{exact:true}).fill(created.caseCode);
  await page.getByRole('button',{name:'Consultar resumen del reclamo',exact:true}).click();
  await expect(page.getByText(new RegExp(`^${created.caseCode} · .*Recibido`))).toBeVisible();

  await login(page,secretary.username,secretary.password);
  await page.getByRole('button',{name:`Abrir caso ${created.caseCode}`,exact:true}).click();
  await page.getByLabel('Registro de primera atención',{exact:true}).fill('Atención sintética del caso en navegador.');
  await page.getByRole('button',{name:'Registrar primera atención',exact:true}).click();
  await expect(page.getByRole('button',{name:'Registrar primera atención',exact:true})).toHaveCount(0);
  await page.getByRole('combobox',{name:'Tipo de resolución',exact:true}).selectOption('MONETARY');
  await page.getByLabel('Descripción de la resolución',{exact:true}).fill('Compensación exclusivamente sintética para verificar separación de roles.');
  await page.getByLabel('Compensación en PEN',{exact:true}).fill('1.00');
  await page.getByLabel('Referencia de operación de compensación',{exact:true}).fill(`SYNTHETIC-${suffix}`);
  const proposedResponse=page.waitForResponse((r)=>r.url().endsWith('/resolutions')&&r.request().method()==='POST');
  await page.getByRole('button',{name:'Registrar resolución propuesta',exact:true}).click();
  const proposed=await proposedResponse;expect(proposed.status()).toBe(201);const detail=await proposed.json();
  const rid=detail.resolutions[0].resolutionId;
  await expect(page.getByRole('button',{name:`Verificar compensación ${rid}`,exact:true})).toHaveCount(0);
  await page.getByLabel(`Imagen de prueba para resolución ${rid}`,{exact:true}).setInputFiles({name:'prueba.png',mimeType:'image/png',buffer:image});
  await page.getByRole('button',{name:'Adjuntar prueba de compensación',exact:true}).click();
  await expect(page.getByText('Imagen validada, sin metadatos y almacenada de forma privada.')).toBeVisible();
  await page.getByRole('button',{name:'Cerrar sesión',exact:true}).last().click();
  await login(page,manager.username,'SyntheticBrowserPassword123');
  await page.getByRole('button',{name:`Abrir caso ${created.caseCode}`,exact:true}).click();
  expect((await request.post(`${api}/agencies/${route.origin}/deactivate`,{headers:route.headers})).status()).toBe(200);
  await page.getByRole('checkbox',{name:'He revisado la evidencia y confirmado el pago real de esta compensación.'}).check();
  const deniedResponse=page.waitForResponse((r)=>r.url().endsWith(`/resolutions/${rid}/verify`)&&r.request().method()==='POST');
  await page.getByRole('button',{name:`Verificar compensación ${rid}`,exact:true}).click();
  expect((await deniedResponse).status()).toBe(403);
  await expect(page.getByRole('alert')).toContainText('La operación requiere una agencia activa.');
  await expect(page.getByRole('heading',{name:`Resolución ${rid} · PENDING`,exact:true})).toBeVisible();
  expect((await request.post(`${api}/agencies/${route.origin}/activate`,{headers:route.headers})).status()).toBe(200);
  await page.getByRole('button',{name:`Verificar compensación ${rid}`,exact:true}).click();
  await expect(page.getByRole('heading',{name:`Resolución ${rid} · VERIFIED`,exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Cerrar sesión',exact:true}).last().click();
  await login(page,secretary.username,secretary.password);
  await page.getByRole('button',{name:`Abrir caso ${created.caseCode}`,exact:true}).click();
  await page.getByRole('button',{name:'Pasar reclamo a RESUELTO',exact:true}).click();
  await page.getByRole('button',{name:'Pasar reclamo a CERRADO',exact:true}).click();
  await expect(page.getByRole('heading',{name:`${created.caseCode} · CERRADO`,exact:true})).toBeVisible();
});
