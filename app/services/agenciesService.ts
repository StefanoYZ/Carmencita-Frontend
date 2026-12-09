import { request } from './apiClient';
import type { Agency, AgencyAdministratorInput, AgencyInput } from '../types/agencies';
import type { UserResponse } from '../types/identity';

export const listAgencies = () => request<Agency[]>('/agencies');
export const createAgency = (payload: AgencyInput) => request<Agency>('/agencies', { method: 'POST', body: JSON.stringify(payload) });
export const updateAgency = (id: number, payload: Partial<AgencyInput>) => request<Agency>(`/agencies/${id}`, { method: 'PATCH', body: JSON.stringify(payload) });
export const changeAgencyStatus = (agency: Agency) => request<Agency>(
  `/agencies/${agency.agencyId}/${agency.status === 'ACTIVA' ? 'deactivate' : 'activate'}`, { method: 'POST' },
);
export const assignAgencyAdministrator = (agency: Agency, payload: AgencyAdministratorInput) => request<Agency>(
  `/agencies/${agency.agencyId}/agency-admin`,
  { method: agency.administratorUserId === null ? 'POST' : 'PUT', body: JSON.stringify(payload) },
);
export const listAgencyUsers = (id: number) => request<UserResponse[]>(`/agencies/${id}/users`);
export const createAgencyUser = (id: number, payload: {
  fullName: string; phone: string; roleId: number; username?: string; password?: string;
}) => request<UserResponse>(`/agencies/${id}/users`, { method: 'POST', body: JSON.stringify(payload) });
