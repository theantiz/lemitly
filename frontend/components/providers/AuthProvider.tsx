'use client';

import { useEffect, useState, useCallback, ReactNode } from 'react';
import { AuthContext } from '@/lib/auth/context';
import { authApi } from '@/lib/api/auth';
import {
  setAccessToken,
  getAccessToken,
  saveCapacitorTokens,
  getStoredRefreshToken,
  clearStoredTokens,
  isCapacitor,
  ApiError,
} from '@/lib/api/client';
import type { User } from '@/types/auth';

interface AuthProviderProps {
  children: ReactNode;
}

const STORAGE_KEY_USER = 'lm_auth_user';

function readStoredUser(): User | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_USER);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<User>;
    if (!parsed.id || !parsed.email) return null;
    return parsed as User;
  } catch {
    return null;
  }
}

function saveStoredUser(user: User): void {
  try {
    localStorage.setItem(STORAGE_KEY_USER, JSON.stringify(user));
  } catch {
    // localStorage unavailable — auth still works for the current page lifetime
  }
}

function clearStoredUser(): void {
  try {
    localStorage.removeItem(STORAGE_KEY_USER);
  } catch {
    // ignore
  }
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUserState] = useState<User | null>(() => readStoredUser());
  const [isLoading, setIsLoading] = useState(true);

  const setUser = useCallback((newUser: User | null) => {
    setUserState(newUser);
    if (newUser) {
      saveStoredUser(newUser);
    } else {
      clearStoredUser();
    }
  }, []);

  /**
   * restoreSession — called on app startup and app/tab resume.
   *
   * IMPORTANT: Only clear stored tokens on 401 Unauthorized.
   * Network errors / timeouts / cold-starts should NOT log the user out —
   * they are transient and the token is still valid.
   */
  const restoreSession = useCallback(async (showLoading: boolean) => {
    if (showLoading) setIsLoading(true);

    // Capacitor: if nothing stored, skip immediately — user never logged in
    if (isCapacitor() && !getStoredRefreshToken()) {
      setAccessToken(null);
      clearStoredTokens();
      setUser(null);
      if (showLoading) setIsLoading(false);
      return;
    }

    try {
      if (getAccessToken()) {
        const currentUser = await authApi.me();
        setUser(currentUser);
        return;
      }

      const tokenResp = await authApi.refresh();
      setAccessToken(tokenResp.access_token);

      // Persist rotated tokens (Capacitor)
      saveCapacitorTokens(tokenResp.refresh_token, tokenResp.csrf_token);

      const currentUser = await authApi.me();
      setUser(currentUser);
    } catch (err) {
      // ── Only invalidate the session for a real 401 (token expired/revoked)
      // Network errors, timeouts, server errors, etc. keep the session alive
      // so a Render.com cold-start doesn't log the user out permanently.
      const is401 =
        err instanceof ApiError && err.status === 401;

      if (is401) {
        // Token is genuinely invalid — clear everything
        setAccessToken(null);
        clearStoredTokens();
        setUser(null);
      }
      // For any other error: leave state as-is. If a previous user was stored,
      // the dashboard can stay open and serve local/offline data.
    } finally {
      if (showLoading) setIsLoading(false);
    }
  }, [setUser]);

  const checkAuth = useCallback(async () => {
    await restoreSession(true);
  }, [restoreSession]);

  /**
   * login — authenticates and persists the session.
   *
   * Capacitor: stores refresh_token + csrf_token in localStorage.
   * Browser:   tokens are stored in httpOnly cookies by the server.
   */
  const login = useCallback(async (email: string, password: string) => {
    const tokenResp = await authApi.login({ email, password });
    setAccessToken(tokenResp.access_token);

    // Capacitor: persist tokens returned in response body
    saveCapacitorTokens(tokenResp.refresh_token, tokenResp.csrf_token);

    const currentUser = await authApi.me();
    setUser(currentUser);
  }, [setUser]);

  /**
   * logout — clears tokens everywhere.
   */
  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch {
      // Ignore server errors on logout
    } finally {
      setAccessToken(null);
      clearStoredTokens();
      setUser(null);
    }
  }, [setUser]);

  // Restore session on startup
  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  // Refresh silently when the web app/native WebView comes back to the foreground.
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const refreshIfActive = () => {
      if (user) {
        void restoreSession(false);
      }
    };

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refreshIfActive();
      }
    };

    window.addEventListener('focus', refreshIfActive);
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.removeEventListener('focus', refreshIfActive);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [restoreSession, user]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        setUser,
        checkAuth,
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
