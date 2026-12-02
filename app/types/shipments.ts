import type { ClientContact, ClientDocument } from './clients';
import type { QuoteInput } from './quotes';

export type ContentType = 'DOCUMENTOS' | 'ALIMENTOS' | 'ELECTRODOMESTICOS' | 'MEDICAMENTOS' | 'OTROS';
export type BaseOrientation = 'LARGO_ANCHO' | 'LARGO_ALTO' | 'ANCHO_ALTO';
export interface ShipmentCargo extends QuoteInput {
  description: string;
  contentType: ContentType;
  baseOrientation: BaseOrientation | null;
}
export interface Shipment extends ShipmentCargo {
  shipmentId: number;
  shipmentCode: string | null;
  preRegistrationCode: string | null;
  shipmentStatus: 'PRE_REGISTRADA' | 'REGISTRADA' | 'EN_PREPARACION' | 'EN_TRANSITO' | 'EN_DESTINO' | 'ENTREGADA' | 'ANULADA';
  collectionMode: 'ORIGIN' | 'DESTINATION';
  senderClientId: number;
  receiverClientId: number;
  senderPhone: string;
  receiverPhone: string;
  preRegisteredAt: string | null;
  registeredAt: string | null;
  canceledAt: string | null;
  cancellationReasonCode: string | null;
  total: string;
  priceLocked: boolean;
  agenciesActive: boolean;
}
export interface PreRegistrationResult {
  preRegistrationCode: string;
  expiresAt: string;
  total: string;
  currency: 'PEN';
}
export type ClientInput = ClientDocument & ClientContact;
export const emptyShipmentCargo: ShipmentCargo = {
  originAgencyId: 0, destinationAgencyId: 0, weightKg: '', lengthCm: '', widthCm: '', heightCm: '',
  fragility: 'BAJA', contentType: 'OTROS', description: '', baseOrientation: 'LARGO_ANCHO',
};
export function cargoOf(shipment: Shipment): ShipmentCargo {
  return {
    originAgencyId: shipment.originAgencyId, destinationAgencyId: shipment.destinationAgencyId,
    weightKg: shipment.weightKg, lengthCm: shipment.lengthCm, widthCm: shipment.widthCm, heightCm: shipment.heightCm,
    fragility: shipment.fragility, contentType: shipment.contentType, description: shipment.description,
    baseOrientation: shipment.baseOrientation,
  };
}
