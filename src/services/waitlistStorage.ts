import { AppTheme } from '../core/types';
import { WaitlistEntry } from '../core/waitlist';

export const WAITLIST_STORAGE_KEY = 'parky.waitlist.v1';
export const WAITLIST_THEME_KEY = 'parky.waitlist.theme.v1';

export function loadWaitlistEntries(): WaitlistEntry[] {
  try {
    const raw = window.localStorage.getItem(WAITLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is WaitlistEntry =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.email === 'string' &&
        typeof item.normalizedEmail === 'string' &&
        typeof item.spotNumber === 'number' &&
        (item.planIntent === 'monthly_5' ||
          item.planIntent === 'lifetime_39' ||
          item.planIntent === 'free') &&
        typeof item.createdAt === 'string'
    );
  } catch {
    return [];
  }
}

export function saveWaitlistEntries(entries: WaitlistEntry[]): void {
  try {
    window.localStorage.setItem(WAITLIST_STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota / privacy mode restrictions
  }
}

export function loadWaitlistTheme(): AppTheme {
  try {
    const raw = window.localStorage.getItem(WAITLIST_THEME_KEY);
    if (raw === 'white' || raw === 'gray' || raw === 'black') return raw;
  } catch {
    // Fallback to black theme matching Parky's dark showcase
  }
  return 'black';
}

export function saveWaitlistTheme(theme: AppTheme): void {
  try {
    window.localStorage.setItem(WAITLIST_THEME_KEY, theme);
  } catch {
    // Ignore storage restrictions
  }
}
