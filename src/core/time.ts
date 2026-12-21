import { FocusSession } from './types';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getLocalDateKey(input: Date | string | number = new Date()): string {
  const d = input instanceof Date ? input : new Date(input);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function shiftLocalDateKey(dateKey: string, deltaDays: number): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d + deltaDays, 12, 0, 0, 0);
  return getLocalDateKey(dt);
}

export function getEndOfLocalDayMs(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  return new Date(y, m - 1, d, 23, 59, 59, 999).getTime();
}

export function formatHumanDate(dateKey: string, todayKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, m - 1, d, 12, 0, 0, 0);
  const formatted = dt.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
  if (dateKey === todayKey) {
    return `Today · ${formatted}`;
  }
  const yesterdayKey = shiftLocalDateKey(todayKey, -1);
  if (dateKey === yesterdayKey) {
    return `Yesterday · ${formatted}`;
  }
  return formatted;
}

export function getMonthKey(dateKey: string): string {
  return dateKey.slice(0, 7); // YYYY-MM
}

export function shiftMonthKey(monthKey: string, deltaMonths: number): string {
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(y, m - 1 + deltaMonths, 1, 12, 0, 0, 0);
  return `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}`;
}

export function formatMonthYear(monthKey: string): string {
  const [y, m] = monthKey.split('-').map(Number);
  const dt = new Date(y, m - 1, 1, 12, 0, 0, 0);
  return dt.toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

export function getMonthCalendarCells(monthKey: string): Array<{
  dateKey: string;
  dayNumber: number;
  inCurrentMonth: boolean;
}> {
  const [y, m] = monthKey.split('-').map(Number);
  const firstDay = new Date(y, m - 1, 1, 12, 0, 0, 0);
  const startWeekday = firstDay.getDay(); // 0 (Sun) .. 6 (Sat)
  const daysInMonth = new Date(y, m, 0, 12, 0, 0, 0).getDate();
  const totalCells = Math.ceil((startWeekday + daysInMonth) / 7) * 7;

  const cells: Array<{
    dateKey: string;
    dayNumber: number;
    inCurrentMonth: boolean;
  }> = [];

  for (let i = 0; i < totalCells; i += 1) {
    const dt = new Date(y, m - 1, 1 - startWeekday + i, 12, 0, 0, 0);
    cells.push({
      dateKey: getLocalDateKey(dt),
      dayNumber: dt.getDate(),
      inCurrentMonth: dt.getMonth() === m - 1 && dt.getFullYear() === y,
    });
  }

  return cells;
}

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    return `${hours}:${pad2(minutes)}:${pad2(seconds)}`;
  }
  return `${pad2(minutes)}:${pad2(seconds)}`;
}

export function splitSecondsToHms(totalSeconds: number): {
  hours: number;
  minutes: number;
  seconds: number;
} {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  return { hours, minutes, seconds };
}

export function hmsToSeconds(hours: number, minutes: number, seconds: number): number {
  return Math.max(0, Math.floor(hours)) * 3600 + Math.max(0, Math.floor(minutes)) * 60 + Math.max(0, Math.floor(seconds));
}

export function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  if (safe === 0) return '0m';
  if (safe < 60) return `${safe}s`;
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  if (hours > 0) {
    const parts = [`${hours}h`];
    if (minutes > 0) parts.push(`${minutes}m`);
    if (seconds > 0) parts.push(`${seconds}s`);
    return parts.join(' ');
  }
  if (seconds > 0) {
    return `${minutes}m ${seconds}s`;
  }
  return `${minutes}m`;
}

export function getExtensionSeconds(session: FocusSession): number {
  return session.extensions.reduce((sum, ext) => sum + ext.seconds, 0);
}

export function getTotalAllowedSeconds(session: FocusSession): number {
  return session.originalAllocatedSeconds + getExtensionSeconds(session);
}

export function getActiveSeconds(session: FocusSession, nowMs: number = Date.now()): number {
  const totalAllowed = getTotalAllowedSeconds(session);
  if (session.status !== 'running' || !session.lastResumedAt) {
    return Math.min(totalAllowed, Math.max(0, session.accumulatedActiveSeconds));
  }
  const resumedMs = Date.parse(session.lastResumedAt);
  if (Number.isNaN(resumedMs)) {
    return Math.min(totalAllowed, Math.max(0, session.accumulatedActiveSeconds));
  }
  const elapsedSinceResume = Math.max(0, Math.floor((nowMs - resumedMs) / 1000));
  return Math.min(totalAllowed, session.accumulatedActiveSeconds + elapsedSinceResume);
}

export function getRemainingSeconds(session: FocusSession, nowMs: number = Date.now()): number {
  const totalAllowed = getTotalAllowedSeconds(session);
  const active = getActiveSeconds(session, nowMs);
  return Math.max(0, totalAllowed - active);
}

export function getExpirationTimestampMs(session: FocusSession): number | null {
  if (session.status !== 'running' || !session.lastResumedAt) {
    return null;
  }
  const resumedMs = Date.parse(session.lastResumedAt);
  if (Number.isNaN(resumedMs)) return null;
  const totalAllowed = getTotalAllowedSeconds(session);
  const remainingBeforeResume = Math.max(0, totalAllowed - session.accumulatedActiveSeconds);
  return resumedMs + remainingBeforeResume * 1000;
}
