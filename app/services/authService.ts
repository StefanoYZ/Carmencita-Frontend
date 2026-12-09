import { request, settlePendingRefresh } from './apiClient';
import type { AuthResponse, AuthUser } from '../types/identity';

export async function login(username: string, password: string): Promise<AuthResponse> {
  // Finish any old rotation before the server establishes the new login cookie.
  await settlePendingRefresh();
  return request<AuthResponse>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
}

export async function logout(): Promise<void> {
  await settlePendingRefresh();
  return request<void>('/auth/logout', { method: 'POST' });
}

export function getAuthenticatedUser(): Promise<{ user: AuthUser }> {
  return request<{ user: AuthUser }>('/auth/me');
}
