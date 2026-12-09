import { createContext, useCallback, useContext, useEffect, useState, type PropsWithChildren } from 'react';
import { AUTH_SESSION_CHANGED, clearAuthSession, getSessionVersion, readAccessToken, readAuthUser, saveAuthSession } from '../auth/session';
import { getAuthenticatedUser, login as loginRequest, logout as logoutRequest } from '../services/authService';
import { ApiError, refreshAccessToken } from '../services/apiClient';
import type { AuthResponse, AuthUser } from '../types/identity';

interface AuthContextValue {
  user: AuthUser | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  login: (username: string, password: string) => Promise<AuthResponse>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    let cancelled = false;
    const version = getSessionVersion();
    const synchronizeSession = () => {
      setToken(readAccessToken());
      setUser(readAuthUser());
    };
    window.addEventListener(AUTH_SESSION_CHANGED, synchronizeSession);

    async function restoreSession() {
      try {
        if (!readAccessToken()) await refreshAccessToken();
        if (cancelled || getSessionVersion() !== version) return;
        const current = await getAuthenticatedUser();
        if (!cancelled && getSessionVersion() === version) {
          saveAuthSession(readAccessToken()!, current.user);
        }
      } catch (error) {
        if (!cancelled && getSessionVersion() === version) {
          setToken(null);
          setUser(null);
          if (error instanceof ApiError && error.status === 401) clearAuthSession();
        }
      } finally {
        if (!cancelled) setIsInitializing(false);
      }
    }
    void restoreSession();

    return () => {
      cancelled = true;
      window.removeEventListener(AUTH_SESSION_CHANGED, synchronizeSession);
    };
  }, []);

  const login = useCallback(async (username: string, password: string): Promise<AuthResponse> => {
    clearAuthSession();
    const version = getSessionVersion();
    const session = await loginRequest(username, password);
    if (getSessionVersion() !== version) {
      throw new ApiError('La sesión cambió durante el inicio de sesión.', 401);
    }
    saveAuthSession(session.accessToken, session.user);
    return session;
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    clearAuthSession();
    await logoutRequest();
  }, []);

  const value = { user, isAuthenticated: Boolean(token && user), isInitializing, login, logout };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within AuthProvider.');
  return context;
}
