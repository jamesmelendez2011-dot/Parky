export const WAITLIST_CAPACITY = 50;
export const WAITLIST_EMAIL_MAX_LENGTH = 160;
export const WAITLIST_NOTE_MAX_LENGTH = 240;

export type PlanIntent = 'monthly_5' | 'lifetime_39' | 'free';

export interface WaitlistEntry {
  id: string;
  email: string;
  normalizedEmail: string;
  spotNumber: number;
  planIntent: PlanIntent;
  note?: string;
  createdAt: string;
}

export interface WaitlistInput {
  email: string;
  planIntent: PlanIntent;
  note?: string;
}

export interface WaitlistSummary {
  total: number;
  capacity: number;
  remaining: number;
  isFull: boolean;
  paidCount: number;
  paidPercent: number;
  monthlyCount: number;
  lifetimeCount: number;
  freeCount: number;
}

export type WaitlistErrorCode =
  | 'INVALID_EMAIL'
  | 'EMAIL_TOO_LONG'
  | 'NOTE_TOO_LONG'
  | 'DUPLICATE_EMAIL'
  | 'WAITLIST_FULL';

export type WaitlistSubmitResult =
  | { ok: true; entry: WaitlistEntry; entries: WaitlistEntry[] }
  | { ok: false; code: WaitlistErrorCode; message: string; existingSpot?: number };

export const PLAN_INTENT_LABELS: Record<PlanIntent, string> = {
  monthly_5: '$5 / month',
  lifetime_39: '$39 one-time',
  free: 'Prefer free',
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(raw: string): boolean {
  const normalized = normalizeEmail(raw);
  if (!normalized || normalized.length > WAITLIST_EMAIL_MAX_LENGTH) return false;
  return EMAIL_PATTERN.test(normalized);
}

export function validateWaitlistInput(input: WaitlistInput):
  | { ok: true; email: string; normalizedEmail: string; planIntent: PlanIntent; note?: string }
  | { ok: false; code: WaitlistErrorCode; message: string } {
  const trimmedEmail = input.email.trim();
  const normalizedEmail = normalizeEmail(trimmedEmail);

  if (!trimmedEmail) {
    return { ok: false, code: 'INVALID_EMAIL', message: 'Please enter your email address.' };
  }
  if (normalizedEmail.length > WAITLIST_EMAIL_MAX_LENGTH) {
    return {
      ok: false,
      code: 'EMAIL_TOO_LONG',
      message: `Email must be ${WAITLIST_EMAIL_MAX_LENGTH} characters or fewer.`,
    };
  }
  if (!EMAIL_PATTERN.test(normalizedEmail)) {
    return {
      ok: false,
      code: 'INVALID_EMAIL',
      message: 'Please enter a valid email address.',
    };
  }

  const trimmedNote = input.note?.trim() ?? '';
  if (trimmedNote.length > WAITLIST_NOTE_MAX_LENGTH) {
    return {
      ok: false,
      code: 'NOTE_TOO_LONG',
      message: `Note must be ${WAITLIST_NOTE_MAX_LENGTH} characters or fewer.`,
    };
  }

  return {
    ok: true,
    email: trimmedEmail,
    normalizedEmail,
    planIntent: input.planIntent,
    note: trimmedNote || undefined,
  };
}

export function createWaitlistEntryId(normalizedEmail: string): string {
  let hash = 2166136261;
  for (let i = 0; i < normalizedEmail.length; i += 1) {
    hash ^= normalizedEmail.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `spot_${(hash >>> 0).toString(16).padStart(8, '0')}_${normalizedEmail.length}`;
}

export function addWaitlistEntry(
  entries: WaitlistEntry[],
  input: WaitlistInput,
  options?: { nowIso?: string; capacity?: number }
): WaitlistSubmitResult {
  const capacity = options?.capacity ?? WAITLIST_CAPACITY;
  const validated = validateWaitlistInput(input);
  if (!validated.ok) return validated;

  const existing = entries.find((item) => item.normalizedEmail === validated.normalizedEmail);
  if (existing) {
    return {
      ok: false,
      code: 'DUPLICATE_EMAIL',
      existingSpot: existing.spotNumber,
      message: `That email already claimed spot #${existing.spotNumber} of ${capacity}.`,
    };
  }

  if (entries.length >= capacity) {
    return {
      ok: false,
      code: 'WAITLIST_FULL',
      message: `All ${capacity} founding spots have been claimed.`,
    };
  }

  const nextSpot =
    entries.reduce((max, item) => Math.max(max, item.spotNumber), 0) + 1;
  const entry: WaitlistEntry = {
    id: createWaitlistEntryId(validated.normalizedEmail),
    email: validated.email,
    normalizedEmail: validated.normalizedEmail,
    spotNumber: nextSpot,
    planIntent: validated.planIntent,
    note: validated.note,
    createdAt: options?.nowIso ?? new Date().toISOString(),
  };

  return {
    ok: true,
    entry,
    entries: [...entries, entry],
  };
}

export function removeWaitlistEntry(
  entries: WaitlistEntry[],
  id: string
): WaitlistEntry[] {
  return entries.filter((item) => item.id !== id);
}

export function computeWaitlistSummary(
  entries: WaitlistEntry[],
  capacity = WAITLIST_CAPACITY
): WaitlistSummary {
  const total = entries.length;
  const remaining = Math.max(0, capacity - total);
  const monthlyCount = entries.filter((e) => e.planIntent === 'monthly_5').length;
  const lifetimeCount = entries.filter((e) => e.planIntent === 'lifetime_39').length;
  const freeCount = entries.filter((e) => e.planIntent === 'free').length;
  const paidCount = monthlyCount + lifetimeCount;
  const paidPercent = total === 0 ? 0 : Math.round((paidCount / total) * 100);

  return {
    total,
    capacity,
    remaining,
    isFull: total >= capacity,
    paidCount,
    paidPercent,
    monthlyCount,
    lifetimeCount,
    freeCount,
  };
}

export function filterWaitlistEntries(
  entries: WaitlistEntry[],
  planFilter: PlanIntent | 'all',
  query: string
): WaitlistEntry[] {
  const q = query.trim().toLowerCase();
  return [...entries]
    .sort((a, b) => a.spotNumber - b.spotNumber)
    .filter((item) => {
      if (planFilter !== 'all' && item.planIntent !== planFilter) return false;
      if (!q) return true;
      return (
        item.normalizedEmail.includes(q) ||
        (item.note?.toLowerCase().includes(q) ?? false) ||
        String(item.spotNumber) === q
      );
    });
}

function escapeCsvCell(value: string): string {
  const needsFormulaGuard = /^[=+\-@\t\r]/.test(value);
  const guarded = needsFormulaGuard ? `'${value}` : value;
  return `"${guarded.replaceAll('"', '""')}"`;
}

export function buildWaitlistCsv(entries: WaitlistEntry[]): string {
  const sorted = [...entries].sort((a, b) => a.spotNumber - b.spotNumber);
  const header = ['Spot', 'Email', 'Plan Choice', 'Note', 'Signed Up At'].join(',');
  const rows = sorted.map((item) =>
    [
      String(item.spotNumber),
      escapeCsvCell(item.email),
      escapeCsvCell(PLAN_INTENT_LABELS[item.planIntent]),
      escapeCsvCell(item.note ?? ''),
      escapeCsvCell(item.createdAt),
    ].join(',')
  );
  return [header, ...rows].join('\n');
}
