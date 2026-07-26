import type { ProviderId } from '@/types';

/**
 * Static provider metadata. The single source of truth for provider
 * branding, cooldown defaults, and slugs. Adding a new provider is a
 * one-line entry here — no component changes required.
 */
export interface ProviderConfig {
  slug: string;
  name: string;
  /** Tailwind color hue name used for accent borders/badges/progress. */
  accent: 'blue' | 'purple' | 'green' | 'amber' | 'rose' | 'teal' | 'cyan';
  /** Default cooldown window in days. */
  cooldownDays: number;
  website: string;
}

export const PROVIDER_CONFIG: Record<Exclude<ProviderId, 'custom'>, ProviderConfig> = {
  codex: {
    slug: 'codex',
    name: 'OpenAI Codex',
    accent: 'blue',
    cooldownDays: 30,
    website: 'https://openai.com/codex',
  },
  antigravity: {
    slug: 'antigravity',
    name: 'Antigravity',
    accent: 'purple',
    cooldownDays: 7,
    website: 'https://antigravity.google',
  },
};

/** All registered providers as an ordered list. */
export const PROVIDER_LIST = Object.values(PROVIDER_CONFIG);

/**
 * Resolve a provider config from any provider id.
 * Returns null for custom/unknown providers so callers can fall back gracefully.
 */
export function getProviderConfig(id: string): ProviderConfig | null {
  if (id in PROVIDER_CONFIG) {
    return PROVIDER_CONFIG[id as Exclude<ProviderId, 'custom'>];
  }
  return null;
}

/** Brand accent color → Tailwind utility classes for badge, bar, icon bg, border. */
export interface ProviderAccentClasses {
  text: string;
  badge: string;
  bar: string;
  iconBg: string;
  border: string;
  glow: string;
}

export const PROVIDER_ACCENTS: Record<ProviderConfig['accent'], ProviderAccentClasses> = {
  blue: {
    text: 'text-rose-400',
    badge: 'bg-primary/10 text-rose-300 border-primary/20',
    bar: 'bg-primary',
    iconBg: 'bg-primary/10 text-rose-300',
    border: 'border-primary/30',
    glow: 'shadow-[0_0_12px_-2px_rgba(225,29,72,0.35)]',
  },
  purple: {
    text: 'text-rose-400',
    badge: 'bg-primary/10 text-rose-300 border-primary/20',
    bar: 'bg-primary',
    iconBg: 'bg-primary/10 text-rose-300',
    border: 'border-primary/30',
    glow: 'shadow-[0_0_12px_-2px_rgba(225,29,72,0.35)]',
  },
  green: {
    text: 'text-rose-400',
    badge: 'bg-primary/10 text-rose-300 border-primary/20',
    bar: 'bg-primary',
    iconBg: 'bg-primary/10 text-rose-300',
    border: 'border-primary/30',
    glow: 'shadow-[0_0_12px_-2px_rgba(225,29,72,0.35)]',
  },
  amber: {
    text: 'text-rose-400',
    badge: 'bg-primary/10 text-rose-300 border-primary/20',
    bar: 'bg-primary',
    iconBg: 'bg-primary/10 text-rose-300',
    border: 'border-primary/30',
    glow: 'shadow-[0_0_12px_-2px_rgba(225,29,72,0.35)]',
  },
  rose: {
    text: 'text-rose-400',
    badge: 'bg-primary/10 text-rose-300 border-primary/20',
    bar: 'bg-primary',
    iconBg: 'bg-primary/10 text-rose-300',
    border: 'border-primary/30',
    glow: 'shadow-[0_0_12px_-2px_rgba(225,29,72,0.35)]',
  },
  teal: {
    text: 'text-rose-400',
    badge: 'bg-primary/10 text-rose-300 border-primary/20',
    bar: 'bg-primary',
    iconBg: 'bg-primary/10 text-rose-300',
    border: 'border-primary/30',
    glow: 'shadow-[0_0_12px_-2px_rgba(225,29,72,0.35)]',
  },
  cyan: {
    text: 'text-rose-400',
    badge: 'bg-primary/10 text-rose-300 border-primary/20',
    bar: 'bg-primary',
    iconBg: 'bg-primary/10 text-rose-300',
    border: 'border-primary/30',
    glow: 'shadow-[0_0_12px_-2px_rgba(225,29,72,0.35)]',
  },
};

export function getProviderAccent(id: string): ProviderAccentClasses {
  const config = getProviderConfig(id);
  if (config) return PROVIDER_ACCENTS[config.accent];
  return PROVIDER_ACCENTS.blue;
}
