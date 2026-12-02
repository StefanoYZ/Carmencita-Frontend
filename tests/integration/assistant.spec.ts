import {expect,test} from '@playwright/test';

test('asistente real guía sin sesión y no confirma ni cobra por sí mismo',async({page})=>{
  const api=process.env.IDENTITY_API_BASE_URL;
  test.skip(!api,'Requires explicit local configuration.');
  if(!['localhost','127.0.0.1'].includes(new URL(api!).hostname))throw new Error('Local only.');
  await page.goto('/cotizar');
  await page.getByRole('button',{name:'Ayudar con los datos del envío',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('Siguiente paso: peso');
  await page.goto('/pre-registro');
  await page.getByRole('button',{name:'Ayudar con los datos del envío',exact:true}).click();
  await expect(page.getByRole('status')).toContainText('Completa o corrige');
  await expect(page.getByRole('heading',{name:'Pre-registro creado',exact:true})).toHaveCount(0);
});
