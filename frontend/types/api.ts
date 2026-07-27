// API response shapes from the FastAPI backend (snake_case over the wire).
// Mapped to camelCase domain types in lib/api/* before reaching the UI.

export type ApiTrackerStatus = 'READY' | 'COOLDOWN';

export interface ApiEnvelope<T> {
  success: boolean;
  message: string;
  data: T;
}

export interface ApiProvider {
  id: string;
  name: string;
  slug: string;
  cooldown_days: number;
  logo: string;
  brand_color: string;
  website?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface ApiTracker {
  id: string;
  provider: ApiProvider;
  last_limit_hit_at: string | null;
  restore_at: string | null;
  remaining_seconds: number;
  progress_percentage: number;
  status: ApiTrackerStatus;
}

export interface ApiAccount {
  id: string;
  email: string;
  nickname: string | null;
  created_at: string;
  updated_at: string;
  trackers: ApiTracker[];
}

export interface ApiCreateAccountRequest {
  email: string;
  provider_slugs?: string[];
}

export interface ApiUpdateAccountRequest {
  provider_slugs: string[];
}

export interface ApiStartCooldownRequest {
  last_limit_hit_at: string;
}

export interface ApiEditCooldownRequest {
  last_limit_hit_at: string;
}

export interface ApiHealth {
  success: boolean;
  message: string;
}
