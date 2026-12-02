import { request } from './apiClient';
import type { Client, ClientContact, ClientDocument, Destination } from '../types/clients';

export const searchClient = (document: ClientDocument) => request<Client>('/clients/search', {
  method: 'POST', body: JSON.stringify(document),
});
export const createClient = (payload: ClientContact & ClientDocument) => request<Client>('/clients', {
  method: 'POST', body: JSON.stringify(payload),
});
export const updateClient = (id: number, payload: ClientContact) => request<Client>(`/clients/${id}`, {
  method: 'PATCH', body: JSON.stringify(payload),
});
export const lookupIdentity = (dni: string) => request<{ documentNumber: string; fullName: string }>('/clients/identity-lookup', {
  method: 'POST', body: JSON.stringify({ dni }),
});
export const listDestinations = () => request<Destination[]>('/destinations');
