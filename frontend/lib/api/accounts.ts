import { api } from './client';
import { mapAccount } from './mappers';
import type { ApiAccount, ApiCreateAccountRequest, ApiUpdateAccountRequest } from '@/types/api';
import type { GmailAccount } from '@/types';

export const accountsApi = {
  /** List all accounts with nested trackers. */
  list() {
    return api.get<ApiAccount[]>('/accounts').then((data) => data.map(mapAccount));
  },

  /** Fetch a single account by id. */
  get(id: string) {
    return api.get<ApiAccount>(`/accounts/${id}`).then(mapAccount);
  },

  /** Create a Gmail account; backend auto-creates default provider trackers. */
  create(input: ApiCreateAccountRequest) {
    return api.post<ApiAccount>('/accounts', input).then(mapAccount);
  },

  /** Replace the provider connector checklist for an account. */
  update(id: string, input: ApiUpdateAccountRequest) {
    return api.patch<ApiAccount>(`/accounts/${id}`, input).then(mapAccount);
  },

  /** Delete an account by id. */
  remove(id: string) {
    return api.del<void>(`/accounts/${id}`);
  },
};

export type { GmailAccount };
