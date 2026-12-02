import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { LoginPage } from '../pages/LoginPage';
import { ManagementPage } from '../pages/ManagementPage';
import { QuotesPage } from '../pages/QuotesPage';
import { PreRegistrationPage } from '../pages/PreRegistrationPage';
import { PublicPaymentPage } from '../pages/PublicPaymentPage';
import { TrackingPage } from '../pages/TrackingPage';
import { PublicClaimsPage } from '../pages/PublicClaimsPage';

function getPath(): string {
  return window.location.pathname;
}

export function AppRouter() {
  const { isAuthenticated, isInitializing, logout } = useAuth();
  const [path, setPath] = useState(getPath);

  useEffect(() => {
    const handlePopState = () => setPath(getPath());
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  function navigate(to: string) {
    window.history.pushState({}, '', to);
    setPath(to);
  }

  useEffect(() => {
    if (isInitializing) return;
    if (['/cotizar', '/pre-registro', '/pagar', '/tracking', '/reclamos'].includes(path)) return;
    const target = isAuthenticated ? '/admin' : '/login';
    if (window.location.pathname !== target) {
      window.history.replaceState({}, '', target);
      setPath(target);
    }
  }, [isAuthenticated, isInitializing, path]);

  if (path === '/cotizar') return <main className="admin-content"><QuotesPage publicMode /></main>;
  if (path === '/pre-registro') return <main className="admin-content"><PreRegistrationPage /></main>;
  if (path === '/pagar') return <main className="admin-content"><PublicPaymentPage /></main>;
  if (path === '/tracking') return <main className="admin-content"><TrackingPage /></main>;
  if (path === '/reclamos') return <main className="admin-content"><PublicClaimsPage /></main>;
  if (isInitializing) return <main role="status">Verificando sesión…</main>;

  if (!isAuthenticated) {
    return <LoginPage onSuccess={() => navigate('/admin')} />;
  }

  return <ManagementPage onLogout={() => { void logout().catch(() => undefined); }} />;
}
