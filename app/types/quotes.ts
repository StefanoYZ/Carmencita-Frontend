export interface QuoteInput {
  originAgencyId: number;
  destinationAgencyId: number;
  weightKg: string;
  lengthCm: string;
  widthCm: string;
  heightCm: string;
  fragility: 'BAJA' | 'MEDIA' | 'ALTA';
}
export interface Quote {
  tariffId: number;
  tariffVersion: number;
  baseRate: string;
  weightCost: string;
  volumeM3: string;
  volumeCost: string;
  fragilitySurcharge: string;
  subtotal: string;
  igvRate: string;
  igv: string;
  total: string;
  currency: 'PEN';
}
export interface TariffRates {
  baseRate: string;
  weightRate: string;
  volumeRate: string;
  mediumSurcharge: string;
  highSurcharge: string;
  igvRate: string;
}
export interface Tariff extends TariffRates {
  tariffId: number;
  originAgencyId: number;
  destinationAgencyId: number;
  version: number;
  isActive: boolean;
}
