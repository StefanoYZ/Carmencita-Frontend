import type { ClientDocument } from './clients';

export type PaymentMethod = 'CASH' | 'CARD' | 'YAPE';
export interface AgencyCollection {
  requestKey: string;
  paymentMethod: PaymentMethod;
  externalReference: string | null;
  collected: true;
}
export interface Payment {
  paymentId: number;
  shipmentId: number;
  paymentChannel: 'ONLINE' | 'AGENCY';
  paymentMethod: PaymentMethod;
  payerClientId: number;
  paymentProvider: string | null;
  externalReference: string | null;
  amount: string;
  paymentStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  resultCode: string | null;
  startedAt: string;
  completedAt: string | null;
}
export interface PaymentLookup {
  preRegistrationCode: string;
  senderDocument: ClientDocument;
}
export interface PaymentContext {
  amount: string;
  currency: 'PEN';
  canPay: boolean;
  pendingRequestKey: string | null;
}
export interface PublicPaymentResult {
  requestKey: string;
  paymentStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  amount: string;
  currency: 'PEN';
  shipmentCode: string | null;
}
