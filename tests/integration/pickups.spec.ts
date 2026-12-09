import {expect,test} from '@playwright/test';
import {createLocalRoute} from './support/localRoute';

test('recojo real: solicitud y transiciones autorizadas sin saltos',async({page,request})=>{
  const api=process.env.IDENTITY_API_BASE_URL,username=process.env.IDENTITY_TEST_USERNAME,password=process.env.IDENTITY_TEST_PASSWORD;
  test.skip(!api||!username||!password,'Requires explicit local configuration.');
  const route=await createLocalRoute(request,api!);
  const doc='07'+Math.floor(Math.random()*1_000_000).toString().padStart(6,'0');
  expect((await request.post(`${api}/clients`,{headers:route.headers,data:{documentType:'DNI',documentNumber:doc,fullName:'Solicitante recojo sintético',phone:'000000000'}})).status()).toBe(201);
  await page.goto('/login');
  await page.getByLabel('Usuario',{exact:true}).fill(username!);await page.getByLabel('Contraseña',{exact:true}).fill(password!);
  await page.getByRole('button',{name:'Ingresar',exact:true}).click();await page.getByRole('button',{name:/^Recojos/}).click();
  await page.getByLabel('Documento del solicitante de recojo',{exact:true}).fill(doc);
  await page.getByRole('button',{name:'Buscar solicitante de recojo',exact:true}).click();
  await expect(page.getByText(/Solicitante recojo sintético ·/)).toBeVisible();
  await page.getByLabel('Agencia de origen del recojo (ID)',{exact:true}).fill(String(route.origin));
  await page.getByLabel('Dirección del recojo',{exact:true}).fill('Dirección sintética de recojo');
  const response=page.waitForResponse((r)=>r.url()===`${api}/pickups`&&r.request().method()==='POST');
  await page.getByRole('button',{name:'Registrar solicitud de recojo',exact:true}).click();
  const created=await response;expect(created.status()).toBe(201);const pickup=await created.json();
  const selectedPickup=page.getByRole('region',{name:`Recojo ${pickup.pickupCode}`,exact:true});
  await expect(page.getByRole('status')).toHaveText('Solicitud de recojo actualizada.');
  for(const target of ['ACCEPTED','EN_ROUTE','COLLECTED']){
    await page.getByRole('button',{name:`${target} ${pickup.pickupCode}`,exact:true}).click();
    await expect(selectedPickup.getByText(new RegExp(`${target} · Dirección sintética de recojo`))).toBeVisible();
  }
  await expect(page.getByRole('button',{name:`CANCELED ${pickup.pickupCode}`,exact:true})).toHaveCount(0);
});
