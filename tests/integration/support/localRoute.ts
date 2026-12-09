import { expect, type APIRequestContext } from '@playwright/test';

export async function createLocalRoute(request: APIRequestContext, api: string) {
  if (!['localhost', '127.0.0.1'].includes(new URL(api).hostname)) throw new Error('Integration writes are restricted to local services.');
  const login = await request.post(`${api}/auth/login`, { data: {
    username: process.env.IDENTITY_TEST_USERNAME, password: process.env.IDENTITY_TEST_PASSWORD,
  } });
  expect(login.status()).toBe(200);
  const headers = { Authorization: `Bearer ${(await login.json()).accessToken}` };
  const suffix = Date.now().toString().slice(-9);
  const ids: number[] = [];
  for (const index of [0, 1]) {
    const created = await request.post(`${api}/agencies`, { headers, data: { district: `Envíos ${index} ${suffix}`, phone: '000000000' } });
    expect(created.status()).toBe(201);
    const agency = await created.json();
    ids.push(agency.agencyId);
    expect((await request.post(`${api}/agencies/${agency.agencyId}/agency-admin`, { headers, data: {
      username: `shipadmin${index}${suffix}`, fullName: 'Administración sintética',
      phone: `02${index}${suffix}`, password: 'SyntheticBrowserPassword123',
    } })).status()).toBe(201);
    expect((await request.post(`${api}/agencies/${agency.agencyId}/activate`, { headers })).status()).toBe(200);
  }
  expect((await request.post(`${api}/tariffs`, { headers, data: {
    originAgencyId: ids[0], destinationAgencyId: ids[1], baseRate: '10', weightRate: '2', volumeRate: '20',
    mediumSurcharge: '5', highSurcharge: '10', igvRate: '0.18',
  } })).status()).toBe(201);
  return { origin: ids[0], destination: ids[1], headers };
}
