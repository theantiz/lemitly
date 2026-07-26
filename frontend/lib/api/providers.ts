import { api } from './client';
import { mapProvider } from './mappers';
import type { ApiHealth, ApiProvider } from '@/types/api';
import type { Provider } from '@/types';

export const providersApi = {
  /** Health check. */
  health() {
    return api.get<ApiHealth>('/health');
  },

  /** List all supported providers. */
  list() {
    return api
      .get<ApiProvider[]>('/providers')
      .then((data) => data.map(mapProvider));
  },
};

export type { Provider };
