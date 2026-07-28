'use client';

import { useEffect, useState, useCallback, ReactNode } from 'react';
import { AuthContext } from '@/lib/auth/context';
import { authApi } from '@/lib/api/auth';
import {
  clearNativeAuthSession,
  hydrateAccessToken,
  setAccessToken,
  setNativeRefreshSession,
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

  const checkAuth = useCallback(async () => {
    setIsLoading(true);
    try {
      hydrateAccessToken();
      const currentUser = await authApi.me();
      setUser(currentUser);
      setIsLoading(false);
      return;
    } catch {
      // Access token may be missing or expired after a native process restart.
    }

    try {
      const tokenResp = await authApi.refresh();
      setNativeRefreshSession(tokenResp.refresh_token, tokenResp.csrf_token);
      setAccessToken(tokenResp.access_token);
      const currentUser = await authApi.me();
      setUser(currentUser);
    } catch {
      clearNativeAuthSession();
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, [setUser]);

  const login = useCallback(async (email: string, password: string) => {
    const tokenResp = await authApi.login({ email, password });
    setNativeRefreshSession(tokenResp.refresh_token, tokenResp.csrf_token);
    setAccessToken(tokenResp.access_token);
    const currentUser = await authApi.me();
    setUser(currentUser);
  }, [setUser]);

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch (err) {
      // Ignore errors on logout
    } finally {
      clearNativeAuthSession();
      setUser(null);
    }
  }, [setUser]);

  // Check auth on initial load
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
