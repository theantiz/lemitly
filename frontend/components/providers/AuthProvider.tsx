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
   * checkAuth — called on app startup.
   *
   * Browser path:  POST /auth/refresh (uses httpOnly refresh cookie)
   * Capacitor path: same endpoint but with x-refresh-token header
   *                 (persisted in localStorage for up to 20 days)
   */
  const checkAuth = useCallback(async () => {
    setIsLoading(true);

    // Capacitor: if no stored refresh token, skip → user not logged in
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
    } catch {
      setAccessToken(null);
      clearStoredTokens();
      setUser(null);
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
