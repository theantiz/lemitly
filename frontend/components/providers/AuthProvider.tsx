'use client';

import { useEffect, useState, useCallback, ReactNode } from 'react';
import { AuthContext } from '@/lib/auth/context';
import { authApi } from '@/lib/api/auth';
import { setAccessToken } from '@/lib/api/client';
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
      const tokenResp = await authApi.refresh();
      setAccessToken(tokenResp.access_token);
      const currentUser = await authApi.me();
      setUser(currentUser);
    } catch {
      setAccessToken(null);
      setUser(null);
    } finally {
      setIsLoading(false);
    }
  }, [setUser]);

  const login = useCallback(async (email: string, password: string) => {
    const tokenResp = await authApi.login({ email, password });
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
      setAccessToken(null);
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
