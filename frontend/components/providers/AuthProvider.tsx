'use client';

import { useEffect, useState, useCallback, ReactNode } from 'react';
import { AuthContext } from '@/lib/auth/context';
import { authApi } from '@/lib/api/auth';
import {
  setAccessToken,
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

export function AuthProvider({ children }: AuthProviderProps) {
  const [user, setUserState] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const setUser = useCallback((newUser: User | null) => {
    setUserState(newUser);
  }, []);

  /**
   * checkAuth — called on app startup to restore session.
   *
   * IMPORTANT: Only clear stored tokens on 401 Unauthorized.
   * Network errors / timeouts / cold-starts should NOT log the user out —
   * they are transient and the token is still valid.
   */
  const checkAuth = useCallback(async () => {
    setIsLoading(true);

    // Capacitor: if nothing stored, skip immediately — user never logged in
    if (isCapacitor() && !getStoredRefreshToken()) {
      setIsLoading(false);
      return;
    }

    try {
      const tokenResp = await authApi.refresh();
      setAccessToken(tokenResp.access_token);

      // Persist rotated tokens (Capacitor)
      if (tokenResp.refresh_token && tokenResp.csrf_token) {
        saveCapacitorTokens(tokenResp.refresh_token, tokenResp.csrf_token);
      }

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
      // For any other error: leave state as-is (user stays "not yet authed"
      // until a retry or the next page they visit triggers another check)
    } finally {
      setIsLoading(false);
    }
  }, [setUser]);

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
    if (tokenResp.refresh_token && tokenResp.csrf_token) {
      saveCapacitorTokens(tokenResp.refresh_token, tokenResp.csrf_token);
    }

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
