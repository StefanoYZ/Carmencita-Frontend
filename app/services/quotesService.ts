import { request, requestPublic } from './apiClient';
import type { Destination } from '../types/clients';
import type { Quote, QuoteInput, Tariff, TariffRates } from '../types/quotes';

export const quoteDestinations = () => requestPublic<Destination[]>('/public/destinations');
export const calculateQuote = (input: QuoteInput, publicMode: boolean) => (publicMode ? requestPublic : request)<Quote>(
  publicMode ? '/public/quotes' : '/quotes', { method: 'POST', body: JSON.stringify(input) },
);
export const listTariffs = () => request<Tariff[]>('/tariffs');
export const createTariff = (input: TariffRates & { originAgencyId: number; destinationAgencyId: number }) => request<Tariff>(
  '/tariffs', { method: 'POST', body: JSON.stringify(input) },
);
