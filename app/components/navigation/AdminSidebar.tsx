import { NavigationIcon } from './NavigationIcon';
import { getRoleLabel, type AdminSection } from '../../presentation/identityPresentation';
import type { AuthUser } from '../../types/identity';

interface AdminSidebarProps {
  activeSection: AdminSection;
  user: AuthUser | null;
  onSectionChange: (section: AdminSection) => void;
  onLogout: () => void;
}

const navigationItems: Array<{ id: AdminSection; label: string; description: string }> = [
  { id: 'users', label: 'Usuarios', description: 'Cuentas internas' },
  { id: 'permissions', label: 'Perfiles y permisos', description: 'Accesos del sistema' },
  { id: 'agencies', label: 'Agencias', description: 'Organización y usuarios' },
  { id: 'clients', label: 'Clientes y destinos', description: 'Contactos e identidad' },
  { id: 'quotes', label: 'Cotización', description: 'Rutas, carga y tarifas' },
  { id: 'shipments', label: 'Envíos', description: 'Admisión y pre-registros' },
  { id: 'loading', label: 'Carga y acomodo', description: 'Vehículos, órdenes y 3D' },
  { id: 'reports', label: 'Reportes', description: 'Exportación operativa' },
  { id: 'pickups', label: 'Recojos', description: 'Solicitudes externas' },
  { id: 'claims', label: 'Reclamos', description: 'Casos, atención y evidencia' },
];

function getInitials(user: AuthUser | null): string {
  const name = user?.fullName || user?.username || '';
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.length ? `${parts[0][0]}${parts[1]?.[0] || ''}`.toUpperCase() : 'U';
}

export function AdminSidebar({ activeSection, user, onSectionChange, onLogout }: AdminSidebarProps) {
  return (
    <aside className="admin-sidebar">
      <div className="admin-sidebar__brand">
        <img src="/brand/logo.webp" alt="Carmencita Express Cargo" width="866" height="288" />
        <span>Gestión interna</span>
      </div>

      <nav className="admin-sidebar__nav" aria-label="Secciones de administración">
        {navigationItems.filter((item) => {
          if (item.id === 'agencies') return user?.permissions.includes('AGENCIES_READ');
          if (item.id === 'clients') return user?.permissions.some((permission) => ['CLIENTS_READ', 'CLIENTS_CREATE', 'CLIENTS_UPDATE', 'DESTINATIONS_READ'].includes(permission));
          if (item.id === 'quotes') return user?.permissions.some((permission) => ['QUOTES_CREATE', 'TARIFFS_MANAGE'].includes(permission));
          if (item.id === 'shipments') return user?.permissions.some((permission) => ['SHIPMENTS_READ', 'SHIPMENTS_CREATE', 'SHIPMENTS_UPDATE', 'SHIPMENTS_CANCEL'].includes(permission));
          if (item.id === 'loading') return user?.permissions.includes('LOAD_ORDERS_READ');
          if (item.id === 'reports') return user?.permissions.includes('REPORTS_EXPORT');
          if (item.id === 'pickups') return user?.permissions.some((p)=>['PICKUPS_READ','PICKUPS_MANAGE'].includes(p));
          if (item.id === 'claims') return user?.permissions.includes('CLAIMS_READ');
          return true;
        }).map((item) => (
          <button
            className={`sidebar-link ${activeSection === item.id ? 'sidebar-link--active' : ''}`}
            key={item.id}
            type="button"
            aria-current={activeSection === item.id ? 'page' : undefined}
            onClick={() => onSectionChange(item.id)}
          >
            <span className="sidebar-link__icon"><NavigationIcon name={item.id} /></span>
            <span className="sidebar-link__copy"><strong>{item.label}</strong><small>{item.description}</small></span>
          </button>
        ))}
      </nav>

      <div className="admin-sidebar__footer">
        <div className="sidebar-profile">
          <span className="sidebar-profile__avatar">{getInitials(user)}</span>
          <span className="sidebar-profile__copy"><strong>{user?.fullName || user?.username}</strong><small>{user?.roles.map(getRoleLabel).join(', ') || 'Cuenta interna'}</small></span>
        </div>
        <button className="sidebar-logout" type="button" onClick={onLogout}>Cerrar sesión</button>
      </div>
    </aside>
  );
}
