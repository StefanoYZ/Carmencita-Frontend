export interface Agency {
  agencyId: number;
  agencyCode: string;
  district: string;
  province: string | null;
  department: string | null;
  address: string | null;
  phone: string;
  status: 'ACTIVA' | 'INACTIVA';
  administratorUserId: number | null;
}

export interface AgencyInput {
  district: string;
  province?: string | null;
  department?: string | null;
  address?: string | null;
  phone: string;
}

export interface AgencyAdministratorInput {
  username: string;
  fullName: string;
  phone: string;
  password: string;
}
