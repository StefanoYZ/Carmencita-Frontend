import { useState } from 'react';
import { getPermissionLabel, getRoleLabel } from '../../presentation/identityPresentation';
import { request, getApiErrorMessage } from '../../services/apiClient';
import type { PermissionResponse, RoleResponse } from '../../types/identity';

export function PermissionAssignments({ roles, permissions, onUpdate }: {
  roles: RoleResponse[]; permissions: PermissionResponse[]; onUpdate: (role: RoleResponse) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const eligible = roles.filter((role) => role.roleName !== 'ADMIN' && permissions.some((permission) => permission.assignableRoles?.includes(role.roleName)));

  async function change(role: RoleResponse, permission: PermissionResponse, granted: boolean) {
    setBusy(true);
    setError('');
    try {
      const updated = await request<RoleResponse>(`/roles/${role.roleId}/permissions/${permission.permissionId}`, { method: granted ? 'PUT' : 'DELETE' });
      onUpdate(updated);
    } catch (reason) {
      setError(getApiErrorMessage(reason, 'No se pudo actualizar la asignación.'));
    } finally {
      setBusy(false);
    }
  }

  return <article className="card">
    <h2>Asignaciones elegibles</h2>
    <p>El administrador global permanece protegido. Solo se muestran combinaciones autorizadas por el servidor.</p>
    {error && <div role="alert" className="alert alert--error">{error}</div>}
    {eligible.map((role) => <fieldset disabled={busy} key={role.roleId}>
      <legend>{getRoleLabel(role.roleName)}</legend>
      {permissions.filter((permission) => permission.assignableRoles?.includes(role.roleName)).map((permission) => (
        <label key={permission.permissionId}>
          <input type="checkbox" checked={role.permissions.includes(permission.permissionName)}
            onChange={(event) => { void change(role, permission, event.currentTarget.checked); }} />
          {getPermissionLabel(permission.permissionName)}
        </label>
      ))}
    </fieldset>)}
    {!eligible.length && <p>No hay asignaciones elegibles disponibles.</p>}
  </article>;
}
