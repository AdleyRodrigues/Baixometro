/* eslint-disable react-refresh/only-export-components */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import type { User } from '@baixometro/shared-types';

export const AUTH_TOKEN_KEY = 'baixometro_token';
export const SESSION_EXPIRED_KEY = 'baixometro_session_expired';
export const AUTH_USER_KEY = 'baixometro_user';
export const UNAUTHORIZED_EVENT = 'baixometro:unauthorized';

export type AuthModalTab = 'login' | 'register';

export interface OpenAuthModalOptions {
  defaultTab?: AuthModalTab;
  onSuccess?: () => void | Promise<void>;
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  authModalOpen: boolean;
  authModalDefaultTab: AuthModalTab;
  login: (token: string, user: User) => void;
  updateUser: (user: User) => void;
  logout: () => void;
  openAuthModal: (options?: OpenAuthModalOptions) => void;
  closeAuthModal: () => void;
  completeAuthModal: (token: string, user: User) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 3 || parts.some((part) => part.length === 0)) {
    return null;
  }

  try {
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const json = atob(padded);
    const parsed: unknown = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object') {
      return null;
    }
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function isJwtTokenUsable(token: string | null): boolean {
  if (!token) return false;
  const payload = decodeJwtPayload(token);
  if (!payload || typeof payload.exp !== 'number' || !Number.isFinite(payload.exp)) {
    return false;
  }
  return payload.exp * 1000 > Date.now();
}

function readStoredToken(): string | null {
  try {
    const raw = localStorage.getItem(AUTH_TOKEN_KEY);
    if (!raw) return null;
    if (!isJwtTokenUsable(raw)) {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      localStorage.removeItem(AUTH_USER_KEY);
      return null;
    }
    return raw;
  } catch {
    return null;
  }
}

function readStoredUser(hasValidToken: boolean): User | null {
  if (!hasValidToken) return null;
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as User;
  } catch {
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(() => readStoredToken());
  const [user, setUser] = useState<User | null>(() =>
    readStoredUser(Boolean(readStoredToken())),
  );
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalDefaultTab, setAuthModalDefaultTab] =
    useState<AuthModalTab>('register');
  const pendingOnSuccessRef = useRef<(() => void | Promise<void>) | undefined>(
    undefined,
  );

  const login = useCallback((newToken: string, newUser: User) => {
    localStorage.setItem(AUTH_TOKEN_KEY, newToken);
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(newUser));
    localStorage.removeItem(SESSION_EXPIRED_KEY);
    setToken(newToken);
    setUser(newUser);
  }, []);

  const updateUser = useCallback((updatedUser: User) => {
    localStorage.setItem(AUTH_USER_KEY, JSON.stringify(updatedUser));
    setUser(updatedUser);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    localStorage.removeItem(AUTH_USER_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const openAuthModal = useCallback((options?: OpenAuthModalOptions) => {
    setAuthModalDefaultTab(options?.defaultTab ?? 'register');
    pendingOnSuccessRef.current = options?.onSuccess;
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
    pendingOnSuccessRef.current = undefined;
  }, []);

  const completeAuthModal = useCallback(
    async (newToken: string, newUser: User) => {
      login(newToken, newUser);
      setAuthModalOpen(false);
      const callback = pendingOnSuccessRef.current;
      pendingOnSuccessRef.current = undefined;
      if (callback) {
        await callback();
      }
    },
    [login],
  );

  useEffect(() => {
    const handleUnauthorized = () => {
      // Guarda um aviso de uso único: quem tinha sessão vê "Sessão expirada"
      // com o botão "Entrar novamente", em vez de uma frase sem ação.
      localStorage.setItem(SESSION_EXPIRED_KEY, '1');
      logout();
    };
    window.addEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    return () => {
      window.removeEventListener(UNAUTHORIZED_EVENT, handleUnauthorized);
    };
  }, [logout]);

  useEffect(() => {
    if (token && !isJwtTokenUsable(token)) {
      localStorage.setItem(SESSION_EXPIRED_KEY, '1');
      logout();
    }
  }, [token, logout]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isAuthenticated: isJwtTokenUsable(token),
      authModalOpen,
      authModalDefaultTab,
      login,
      updateUser,
      logout,
      openAuthModal,
      closeAuthModal,
      completeAuthModal,
    }),
    [
      user,
      token,
      authModalOpen,
      authModalDefaultTab,
      login,
      updateUser,
      logout,
      openAuthModal,
      closeAuthModal,
      completeAuthModal,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser utilizado dentro de um AuthProvider');
  }
  return context;
}
