import { request, requestPublic } from './apiClient';
import type { AgencyCollection, Payment, PaymentContext, PaymentLookup, PublicPaymentResult } from '../types/payments';
import type { Shipment, ShipmentCargo } from '../types/shipments';

export const listPayments = (id: number) => request<Payment[]>(`/shipments/${id}/payments`);
export const collectInAgency = (id: number, payload: AgencyCollection) => request<Payment>(
  `/shipments/${id}/agency-payment`, { method: 'POST', body: JSON.stringify(payload) },
);
export const registerPrepaidShipment = (payload: ShipmentCargo & {
  requestKey: string; senderClientId: number; receiverClientId: number; deliveryPin: string; payment: AgencyCollection;
}) => request<Shipment>('/shipments/prepaid', { method: 'POST', body: JSON.stringify(payload) });
export const reconcilePayment = (id: number) => request<Payment>(`/payments/${id}/reconcile`, { method: 'POST' });
export const getPaymentOptions = () => requestPublic<{ enabled: boolean; publicKey: string | null; mode: 'SANDBOX' }>('/public/payment-options');
export const getPaymentContext = (lookup: PaymentLookup) => requestPublic<PaymentContext>('/public/payment-context', { method: 'POST', body: JSON.stringify(lookup) });
export const submitOnlinePayment = (input: PaymentLookup & {
  requestKey: string; paymentMethod: 'CARD' | 'YAPE'; paymentMethodId: string; providerToken: string; payerEmail: string;
}) => requestPublic<PublicPaymentResult>('/public/payments', { method: 'POST', body: JSON.stringify(input) });
export const refreshPaymentStatus = (input: PaymentLookup & { requestKey: string }) => requestPublic<PublicPaymentResult>('/public/payment-status', { method: 'POST', body: JSON.stringify(input) });
