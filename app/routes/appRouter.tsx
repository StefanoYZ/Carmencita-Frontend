import { lazy, Suspense, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { LoginPage } from '../pages/LoginPage';
const ManagementPage = lazy(() => import('../pages/ManagementPage').then((m) => ({ default: m.ManagementPage })));
const QuotesPage = lazy(() => import('../pages/QuotesPage').then((m) => ({ default: m.QuotesPage })));
const PreRegistrationPage = lazy(() => import('../pages/PreRegistrationPage').then((m) => ({ default: m.PreRegistrationPage })));
const PublicPaymentPage = lazy(() => import('../pages/PublicPaymentPage').then((m) => ({ default: m.PublicPaymentPage })));
const TrackingPage = lazy(() => import('../pages/TrackingPage').then((m) => ({ default: m.TrackingPage })));
const PublicClaimsPage = lazy(() => import('../pages/PublicClaimsPage').then((m) => ({ default: m.PublicClaimsPage })));

function getPath(): string {
  return window.location.pathname;
}

function RoutedApplication() {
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

export function AppRouter() {
  return <Suspense fallback={<main role="status">Cargando la vista solicitada…</main>}><RoutedApplication /></Suspense>;
}
