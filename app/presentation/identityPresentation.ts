import type { PermissionResponse, RoleResponse, UserResponse } from '../types/identity';

const ROLE_LABELS: Record<string, string> = {
  ADMIN: 'Administrador general',
  AGENCY_ADMIN: 'Administrador de agencia',
  SECRETARY: 'Secretaría',
  LOADER: 'Estiba',
  DRIVER: 'Conductor',
};

const PERMISSION_LABELS: Record<string, string> = {
  USERS_READ: 'Consultar usuarios',
  USERS_CREATE: 'Crear usuarios',
  USERS_UPDATE: 'Actualizar usuarios',
  USERS_ASSIGN_ROLE: 'Gestionar perfiles',
  ROLES_READ: 'Consultar perfiles',
  ROLES_PERMISSIONS_MANAGE: 'Gestionar permisos',
  PERMISSIONS_READ: 'Consultar permisos',
  AGENCIES_READ: 'Consultar agencias',
  AGENCIES_CREATE: 'Crear agencias',
  AGENCIES_UPDATE: 'Actualizar agencias',
  AGENCIES_ASSIGN_ADMIN: 'Asignar administrador de agencia',
  AGENCIES_CHANGE_STATUS: 'Activar y desactivar agencias',
  CLIENTS_READ: 'Buscar clientes',
  CLIENTS_CREATE: 'Registrar clientes y consultar RENIEC',
  CLIENTS_UPDATE: 'Actualizar contactos de clientes',
  DESTINATIONS_READ: 'Consultar destinos disponibles',
  QUOTES_CREATE: 'Cotizar envíos',
  TARIFFS_MANAGE: 'Configurar tarifas de rutas',
  SHIPMENTS_READ: 'Consultar envíos autorizados',
  SHIPMENTS_CREATE: 'Admitir envíos',
  SHIPMENTS_UPDATE: 'Corregir envíos',
  SHIPMENTS_CANCEL: 'Anular pre-registros',
  PAYMENTS_READ: 'Consultar intentos de pago',
  PAYMENTS_CREATE: 'Registrar cobros y conciliar pagos',
  RECEIPTS_READ: 'Consultar y descargar comprobantes',
  RECEIPTS_ISSUE: 'Solicitar emisión de comprobantes',
  DELIVERIES_CREATE: 'Recibir y entregar envíos en destino',
  LOAD_ORDERS_READ: 'Consultar órdenes de carga',
  LOAD_ORDERS_MANAGE: 'Gestionar carga y salida',
  LOAD_TRAIN: 'Registrar correcciones de entrenamiento',
  TRUCKS_MANAGE: 'Administrar vehículos',
  ML_READ: 'Consultar versiones y evaluaciones ML',
  ML_MANAGE: 'Preparar, entrenar y evaluar modelos',
  REPORTS_EXPORT: 'Exportar reportes operativos',
  PICKUPS_READ: 'Consultar recojos de agencia',
  PICKUPS_MANAGE: 'Registrar y actualizar recojos',
  CLAIMS_READ: 'Consultar reclamos y evidencias',
  CLAIMS_MANAGE: 'Atender reclamos y resoluciones',
  CLAIMS_VERIFY: 'Verificar compensaciones independientemente',
};

export const OPERATIONAL_ROLE_CODES = ['SECRETARY', 'LOADER', 'DRIVER'] as const;

export type AdminSection = 'users' | 'permissions' | 'agencies' | 'clients' | 'quotes' | 'shipments' | 'loading' | 'reports' | 'pickups' | 'claims';

export interface UserViewModel {
  id: number;
  username: string;
  fullName: string;
  phone: string;
  agencyLabel: string;
  statusLabel: string;
  statusTone: 'active' | 'inactive';
  roleCode: string | null;
  roleLabels: string[];
}

export interface RoleViewModel {
  id: number;
  code: string;
  label: string;
  description: string;
  statusLabel: string;
  statusTone: 'active' | 'inactive';
  permissionLabels: string[];
}

export function getRoleLabel(roleName: string): string {
  return ROLE_LABELS[roleName] || 'Perfil operativo';
}

export function getPermissionLabel(permissionName: string): string {
  return PERMISSION_LABELS[permissionName] || 'Permiso operativo';
}

export function toUserViewModel(user: UserResponse): UserViewModel {
  return {
    id: user.userId,
    username: user.username || 'Sin acceso',
    fullName: user.fullName,
    phone: user.phone,
    agencyLabel: user.agencyId === null ? 'Sin agencia' : 'Agencia asignada',
    statusLabel: user.isActive ? 'Activo' : 'Inactivo',
    statusTone: user.isActive ? 'active' : 'inactive',
    roleCode: user.roles[0] || null,
    roleLabels: user.roles.map(getRoleLabel),
  };
}

export function toRoleViewModel(role: RoleResponse, permissions: PermissionResponse[]): RoleViewModel {
  const knownPermissions = new Set(permissions.map((permission) => permission.permissionName));
  return {
    id: role.roleId,
    code: role.roleName,
    label: getRoleLabel(role.roleName),
    description: role.description,
    statusLabel: role.isActive ? 'Activo' : 'Inactivo',
    statusTone: role.isActive ? 'active' : 'inactive',
    permissionLabels: role.permissions
      .filter((permission) => knownPermissions.has(permission))
      .map(getPermissionLabel),
  };
}
