export type DocumentType = 'DNI' | 'RUC' | 'CE' | 'PASAPORTE';
export interface ClientDocument {
  documentType: DocumentType;
  documentNumber: string;
}
export interface ClientContact {
  fullName: string;
  phone: string;
  email: string | null;
}
export interface Client extends ClientDocument, ClientContact {
  clientId: number;
  createdAt: string;
  updatedAt: string;
}
export interface Destination {
  agencyId: number;
  agencyCode: string;
  district: string;
  province: string | null;
  department: string | null;
}
