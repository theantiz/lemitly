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
    text: 'text-blue-400',
    badge: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
    bar: 'bg-blue-500',
    iconBg: 'bg-blue-500/10 text-blue-400',
    border: 'border-blue-500/30',
    glow: 'shadow-[0_0_12px_-2px_rgba(59,130,246,0.3)]',
  },
  purple: {
    text: 'text-purple-400',
    badge: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
    bar: 'bg-purple-500',
    iconBg: 'bg-purple-500/10 text-purple-400',
    border: 'border-purple-500/30',
    glow: 'shadow-[0_0_12px_-2px_rgba(168,85,247,0.3)]',
  },
  green: {
    text: 'text-emerald-400',
    badge: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    bar: 'bg-emerald-500',
    iconBg: 'bg-emerald-500/10 text-emerald-400',
    border: 'border-emerald-500/30',
    glow: 'shadow-[0_0_12px_-2px_rgba(16,185,129,0.3)]',
  },
  amber: {
    text: 'text-amber-400',
    badge: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    bar: 'bg-amber-500',
    iconBg: 'bg-amber-500/10 text-amber-400',
    border: 'border-amber-500/30',
    glow: 'shadow-[0_0_12px_-2px_rgba(245,158,11,0.3)]',
  },
  rose: {
    text: 'text-rose-400',
    badge: 'bg-rose-500/10 text-rose-400 border-rose-500/20',
    bar: 'bg-rose-500',
    iconBg: 'bg-rose-500/10 text-rose-400',
    border: 'border-rose-500/30',
    glow: 'shadow-[0_0_12px_-2px_rgba(244,63,94,0.3)]',
  },
  teal: {
    text: 'text-teal-400',
    badge: 'bg-teal-500/10 text-teal-400 border-teal-500/20',
    bar: 'bg-teal-500',
    iconBg: 'bg-teal-500/10 text-teal-400',
    border: 'border-teal-500/30',
    glow: 'shadow-[0_0_12px_-2px_rgba(20,184,166,0.3)]',
  },
  cyan: {
    text: 'text-cyan-400',
    badge: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20',
    bar: 'bg-cyan-500',
    iconBg: 'bg-cyan-500/10 text-cyan-400',
    border: 'border-cyan-500/30',
    glow: 'shadow-[0_0_12px_-2px_rgba(34,211,238,0.3)]',
  },
};

export function getProviderAccent(id: string): ProviderAccentClasses {
  const config = getProviderConfig(id);
  if (config) return PROVIDER_ACCENTS[config.accent];
  return PROVIDER_ACCENTS.blue;
}
