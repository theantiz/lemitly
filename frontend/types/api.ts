// API response shapes from the FastAPI backend (snake_case over the wire).
// Mapped to camelCase domain types in lib/api/* before reaching the UI.

export type ApiTrackerStatus = 'READY' | 'COOLDOWN';

export interface ApiProvider {
  id: string;
  name: string;
  cooldown_days: number;
}

export interface ApiTracker {
  id: string;
  email: string;
  provider: ApiProvider;
  cooldown_days: number;
  last_limit_hit_at: string | null;
  restore_at: string | null;
  status: ApiTrackerStatus;
}

export interface ApiAccount {
  id: string;
  email: string;
  trackers: ApiTracker[];
}

export interface ApiCreateAccountRequest {
  email: string;
}

export interface ApiStartCooldownRequest {
  last_limit_hit_at: string;
}

export interface ApiEditCooldownRequest {
  last_limit_hit_at: string;
}

export interface ApiHealth {
  status: string;
}
