import type { AccentColorToken } from '../types/finance';

export interface AccentClasses {
  primaryBtn: string;
  activeNav: string;
  focusRing: string;
  barFill: string;
  textAccent: string;
}

const ACCENT_MAP: Record<AccentColorToken, AccentClasses> = {
  emerald: {
    primaryBtn: 'bg-emerald-600 hover:bg-emerald-700 text-white focus-visible:ring-emerald-500',
    activeNav: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 font-semibold',
    focusRing: 'focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-600',
    barFill: 'bg-emerald-600',
    textAccent: 'text-emerald-700 dark:text-emerald-400',
  },
  indigo: {
    primaryBtn: 'bg-indigo-600 hover:bg-indigo-700 text-white focus-visible:ring-indigo-500',
    activeNav: 'bg-indigo-50 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300 font-semibold',
    focusRing: 'focus:ring-2 focus:ring-indigo-500/30 focus:border-indigo-600',
    barFill: 'bg-indigo-600',
    textAccent: 'text-indigo-700 dark:text-indigo-400',
  },
  teal: {
    primaryBtn: 'bg-teal-600 hover:bg-teal-700 text-white focus-visible:ring-teal-500',
    activeNav: 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300 font-semibold',
    focusRing: 'focus:ring-2 focus:ring-teal-500/30 focus:border-teal-600',
    barFill: 'bg-teal-600',
    textAccent: 'text-teal-700 dark:text-teal-400',
  },
  amber: {
    primaryBtn: 'bg-amber-600 hover:bg-amber-700 text-white focus-visible:ring-amber-500',
    activeNav: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 font-semibold',
    focusRing: 'focus:ring-2 focus:ring-amber-500/30 focus:border-amber-600',
    barFill: 'bg-amber-600',
    textAccent: 'text-amber-700 dark:text-amber-400',
  },
};

export function getAccentClasses(token: AccentColorToken): AccentClasses {
  return ACCENT_MAP[token] ?? ACCENT_MAP.emerald;
}
