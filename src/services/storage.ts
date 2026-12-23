import {
  createInitialState,
  DEFAULT_ANDROID_CHECKLIST,
  DEFAULT_DAILY_GOAL_SECONDS,
  MAX_DAILY_GOAL_SECONDS,
  MIN_DAILY_GOAL_SECONDS,
} from '../core/engine';
import { AppState, AppTheme } from '../core/types';

export const STORAGE_KEY = 'parky.appState.v1';

export function loadAppState(): { state: AppState; error?: string } {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { state: createInitialState() };
    }
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { state: createInitialState() };
    }
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (
      !parsed ||
      parsed.version !== 1 ||
      !Array.isArray(parsed.tasks) ||
      !Array.isArray(parsed.sessions) ||
      !Array.isArray(parsed.events)
    ) {
      return {
        state: createInitialState(),
        error: 'Saved workspace data was unreadable and has been reset.',
      };
    }
    const rawCountdown = parsed.settings?.startCountdownSeconds;
    const startCountdownSeconds = rawCountdown === 5 ? 5 : 3;
    const rawGoal = parsed.settings?.dailyGoalSeconds;
    const dailyGoalSeconds =
      typeof rawGoal === 'number' && Number.isFinite(rawGoal) && rawGoal >= MIN_DAILY_GOAL_SECONDS
        ? Math.min(MAX_DAILY_GOAL_SECONDS, Math.floor(rawGoal))
        : DEFAULT_DAILY_GOAL_SECONDS;
    const dailyHistory =
      parsed.dailyHistory &&
      typeof parsed.dailyHistory === 'object' &&
      !Array.isArray(parsed.dailyHistory)
        ? parsed.dailyHistory
        : {};
    const rawTheme = parsed.settings?.theme;
    const theme: AppTheme =
      rawTheme === 'gray' || rawTheme === 'black' ? rawTheme : 'white';
    return {
      state: {
        version: 1,
        tasks: parsed.tasks,
        sessions: parsed.sessions,
        events: parsed.events,
        activeSessionId: parsed.activeSessionId ?? null,
        lastOpenedDate:
          typeof parsed.lastOpenedDate === 'string'
            ? parsed.lastOpenedDate
            : createInitialState().lastOpenedDate,
        notificationAsked: Boolean(parsed.notificationAsked),
        settings: {
          startCountdownSeconds,
          dailyGoalSeconds,
          liveTimerNotification:
            typeof parsed.settings?.liveTimerNotification === 'boolean'
              ? parsed.settings.liveTimerNotification
              : true,
          soundAndVibration:
            typeof parsed.settings?.soundAndVibration === 'boolean'
              ? parsed.settings.soundAndVibration
              : true,
          theme,
          androidChecklist: parsed.settings?.androidChecklist
            ? {
                notificationsAllowed: Boolean(
                  parsed.settings.androidChecklist.notificationsAllowed
                ),
                batteryUnrestricted: Boolean(
                  parsed.settings.androidChecklist.batteryUnrestricted
                ),
                soundAndVibrationChecked: Boolean(
                  parsed.settings.androidChecklist.soundAndVibrationChecked
                ),
                homeScreenPlaced: Boolean(
                  parsed.settings.androidChecklist.homeScreenPlaced
                ),
              }
            : { ...DEFAULT_ANDROID_CHECKLIST },
        },
        dailyHistory,
      },
    };
  } catch {
    return {
      state: createInitialState(),
      error: 'Could not read saved tasks from browser storage.',
    };
  }
}

export function saveAppState(state: AppState): { ok: boolean; error?: string } {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return { ok: true };
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return { ok: true };
  } catch {
    return {
      ok: false,
      error: 'Unable to save changes to local browser storage.',
    };
  }
}
