import { request, requestPublic } from './apiClient';
import type { ClientInput, PreRegistrationResult, Shipment, ShipmentCargo } from '../types/shipments';

export const listShipments = (offset = 0) => request<Shipment[]>(`/shipments?offset=${offset}&limit=50`);
export const getShipment = (id: number) => request<Shipment>(`/shipments/${id}`);
export const registerCashOnDelivery = (input: ShipmentCargo & {
  senderClientId: number; receiverClientId: number; requestKey: string; deliveryPin: string; collectionMode: 'DESTINATION';
}) => request<Shipment>('/shipments/cash-on-delivery', { method: 'POST', body: JSON.stringify(input) });
export const updateShipment = (id: number, input: ShipmentCargo & { senderClientId: number; receiverClientId: number }) => request<Shipment>(
  `/shipments/${id}`, { method: 'PUT', body: JSON.stringify(input) },
);
export const admitShipment = (id: number) => request<Shipment>(`/shipments/${id}/admit`, { method: 'POST' });
export const cancelShipment = (id: number, reasonCode: 'ANULADO_SECRETARIA' | 'ANULADO_AGENCIA_INACTIVA', customerDeclinesAgencyChange: boolean) => request<Shipment>(
  `/shipments/${id}/cancel`, { method: 'POST', body: JSON.stringify({ reasonCode, customerDeclinesAgencyChange }) },
);
export const preregisterShipment = (input: ShipmentCargo & {
  sender: ClientInput; receiver: ClientInput; requestKey: string; deliveryPin: string;
  collectionMode: 'ORIGIN' | 'DESTINATION'; privacyAccepted: true; privacyNoticeVersion: string;
}) => requestPublic<PreRegistrationResult>('/public/pre-registrations', { method: 'POST', body: JSON.stringify(input) });
