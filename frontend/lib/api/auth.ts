import { api } from './client';
import type { User, TokenResponse, MessageResponse } from '@/types/auth';
import type { ApiEnvelope } from '@/types/api';

/**
 * Transforms an ApiEnvelope<User> into just the User, mapping snake_case to camelCase.
 */
function mapUser(apiUser: any): User {
  return {
    id: apiUser.id,
    email: apiUser.email,
    isActive: apiUser.is_active,
    isVerified: apiUser.is_verified,
    createdAt: apiUser.created_at,
    lastLoginAt: apiUser.last_login_at,
  };
}

export const authApi = {
  async register(data: any): Promise<User> {
    const raw = await api.post<any>('/auth/register', data);
    return mapUser(raw);
  },

  async login(data: any): Promise<TokenResponse> {
    // x-client-platform and credential mode are set automatically by client.ts
    return api.post<TokenResponse>('/auth/login', data);
  },

  async refresh(): Promise<TokenResponse> {
    // x-refresh-token header is injected automatically by client.ts for Capacitor
    return api.post<TokenResponse>('/auth/refresh');
  },

  async logout(): Promise<MessageResponse> {
    return api.post<MessageResponse>('/auth/logout');
  },

  async logoutAll(): Promise<MessageResponse> {
    return api.post<MessageResponse>('/auth/logout-all');
  },

  async me(): Promise<User> {
    const raw = await api.get<any>('/auth/me');
    return mapUser(raw);
  },

  async changePassword(data: any): Promise<MessageResponse> {
    return api.post<MessageResponse>('/auth/change-password', data);
  },

  async forgotPassword(data: any): Promise<MessageResponse> {
    return api.post<MessageResponse>('/auth/forgot-password', data);
  },

  async resetPassword(data: any): Promise<MessageResponse> {
    return api.post<MessageResponse>('/auth/reset-password', data);
  }
};
