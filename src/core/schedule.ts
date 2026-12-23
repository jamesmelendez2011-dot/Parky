import { getLocalDateKey } from './time';
import { Task } from './types';

export type ScheduledTaskPhase = 'upcoming' | 'active' | 'ended';

export interface ScheduledTaskProgress {
  phase: ScheduledTaskPhase;
  startMs: number;
  endMs: number;
  totalSeconds: number;
  elapsedSeconds: number;
  remainingSeconds: number;
  progressPercent: number;
}

const TIME_PATTERN = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function isValidWallClockTime(hhmm: string | undefined): hhmm is string {
  return typeof hhmm === 'string' && TIME_PATTERN.test(hhmm.trim());
}

export function parseTimeToMinutes(hhmm: string): number | null {
  if (!isValidWallClockTime(hhmm)) return null;
  const [hStr, mStr] = hhmm.trim().split(':');
  return Number.parseInt(hStr, 10) * 60 + Number.parseInt(mStr, 10);
}

export function getScheduledDurationSeconds(
  startTime: string | undefined,
  endTime: string | undefined
): number {
  if (!startTime || !endTime) return 0;
  const startMin = parseTimeToMinutes(startTime);
  const endMin = parseTimeToMinutes(endTime);
  if (startMin === null || endMin === null) return 0;
  if (endMin <= startMin) return 0;
  return (endMin - startMin) * 60;
}

export function isScheduledTask(task: Task): boolean {
  return (
    task.mode === 'scheduled' &&
    isValidWallClockTime(task.scheduledStartTime) &&
    isValidWallClockTime(task.scheduledEndTime)
  );
}

export function formatClockTime12h(hhmm: string): string {
  const mins = parseTimeToMinutes(hhmm);
  if (mins === null) return hhmm;
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const suffix = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatScheduleRange(startTime: string, endTime: string): string {
  return `${formatClockTime12h(startTime)} – ${formatClockTime12h(endTime)}`;
}

export type ClockMeridiem = 'AM' | 'PM';

export interface Clock12hParts {
  hour12: number; // 1..12
  minute: number; // 0..59
  meridiem: ClockMeridiem;
}

export function splitHHMMTo12h(hhmm: string): Clock12hParts {
  const mins = parseTimeToMinutes(hhmm);
  const safeMins = mins ?? 9 * 60;
  const h24 = Math.floor(safeMins / 60);
  const minute = safeMins % 60;
  const meridiem: ClockMeridiem = h24 >= 12 ? 'PM' : 'AM';
  const hour12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return { hour12, minute, meridiem };
}

export function join12hToHHMM(
  hour12: number,
  minute: number,
  meridiem: ClockMeridiem
): string {
  const safeH12 = Math.min(12, Math.max(1, Math.floor(hour12)));
  const safeMin = Math.min(59, Math.max(0, Math.floor(minute)));
  let h24: number;
  if (meridiem === 'AM') {
    h24 = safeH12 === 12 ? 0 : safeH12;
  } else {
    h24 = safeH12 === 12 ? 12 : safeH12 + 12;
  }
  return `${String(h24).padStart(2, '0')}:${String(safeMin).padStart(2, '0')}`;
}

/**
 * Returns local wall-clock epoch timestamps [startMs, endMs] for a YYYY-MM-DD dateKey.
 */
export function getScheduledWindowMs(
  dateKey: string,
  startTime: string,
  endTime: string
): { startMs: number; endMs: number } | null {
  const startMin = parseTimeToMinutes(startTime);
  const endMin = parseTimeToMinutes(endTime);
  if (startMin === null || endMin === null || endMin <= startMin) return null;

  const dateParts = dateKey.split('-').map((p) => Number.parseInt(p, 10));
  if (dateParts.length !== 3 || dateParts.some((n) => !Number.isFinite(n))) {
    return null;
  }
  const [y, m, d] = dateParts;
  const startMs = new Date(
    y,
    m - 1,
    d,
    Math.floor(startMin / 60),
    startMin % 60,
    0,
    0
  ).getTime();
  const endMs = new Date(
    y,
    m - 1,
    d,
    Math.floor(endMin / 60),
    endMin % 60,
    0,
    0
  ).getTime();
  return { startMs, endMs };
}

/**
 * Computes pure wall-clock progress for a scheduled task (whether the app was open or closed).
 * If the task was manually finished early on its scheduled date, caps elapsed time at completedAt.
 */
export function getScheduledTaskProgress(
  task: Task,
  nowMs: number,
  dateKey: string = task.scheduledDate
): ScheduledTaskProgress | null {
  if (!isScheduledTask(task)) return null;
  const window = getScheduledWindowMs(
    dateKey,
    task.scheduledStartTime!,
    task.scheduledEndTime!
  );
  if (!window) return null;

  const { startMs, endMs } = window;
  const totalSeconds = Math.max(0, Math.round((endMs - startMs) / 1000));

  let effectiveNowMs = nowMs;
  if (task.status === 'completed' && task.completedAt) {
    const completedMs = new Date(task.completedAt).getTime();
    if (
      Number.isFinite(completedMs) &&
      getLocalDateKey(task.completedAt) === dateKey &&
      completedMs < endMs
    ) {
      effectiveNowMs = Math.max(startMs, completedMs);
    }
  }

  if (effectiveNowMs < startMs) {
    return {
      phase: 'upcoming',
      startMs,
      endMs,
      totalSeconds,
      elapsedSeconds: 0,
      remainingSeconds: totalSeconds,
      progressPercent: 0,
    };
  }

  if (effectiveNowMs >= endMs || task.status === 'completed') {
    const clampedEnd = Math.min(endMs, Math.max(startMs, effectiveNowMs));
    const elapsedSeconds = Math.floor((clampedEnd - startMs) / 1000);
    return {
      phase: 'ended',
      startMs,
      endMs,
      totalSeconds,
      elapsedSeconds,
      remainingSeconds: 0,
      progressPercent: totalSeconds > 0 ? Math.min(100, (elapsedSeconds / totalSeconds) * 100) : 100,
    };
  }

  const elapsedSeconds = Math.floor((effectiveNowMs - startMs) / 1000);
  const remainingSeconds = Math.max(0, Math.ceil((endMs - effectiveNowMs) / 1000));
  const progressPercent =
    totalSeconds > 0 ? Math.min(100, Math.max(0, (elapsedSeconds / totalSeconds) * 100)) : 0;

  return {
    phase: 'active',
    startMs,
    endMs,
    totalSeconds,
    elapsedSeconds,
    remainingSeconds,
    progressPercent,
  };
}

/**
 * Credits a scheduled task's wall-clock elapsed seconds strictly for the requested local dateKey.
 */
export function getScheduledSecondsForDate(
  task: Task,
  dateKey: string,
  nowMs: number
): number {
  if (!isScheduledTask(task)) return 0;
  if (task.scheduledDate !== dateKey) return 0;
  const progress = getScheduledTaskProgress(task, nowMs, dateKey);
  return progress ? progress.elapsedSeconds : 0;
}
