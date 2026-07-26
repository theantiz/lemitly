'use client';

import { useCallback, useEffect, useState } from 'react';
import { providersApi } from '@/lib/api/providers';
import { describeError } from '@/lib/api/client';
import type { Provider } from '@/types';

interface UseProvidersResult {
  providers: Provider[];
  loading: boolean;
  error: string | null;
}

export function useProviders(): UseProvidersResult {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await providersApi.list();
      setProviders(data);
    } catch (err) {
      setError(describeError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return { providers, loading, error };
}
