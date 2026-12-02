import { useState, type FormEvent } from 'react';
import type { UserResponse } from '../../types/identity';

export function UserEditor({ user, busy, onCancel, onSave }: {
  user: UserResponse; busy: boolean; onCancel: () => void;
  onSave: (payload: { fullName: string; phone: string; password?: string }) => Promise<void>;
}) {
  const [fullName, setFullName] = useState(user.fullName);
  const [phone, setPhone] = useState(user.phone);
  const [password, setPassword] = useState('');
  const authenticating = user.canAuthenticate ?? !user.roles.includes('DRIVER');
  function submit(event: FormEvent) {
    event.preventDefault();
    void onSave({ fullName, phone, ...(authenticating && password ? { password } : {}) });
  }
  return <article className="card">
    <h2>Editar identidad interna</h2>
    <form className="form-grid" onSubmit={submit}>
      <label className="field"><span>Nuevo nombre completo</span><input required maxLength={100} value={fullName} onChange={(event) => setFullName(event.currentTarget.value)} /></label>
      <label className="field"><span>Nuevo teléfono</span><input required maxLength={15} value={phone} onChange={(event) => setPhone(event.currentTarget.value)} /></label>
      {authenticating && <label className="field"><span>Nueva contraseña (opcional)</span><input autoComplete="new-password" type="password" minLength={8} maxLength={30} value={password} onChange={(event) => setPassword(event.currentTarget.value)} /></label>}
      <button className="button button--primary" type="submit" disabled={busy}>Guardar identidad</button>
      <button className="button button--secondary" type="button" disabled={busy} onClick={onCancel}>Cancelar edición</button>
    </form>
  </article>;
}
