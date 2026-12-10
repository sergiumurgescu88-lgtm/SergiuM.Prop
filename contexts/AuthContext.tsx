'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useAppStore } from '@/lib/store';
import { isTrustedOAuthOrigin } from '@/lib/oauthOrigin';
import { buildSecurityHeaders, setInMemoryAccessToken } from '@/lib/api';
import type { SubscriptionTier, User } from '@/types';

export interface RegisterPayload {
  email: string;
  password: string;
  name: string;
  username: string;
  subscription: SubscriptionTier;
}

export interface UpdateUserPayload {
  name?: string;
  subscription?: SubscriptionTier;
  avatar?: string;
}

export interface BootstrapAdminPayload {
  email: string;
  name: string;
  password: string;
  passcode?: string;
}

export interface AuthContextValue {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (
    email: string,
    password: string,
    totpCode?: string
  ) => Promise<{ requires2FA?: boolean }>;
  logout: () => Promise<void>;
  register: (
    userData: RegisterPayload
  ) => Promise<{ message: string; verificationCodePreview?: string }>;
  verifyEmail: (email: string, code: string) => Promise<void>;
  refreshToken: () => Promise<void>;
  updateUser: (userData: UpdateUserPayload) => Promise<void>;
  loginWithOAuth: (provider: 'google' | 'github') => Promise<void>;
  bootstrapAdmin: (payload: BootstrapAdminPayload) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const setStoreUser = useAppStore((s) => s.setUser);
  const refreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearRefreshTimer = useCallback(() => {
    if (refreshTimerRef.current) {
      clearTimeout(refreshTimerRef.current);
      refreshTimerRef.current = null;
    }
  }, []);

  const refreshToken = useCallback(async () => {
    const res = await fetch('/api/v1/auth/refresh', {
      method: 'POST',
      credentials: 'include',
      headers: buildSecurityHeaders({ 'Content-Type': 'application/json' }),
    });

    if (!res.ok) {
      setUser(null);
      setToken(null);
      setInMemoryAccessToken(null);
      setStoreUser(null);
      clearRefreshTimer();
      throw new Error('Session expired');
    }

    const data = (await res.json()) as {
      user: User;
      token: string;
      expiresIn: number;
    };
    setUser(data.user);
    setToken(data.token);
    setInMemoryAccessToken(data.token);
    setStoreUser(data.user);

    clearRefreshTimer();
    const delayMs = Math.max(30_000, (data.expiresIn - 60) * 1000);
    refreshTimerRef.current = setTimeout(() => {
      void refreshToken().catch(() => {
        // Handled cleanly inside refreshToken
      });
    }, delayMs);
  }, [clearRefreshTimer, setStoreUser]);

  const applyAuthSession = useCallback(
    (nextUser: User, nextToken: string, expiresIn = 900) => {
      setUser(nextUser);
      setToken(nextToken);
      setInMemoryAccessToken(nextToken);
      setStoreUser(nextUser);

      clearRefreshTimer();
      const delayMs = Math.max(30_000, (expiresIn - 60) * 1000);
      refreshTimerRef.current = setTimeout(() => {
        void refreshToken().catch(() => {
          // Handled cleanly inside refreshToken
        });
      }, delayMs);
    },
    [clearRefreshTimer, refreshToken, setStoreUser]
  );

  // Restore HttpOnly cookie session on initial load without storing secrets in localStorage
  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        await refreshToken();
      } catch {
        if (mounted) {
          setUser(null);
          setToken(null);
          setInMemoryAccessToken(null);
        }
      } finally {
        if (mounted) setIsLoading(false);
      }
    })();

    return () => {
      mounted = false;
      clearRefreshTimer();
    };
  }, [refreshToken, clearRefreshTimer]);

  const login = useCallback(
    async (
      email: string,
      password: string,
      totpCode?: string
    ): Promise<{ requires2FA?: boolean }> => {
      const res = await fetch('/api/v1/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: buildSecurityHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          email,
          password,
          ...(totpCode ? { totpCode } : {}),
        }),
      });

      const data = (await res.json()) as {
        requires2FA?: boolean;
        user?: User;
        token?: string;
        expiresIn?: number;
        error?: string;
      };

      if (res.ok && data.requires2FA) {
        return { requires2FA: true };
      }

      if (!res.ok || !data.user || !data.token) {
        throw new Error(data.error || 'Invalid email or password.');
      }

      applyAuthSession(data.user, data.token, data.expiresIn ?? 900);
      return { requires2FA: false };
    },
    [applyAuthSession]
  );

  const register = useCallback(async (userData: RegisterPayload) => {
    const res = await fetch('/api/v1/auth/register', {
      method: 'POST',
      credentials: 'include',
      headers: buildSecurityHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(userData),
    });

    const data = (await res.json()) as {
      message?: string;
      verificationCodePreview?: string;
      error?: string;
    };

    if (!res.ok) {
      throw new Error(data.error || 'Registration failed.');
    }

    return {
      message: data.message || 'Verification code sent to your email.',
      verificationCodePreview: data.verificationCodePreview,
    };
  }, []);

  const verifyEmail = useCallback(
    async (email: string, code: string) => {
      const res = await fetch('/api/v1/auth/verify-email', {
        method: 'POST',
        credentials: 'include',
        headers: buildSecurityHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ email, code }),
      });

      const data = (await res.json()) as {
        user?: User;
        token?: string;
        expiresIn?: number;
        error?: string;
      };

      if (!res.ok || !data.user || !data.token) {
        throw new Error(data.error || 'Invalid verification code.');
      }

      applyAuthSession(data.user, data.token, data.expiresIn ?? 900);
    },
    [applyAuthSession]
  );

  const logout = useCallback(async () => {
    clearRefreshTimer();
    try {
      await fetch('/api/v1/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: buildSecurityHeaders({ 'Content-Type': 'application/json' }),
      });
    } finally {
      setUser(null);
      setToken(null);
      setInMemoryAccessToken(null);
      setStoreUser(null);
    }
  }, [clearRefreshTimer, setStoreUser]);

  const updateUser = useCallback(
    async (userData: UpdateUserPayload) => {
      if (!token) throw new Error('Not authenticated.');
      const res = await fetch('/api/v1/auth/me', {
        method: 'PATCH',
        credentials: 'include',
        headers: buildSecurityHeaders({
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        }),
        body: JSON.stringify(userData),
      });

      const data = (await res.json()) as { user?: User; error?: string };
      if (!res.ok || !data.user) {
        throw new Error(data.error || 'Unable to update profile.');
      }
      setUser(data.user);
      setStoreUser(data.user);
    },
    [token, setStoreUser]
  );

  const bootstrapAdmin = useCallback(
    async (payload: BootstrapAdminPayload) => {
      const res = await fetch('/api/v1/auth/bootstrap-admin', {
        method: 'POST',
        credentials: 'include',
        headers: buildSecurityHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        user?: User;
        token?: string;
        expiresIn?: number;
        error?: string;
      };
      if (!res.ok || !data.user || !data.token) {
        throw new Error(data.error || 'Administrator claim failed.');
      }
      applyAuthSession(data.user, data.token, data.expiresIn ?? 900);
    },
    [applyAuthSession]
  );

  const loginWithOAuth = useCallback(
    async (provider: 'google' | 'github') => {
      const urlRes = await fetch(`/api/v1/auth/url?provider=${provider}`, {
        credentials: 'include',
      });
      const urlPayload = (await urlRes.json()) as {
        url?: string;
        error?: string;
      };
      if (!urlRes.ok || !urlPayload.url) {
        throw new Error(
          urlPayload.error || `Unable to initialize ${provider} OAuth.`
        );
      }

      const popup = window.open(
        urlPayload.url,
        'aurum_oauth_popup',
        'width=600,height=700'
      );
      if (!popup) {
        throw new Error(
          'Please allow popups in your browser to sign in with OAuth.'
        );
      }

      await new Promise<void>((resolve, reject) => {
        let settled = false;
        let pollTimer: number | null = null;

        const cleanup = () => {
          window.removeEventListener('message', handleMessage);
          if (pollTimer !== null) {
            window.clearInterval(pollTimer);
            pollTimer = null;
          }
        };

        const handleMessage = async (event: MessageEvent) => {
          if (!isTrustedOAuthOrigin(event.origin)) return;
          if (event.source !== popup) return;

          if (event.data?.type === 'OAUTH_AUTH_SUCCESS') {
            settled = true;
            cleanup();
            try {
              await refreshToken();
              resolve();
            } catch (err) {
              reject(err);
            }
          } else if (event.data?.type === 'OAUTH_AUTH_ERROR') {
            settled = true;
            cleanup();
            reject(
              new Error(
                typeof event.data?.error === 'string'
                  ? event.data.error
                  : 'OAuth authentication failed.'
              )
            );
          }
        };

        window.addEventListener('message', handleMessage);

        pollTimer = window.setInterval(async () => {
          if (!popup.closed) return;
          cleanup();
          if (settled) return;

          try {
            const statusRes = await fetch('/api/v1/auth/status', {
              credentials: 'include',
            });
            if (statusRes.ok) {
              const { connected } = (await statusRes.json()) as {
                connected: boolean;
              };
              if (connected) {
                await refreshToken();
                resolve();
                return;
              }
            }
          } catch {
            // Fall through to cancellation error
          }
          reject(new Error('OAuth sign-in window was closed before completing.'));
        }, 500);
      });
    },
    [refreshToken]
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(user && token),
        isLoading,
        login,
        logout,
        register,
        verifyEmail,
        refreshToken,
        updateUser,
        loginWithOAuth,
        bootstrapAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider.');
  }
  return ctx;
}
