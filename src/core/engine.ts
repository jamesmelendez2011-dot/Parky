import {
  formatHumanDate,
  getActiveSeconds,
  getEndOfLocalDayMs,
  getExpirationTimestampMs,
  getExtensionSeconds,
  getLocalDateKey,
  getRemainingSeconds,
  getTotalAllowedSeconds,
} from './time';
import {
  getScheduledDurationSeconds,
  getScheduledSecondsForDate,
  getScheduledTaskProgress,
  isScheduledTask,
  isValidWallClockTime,
} from './schedule';
import {
  ActionResult,
  AndroidSetupChecklist,
  AppState,
  AppTheme,
  DailyGoalProgress,
  DailyHistoryRecord,
  DailyHistoryTaskSnapshot,
  DailyStatistics,
  FocusSession,
  GoalTier,
  SessionEvent,
  StartCountdownSeconds,
  Task,
  TaskMode,
} from './types';

export const DEFAULT_ANDROID_CHECKLIST: AndroidSetupChecklist = {
  notificationsAllowed: false,
  batteryUnrestricted: false,
  soundAndVibrationChecked: false,
  homeScreenPlaced: false,
};

export const DEFAULT_DAILY_GOAL_SECONDS = 2 * 3600;
export const MIN_DAILY_GOAL_SECONDS = 60;
export const MAX_DAILY_GOAL_SECONDS = 16 * 3600;

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createInitialState(nowMs: number = Date.now()): AppState {
  return {
    version: 1,
    tasks: [],
    sessions: [],
    events: [],
    activeSessionId: null,
    lastOpenedDate: getLocalDateKey(new Date(nowMs)),
    notificationAsked: false,
    settings: {
      startCountdownSeconds: 3,
      dailyGoalSeconds: DEFAULT_DAILY_GOAL_SECONDS,
      liveTimerNotification: true,
      soundAndVibration: true,
      theme: 'white',
      androidChecklist: { ...DEFAULT_ANDROID_CHECKLIST },
    },
    dailyHistory: {},
  };
}

function buildDailyHistoryRecord(
  state: AppState,
  dateKey: string,
  nowMs: number,
  options?: {
    overrideGoalSeconds?: number;
    markUnfinishedAsCarriedOver?: boolean;
  }
): DailyHistoryRecord {
  const stats = computeDailyStatistics(state, dateKey, nowMs);
  const existingRecord = state.dailyHistory?.[dateKey];
  const goalSeconds =
    options?.overrideGoalSeconds ??
    existingRecord?.goalSeconds ??
    state.settings.dailyGoalSeconds;

  const taskSnapshots: DailyHistoryTaskSnapshot[] = stats.plannedTasks.map((task) => {
    const daySessions = state.sessions.filter(
      (s) => s.taskId === task.id && getLocalDateKey(s.startedAt) === dateKey
    );
    const activeSeconds =
      daySessions.reduce((sum, s) => sum + getActiveSeconds(s, nowMs), 0) +
      getScheduledSecondsForDate(task, dateKey, nowMs);
    const extensionSeconds = daySessions.reduce(
      (sum, s) => sum + getExtensionSeconds(s),
      0
    );
    const completedThisDay =
      task.status === 'completed' &&
      (task.completedAt
        ? getLocalDateKey(task.completedAt) === dateKey
        : task.scheduledDate === dateKey);

    let status: DailyHistoryTaskSnapshot['status'];
    if (completedThisDay) {
      status = 'completed';
    } else if (
      options?.markUnfinishedAsCarriedOver ||
      task.carriedOverFrom === dateKey ||
      task.scheduledDate > dateKey
    ) {
      status = 'carried_over';
    } else if (task.status === 'in_progress') {
      status = 'in_progress';
    } else {
      status = 'todo';
    }

    return {
      id: task.id,
      title: task.title,
      allocatedSeconds: task.allocatedSeconds,
      extensionSeconds,
      activeSeconds,
      status,
    };
  });

  return {
    dateKey,
    goalSeconds,
    activeFocusSeconds: stats.activeFocusSeconds,
    plannedTasksCount: stats.plannedTasksCount,
    completedTasksCount: stats.completedTasksCount,
    completionRate: stats.completionRate,
    tasks: taskSnapshots,
    updatedAt: new Date(nowMs).toISOString(),
  };
}

function withDaySnapshot(
  state: AppState,
  dateKey: string,
  nowMs: number,
  options?: {
    overrideGoalSeconds?: number;
    markUnfinishedAsCarriedOver?: boolean;
  }
): AppState {
  const existingMap = state.dailyHistory ?? {};
  const record = buildDailyHistoryRecord(state, dateKey, nowMs, options);
  return {
    ...state,
    dailyHistory: {
      ...existingMap,
      [dateKey]: record,
    },
  };
}

export function backfillDailyHistory(
  state: AppState,
  nowMs: number = Date.now()
): AppState {
  const todayKey = getLocalDateKey(new Date(nowMs));
  const candidateDates = new Set<string>();
  for (const t of state.tasks) {
    if (t.scheduledDate < todayKey) candidateDates.add(t.scheduledDate);
    if (t.completedAt) {
      const ck = getLocalDateKey(t.completedAt);
      if (ck < todayKey) candidateDates.add(ck);
    }
    if (Array.isArray(t.plannedDates)) {
      for (const d of t.plannedDates) {
        if (d < todayKey) candidateDates.add(d);
      }
    }
  }
  for (const s of state.sessions) {
    const sk = getLocalDateKey(s.startedAt);
    if (sk < todayKey) candidateDates.add(sk);
  }

  let nextHistory = state.dailyHistory ? { ...state.dailyHistory } : {};
  let changed = !state.dailyHistory;

  for (const dateKey of candidateDates) {
    if (!nextHistory[dateKey]) {
      nextHistory[dateKey] = buildDailyHistoryRecord(state, dateKey, nowMs, {
        markUnfinishedAsCarriedOver: true,
      });
      changed = true;
    }
  }

  if (!nextHistory[todayKey]) {
    const todayStats = computeDailyStatistics(state, todayKey, nowMs);
    if (todayStats.plannedTasksCount > 0 || todayStats.activeFocusSeconds > 0) {
      nextHistory[todayKey] = buildDailyHistoryRecord(state, todayKey, nowMs, {
        overrideGoalSeconds: state.settings.dailyGoalSeconds,
      });
      changed = true;
    }
  }

  if (!changed) return state;
  return {
    ...state,
    dailyHistory: nextHistory,
  };
}

export function getDayRecord(
  state: AppState,
  dateKey: string,
  nowMs: number = Date.now()
): DailyHistoryRecord {
  const todayKey = getLocalDateKey(new Date(nowMs));
  if (dateKey === todayKey) {
    return buildDailyHistoryRecord(state, dateKey, nowMs, {
      overrideGoalSeconds: state.settings.dailyGoalSeconds,
    });
  }
  const saved = state.dailyHistory?.[dateKey];
  if (saved) {
    return saved;
  }
  return buildDailyHistoryRecord(state, dateKey, nowMs, {
    overrideGoalSeconds: state.settings.dailyGoalSeconds,
  });
}

export function updateStartCountdown(
  state: AppState,
  seconds: StartCountdownSeconds
): AppState {
  return {
    ...state,
    settings: {
      ...state.settings,
      startCountdownSeconds: seconds,
    },
  };
}

export function updateDailyGoal(
  state: AppState,
  goalSeconds: number,
  nowMs: number = Date.now()
): AppState {
  const clamped = Math.min(
    MAX_DAILY_GOAL_SECONDS,
    Math.max(MIN_DAILY_GOAL_SECONDS, Math.floor(goalSeconds))
  );
  const todayKey = getLocalDateKey(new Date(nowMs));
  const updated: AppState = {
    ...state,
    settings: {
      ...state.settings,
      dailyGoalSeconds: clamped,
    },
  };
  return withDaySnapshot(updated, todayKey, nowMs, {
    overrideGoalSeconds: clamped,
  });
}

export function updateNotificationSettings(
  state: AppState,
  patch: Partial<Pick<AppState['settings'], 'liveTimerNotification' | 'soundAndVibration'>>
): AppState {
  return {
    ...state,
    settings: {
      ...state.settings,
      ...(typeof patch.liveTimerNotification === 'boolean'
        ? { liveTimerNotification: patch.liveTimerNotification }
        : {}),
      ...(typeof patch.soundAndVibration === 'boolean'
        ? { soundAndVibration: patch.soundAndVibration }
        : {}),
    },
  };
}

export function updateTheme(state: AppState, theme: AppTheme): AppState {
  const safeTheme: AppTheme =
    theme === 'gray' || theme === 'black' ? theme : 'white';
  return {
    ...state,
    settings: {
      ...state.settings,
      theme: safeTheme,
    },
  };
}

export function updateAndroidChecklist(
  state: AppState,
  patch: Partial<AndroidSetupChecklist>
): AppState {
  return {
    ...state,
    settings: {
      ...state.settings,
      androidChecklist: {
        ...state.settings.androidChecklist,
        ...(typeof patch.notificationsAllowed === 'boolean'
          ? { notificationsAllowed: patch.notificationsAllowed }
          : {}),
        ...(typeof patch.batteryUnrestricted === 'boolean'
          ? { batteryUnrestricted: patch.batteryUnrestricted }
          : {}),
        ...(typeof patch.soundAndVibrationChecked === 'boolean'
          ? { soundAndVibrationChecked: patch.soundAndVibrationChecked }
          : {}),
        ...(typeof patch.homeScreenPlaced === 'boolean'
          ? { homeScreenPlaced: patch.homeScreenPlaced }
          : {}),
      },
    },
  };
}

export function countAndroidChecklistDone(checklist: AndroidSetupChecklist): {
  done: number;
  total: number;
} {
  const values = [
    checklist.notificationsAllowed,
    checklist.batteryUnrestricted,
    checklist.soundAndVibrationChecked,
    checklist.homeScreenPlaced,
  ];
  return {
    done: values.filter(Boolean).length,
    total: values.length,
  };
}

export function computeDailyGoalProgress(
  activeSeconds: number,
  goalSeconds: number
): DailyGoalProgress {
  const safeGoal = Math.max(MIN_DAILY_GOAL_SECONDS, Math.floor(goalSeconds));
  const safeActive = Math.max(0, Math.floor(activeSeconds));
  const ratio = safeActive / safeGoal;
  const percent = Math.round(ratio * 100);
  const fillPercent = Math.min(100, Math.max(0, ratio * 100));

  let tier: GoalTier = 'idle';
  let statusLabel = 'Ready to begin';

  if (safeActive === 0) {
    tier = 'idle';
    statusLabel = 'Ready to begin';
  } else if (ratio < 0.25) {
    tier = 'started';
    statusLabel = 'Getting started';
  } else if (ratio < 0.5) {
    tier = 'quarter';
    statusLabel = 'Quarter way there';
  } else if (ratio < 0.75) {
    tier = 'half';
    statusLabel = 'Halfway there';
  } else if (ratio < 1) {
    tier = 'three_quarters';
    statusLabel = 'Almost there';
  } else if (ratio < 1.5) {
    tier = 'reached';
    statusLabel = 'Daily goal reached';
  } else if (ratio < 2) {
    tier = 'exceeded';
    statusLabel = 'Beyond the goal';
  } else {
    tier = 'unstoppable';
    statusLabel = 'Double goal achieved';
  }

  return {
    activeSeconds: safeActive,
    goalSeconds: safeGoal,
    percent,
    fillPercent,
    tier,
    statusLabel,
  };
}

export function getLatestSessionForTask(
  state: AppState,
  taskId: string,
  options?: { includePreviousDays?: boolean; todayKey?: string }
): FocusSession | undefined {
  const includePrevious = options?.includePreviousDays ?? true;
  const todayKey = options?.todayKey;
  const matching = state.sessions.filter((s) => {
    if (s.taskId !== taskId) return false;
    if (!includePrevious && todayKey && getLocalDateKey(s.startedAt) !== todayKey) {
      return false;
    }
    return true;
  });
  if (matching.length === 0) return undefined;
  return matching[matching.length - 1];
}

export function getOpenSessionForTask(
  state: AppState,
  taskId: string,
  todayKey?: string
): FocusSession | undefined {
  const matching = state.sessions.filter((s) => {
    if (s.taskId !== taskId) return false;
    if (s.status !== 'running' && s.status !== 'paused' && s.status !== 'expired') {
      return false;
    }
    if (todayKey && getLocalDateKey(s.startedAt) !== todayKey) {
      return false;
    }
    return true;
  });
  return matching[matching.length - 1];
}

export function reconcileSessions(
  state: AppState,
  nowMs: number = Date.now()
): { state: AppState; newlyExpiredSessions: FocusSession[] } {
  const newlyExpiredSessions: FocusSession[] = [];
  let changed = false;
  const newEvents: SessionEvent[] = [];

  const updatedSessions = state.sessions.map((session) => {
    if (session.status !== 'running' || !session.lastResumedAt) {
      return session;
    }
    const expirationMs = getExpirationTimestampMs(session);
    if (expirationMs !== null && nowMs >= expirationMs) {
      changed = true;
      const totalAllowed = getTotalAllowedSeconds(session);
      const expiredIso = new Date(expirationMs).toISOString();
      const expiredSession: FocusSession = {
        ...session,
        status: 'expired',
        accumulatedActiveSeconds: totalAllowed,
        lastResumedAt: undefined,
        expiredAt: expiredIso,
      };
      newlyExpiredSessions.push(expiredSession);
      newEvents.push({
        id: createId('evt'),
        sessionId: session.id,
        taskId: session.taskId,
        eventType: 'expired',
        occurredAt: expiredIso,
        durationSeconds: totalAllowed,
      });
      return expiredSession;
    }
    return session;
  });

  if (!changed) {
    return { state, newlyExpiredSessions };
  }

  let nextActiveSessionId = state.activeSessionId;
  if (
    nextActiveSessionId &&
    newlyExpiredSessions.some((s) => s.id === nextActiveSessionId)
  ) {
    nextActiveSessionId = null;
  }

  return {
    state: {
      ...state,
      sessions: updatedSessions,
      events: [...state.events, ...newEvents],
      activeSessionId: nextActiveSessionId,
    },
    newlyExpiredSessions,
  };
}

export function reconcileScheduledTasks(
  state: AppState,
  nowMs: number = Date.now()
): { state: AppState; changed: boolean } {
  const nowIso = new Date(nowMs).toISOString();
  const todayKey = getLocalDateKey(new Date(nowMs));
  const affectedDates = new Set<string>();
  let changed = false;

  const updatedTasks = state.tasks.map((task) => {
    if (!isScheduledTask(task) || task.status === 'completed') {
      return task;
    }
    const progress = getScheduledTaskProgress(task, nowMs, task.scheduledDate);
    if (!progress) return task;

    if (progress.phase === 'ended') {
      changed = true;
      affectedDates.add(task.scheduledDate);
      return {
        ...task,
        status: 'completed' as const,
        completedAt: new Date(progress.endMs).toISOString(),
        updatedAt: nowIso,
      };
    }

    if (progress.phase === 'active' && task.status === 'todo') {
      changed = true;
      affectedDates.add(task.scheduledDate);
      return {
        ...task,
        status: 'in_progress' as const,
        updatedAt: nowIso,
      };
    }

    if (progress.phase === 'upcoming' && task.status === 'in_progress') {
      changed = true;
      affectedDates.add(task.scheduledDate);
      return {
        ...task,
        status: 'todo' as const,
        updatedAt: nowIso,
      };
    }

    return task;
  });

  if (!changed) {
    return { state, changed: false };
  }

  let nextState: AppState = {
    ...state,
    tasks: updatedTasks,
  };

  for (const dateKey of affectedDates) {
    nextState = withDaySnapshot(
      nextState,
      dateKey,
      nowMs,
      dateKey === todayKey
        ? { overrideGoalSeconds: nextState.settings.dailyGoalSeconds }
        : undefined
    );
  }

  return { state: nextState, changed: true };
}

export function createTask(
  state: AppState,
  input: {
    title: string;
    description?: string;
    allocatedSeconds: number;
    repeatDaily?: boolean;
    mode?: TaskMode;
    scheduledStartTime?: string;
    scheduledEndTime?: string;
  },
  nowMs: number = Date.now()
): ActionResult<Task> {
  const title = input.title.trim();
  if (!title) {
    return { ok: false, state, error: 'Please enter a task title.' };
  }
  if (title.length > 160) {
    return { ok: false, state, error: 'Task title must be 160 characters or fewer.' };
  }

  const mode: TaskMode = input.mode === 'scheduled' ? 'scheduled' : 'timer';
  let allocatedSeconds = Math.floor(input.allocatedSeconds);
  let scheduledStartTime: string | undefined;
  let scheduledEndTime: string | undefined;

  if (mode === 'scheduled') {
    if (
      !isValidWallClockTime(input.scheduledStartTime) ||
      !isValidWallClockTime(input.scheduledEndTime)
    ) {
      return { ok: false, state, error: 'Please select both start and end times.' };
    }
    const startTrimmed = input.scheduledStartTime.trim();
    const endTrimmed = input.scheduledEndTime.trim();
    const duration = getScheduledDurationSeconds(startTrimmed, endTrimmed);
    if (duration <= 0) {
      return { ok: false, state, error: 'End time must be after start time.' };
    }
    if (duration > 24 * 3600) {
      return { ok: false, state, error: 'Scheduled duration cannot exceed 24 hours.' };
    }
    allocatedSeconds = duration;
    scheduledStartTime = startTrimmed;
    scheduledEndTime = endTrimmed;
  } else {
    if (!Number.isFinite(allocatedSeconds) || allocatedSeconds <= 0) {
      return { ok: false, state, error: 'Please select a positive time limit.' };
    }
    if (allocatedSeconds > 8 * 3600) {
      return { ok: false, state, error: 'Time limit cannot exceed 8 hours per task.' };
    }
  }

  const description = input.description?.trim() || undefined;
  const nowIso = new Date(nowMs).toISOString();
  const todayKey = getLocalDateKey(new Date(nowMs));
  const repeatDaily = Boolean(input.repeatDaily);

  const task: Task = {
    id: createId('task'),
    title,
    description,
    allocatedSeconds,
    status: 'todo',
    createdAt: nowIso,
    scheduledDate: todayKey,
    plannedDates: [todayKey],
    repeatDaily: repeatDaily || undefined,
    recurrenceGroupId: repeatDaily ? createId('rec') : undefined,
    mode: mode === 'scheduled' ? 'scheduled' : undefined,
    scheduledStartTime,
    scheduledEndTime,
    updatedAt: nowIso,
  };

  let nextState = withDaySnapshot(
    {
      ...state,
      tasks: [task, ...state.tasks],
    },
    todayKey,
    nowMs,
    { overrideGoalSeconds: state.settings.dailyGoalSeconds }
  );

  if (mode === 'scheduled') {
    nextState = reconcileScheduledTasks(nextState, nowMs).state;
  }

  const finalTask = nextState.tasks.find((t) => t.id === task.id) ?? task;

  return {
    ok: true,
    state: nextState,
    data: finalTask,
  };
}

export function updateTask(
  state: AppState,
  taskId: string,
  updates: {
    title: string;
    description?: string;
    allocatedSeconds: number;
    repeatDaily?: boolean;
    mode?: TaskMode;
    scheduledStartTime?: string;
    scheduledEndTime?: string;
  },
  nowMs: number = Date.now()
): ActionResult<Task> {
  const existing = state.tasks.find((t) => t.id === taskId);
  if (!existing) {
    return { ok: false, state, error: 'Task not found.' };
  }
  const title = updates.title.trim();
  if (!title) {
    return { ok: false, state, error: 'Task title cannot be empty.' };
  }
  if (title.length > 160) {
    return { ok: false, state, error: 'Task title must be 160 characters or fewer.' };
  }

  const nextMode: TaskMode =
    updates.mode !== undefined
      ? updates.mode === 'scheduled'
        ? 'scheduled'
        : 'timer'
      : isScheduledTask(existing)
      ? 'scheduled'
      : 'timer';

  let allocatedSeconds = Math.floor(updates.allocatedSeconds);
  let scheduledStartTime: string | undefined;
  let scheduledEndTime: string | undefined;

  if (nextMode === 'scheduled') {
    const startCandidate = updates.scheduledStartTime ?? existing.scheduledStartTime;
    const endCandidate = updates.scheduledEndTime ?? existing.scheduledEndTime;
    if (
      !isValidWallClockTime(startCandidate) ||
      !isValidWallClockTime(endCandidate)
    ) {
      return { ok: false, state, error: 'Please select both start and end times.' };
    }
    const startTrimmed = startCandidate.trim();
    const endTrimmed = endCandidate.trim();
    const duration = getScheduledDurationSeconds(startTrimmed, endTrimmed);
    if (duration <= 0) {
      return { ok: false, state, error: 'End time must be after start time.' };
    }
    if (duration > 24 * 3600) {
      return { ok: false, state, error: 'Scheduled duration cannot exceed 24 hours.' };
    }
    allocatedSeconds = duration;
    scheduledStartTime = startTrimmed;
    scheduledEndTime = endTrimmed;
  } else {
    if (!Number.isFinite(allocatedSeconds) || allocatedSeconds <= 0) {
      return { ok: false, state, error: 'Please select a positive time limit.' };
    }
    if (allocatedSeconds > 8 * 3600) {
      return { ok: false, state, error: 'Time limit cannot exceed 8 hours per task.' };
    }
  }

  const nowIso = new Date(nowMs).toISOString();
  const nextRepeatDaily =
    updates.repeatDaily !== undefined ? Boolean(updates.repeatDaily) : Boolean(existing.repeatDaily);
  const nextRecurrenceGroupId = nextRepeatDaily
    ? existing.recurrenceGroupId ?? createId('rec')
    : existing.recurrenceGroupId;

  const hasOpenSession = Boolean(getOpenSessionForTask(state, taskId));
  const nextStatus =
    nextMode === 'timer' &&
    isScheduledTask(existing) &&
    existing.status === 'in_progress' &&
    !hasOpenSession
      ? ('todo' as const)
      : existing.status;

  const updated: Task = {
    ...existing,
    title,
    description: updates.description?.trim() || undefined,
    allocatedSeconds,
    status: nextStatus,
    repeatDaily: nextRepeatDaily,
    recurrenceGroupId: nextRecurrenceGroupId,
    mode: nextMode === 'scheduled' ? 'scheduled' : undefined,
    scheduledStartTime,
    scheduledEndTime,
    updatedAt: nowIso,
  };

  // Note: Per PRD 04 §5, editing allocatedSeconds does NOT mutate active/existing session allocations.
  const todayKey = getLocalDateKey(new Date(nowMs));
  let nextState = withDaySnapshot(
    {
      ...state,
      tasks: state.tasks.map((t) => {
        if (t.id === taskId) return updated;
        // Keep older instances from resurrecting if recurrence was turned off
        if (
          !nextRepeatDaily &&
          existing.recurrenceGroupId &&
          t.recurrenceGroupId === existing.recurrenceGroupId &&
          t.repeatDaily
        ) {
          return { ...t, repeatDaily: false };
        }
        return t;
      }),
    },
    todayKey,
    nowMs,
    { overrideGoalSeconds: state.settings.dailyGoalSeconds }
  );

  if (nextMode === 'scheduled') {
    nextState = reconcileScheduledTasks(nextState, nowMs).state;
  }

  const finalTask = nextState.tasks.find((t) => t.id === taskId) ?? updated;

  return {
    ok: true,
    state: nextState,
    data: finalTask,
  };
}

export function deleteTask(
  state: AppState,
  taskId: string,
  nowMs: number = Date.now()
): ActionResult<void> {
  const existing = state.tasks.find((t) => t.id === taskId);
  if (!existing) {
    return { ok: false, state, error: 'Task not found.' };
  }

  const reconciled = reconcileSessions(state, nowMs).state;
  const openSession = reconciled.sessions.find(
    (s) => s.taskId === taskId && (s.status === 'running' || s.status === 'paused' || s.status === 'expired')
  );

  const nowIso = new Date(nowMs).toISOString();
  let nextSessions = reconciled.sessions;
  let nextEvents = reconciled.events;
  let nextActiveSessionId = reconciled.activeSessionId;

  if (openSession) {
    const activeSec = getActiveSeconds(openSession, nowMs);
    nextSessions = reconciled.sessions.map((s) =>
      s.id === openSession.id
        ? {
            ...s,
            status: 'cancelled',
            accumulatedActiveSeconds: activeSec,
            lastResumedAt: undefined,
            endedAt: nowIso,
          }
        : s
    );
    nextEvents = [
      ...reconciled.events,
      {
        id: createId('evt'),
        sessionId: openSession.id,
        taskId,
        eventType: 'cancelled',
        occurredAt: nowIso,
        durationSeconds: activeSec,
      },
    ];
    if (nextActiveSessionId === openSession.id) {
      nextActiveSessionId = null;
    }
  }

  const todayKey = getLocalDateKey(new Date(nowMs));
  const nextState = withDaySnapshot(
    {
      ...reconciled,
      tasks: reconciled.tasks
        .filter((t) => t.id !== taskId)
        .map((t) =>
          existing.recurrenceGroupId &&
          t.recurrenceGroupId === existing.recurrenceGroupId &&
          t.repeatDaily
            ? { ...t, repeatDaily: false }
            : t
        ),
      sessions: nextSessions,
      events: nextEvents,
      activeSessionId: nextActiveSessionId,
    },
    todayKey,
    nowMs,
    { overrideGoalSeconds: reconciled.settings.dailyGoalSeconds }
  );

  return {
    ok: true,
    state: nextState,
  };
}

function pauseRunningSessionInternal(
  state: AppState,
  sessionId: string,
  nowMs: number
): AppState {
  const target = state.sessions.find((s) => s.id === sessionId);
  if (!target || target.status !== 'running') {
    return state;
  }
  const activeSec = getActiveSeconds(target, nowMs);
  const nowIso = new Date(nowMs).toISOString();

  const updatedSession: FocusSession = {
    ...target,
    status: 'paused',
    accumulatedActiveSeconds: activeSec,
    lastResumedAt: undefined,
  };

  const pauseEvent: SessionEvent = {
    id: createId('evt'),
    sessionId: target.id,
    taskId: target.taskId,
    eventType: 'paused',
    occurredAt: nowIso,
    durationSeconds: activeSec,
  };

  return {
    ...state,
    sessions: state.sessions.map((s) => (s.id === sessionId ? updatedSession : s)),
    events: [...state.events, pauseEvent],
    activeSessionId: state.activeSessionId === sessionId ? null : state.activeSessionId,
  };
}

export function startOrResumeTask(
  state: AppState,
  taskId: string,
  nowMs: number = Date.now()
): ActionResult<{ session: FocusSession; pausedOtherTaskTitle?: string }> {
  const reconciled = reconcileSessions(state, nowMs).state;
  const task = reconciled.tasks.find((t) => t.id === taskId);
  if (!task) {
    return { ok: false, state: reconciled, error: 'Task not found.' };
  }
  if (task.status === 'completed') {
    return { ok: false, state: reconciled, error: 'Completed tasks cannot be started.' };
  }
  if (isScheduledTask(task)) {
    return {
      ok: false,
      state: reconciled,
      error: 'Scheduled tasks count automatically during their set hours.',
    };
  }

  const todayKey = getLocalDateKey(new Date(nowMs));
  const nowIso = new Date(nowMs).toISOString();

  // Check if this task already has an open session from today
  const existingOpen = getOpenSessionForTask(reconciled, taskId, todayKey);

  // If this task's session is already expired, open Focus Mode in expired state (after pausing any other running session)
  let nextState = reconciled;
  let pausedOtherTaskTitle: string | undefined;

  const runningSessions = nextState.sessions.filter(
    (s) => s.status === 'running' && s.taskId !== taskId
  );
  for (const running of runningSessions) {
    const otherTask = nextState.tasks.find((t) => t.id === running.taskId);
    if (otherTask) {
      pausedOtherTaskTitle = otherTask.title;
    }
    nextState = pauseRunningSessionInternal(nextState, running.id, nowMs);
  }

  if (existingOpen) {
    if (existingOpen.status === 'running') {
      return {
        ok: true,
        state: {
          ...nextState,
          activeSessionId: existingOpen.id,
        },
        data: { session: existingOpen, pausedOtherTaskTitle },
      };
    }

    if (existingOpen.status === 'expired') {
      return {
        ok: true,
        state: nextState,
        data: { session: existingOpen, pausedOtherTaskTitle },
      };
    }

    // Resume paused session
    const resumedSession: FocusSession = {
      ...existingOpen,
      status: 'running',
      lastResumedAt: nowIso,
    };
    const resumeEvent: SessionEvent = {
      id: createId('evt'),
      sessionId: existingOpen.id,
      taskId,
      eventType: 'resumed',
      occurredAt: nowIso,
      durationSeconds: getRemainingSeconds(existingOpen, nowMs),
    };
    nextState = {
      ...nextState,
      tasks: nextState.tasks.map((t) =>
        t.id === taskId ? { ...t, status: 'in_progress', updatedAt: nowIso } : t
      ),
      sessions: nextState.sessions.map((s) =>
        s.id === existingOpen.id ? resumedSession : s
      ),
      events: [...nextState.events, resumeEvent],
      activeSessionId: existingOpen.id,
    };
    return {
      ok: true,
      state: nextState,
      data: { session: resumedSession, pausedOtherTaskTitle },
    };
  }

  // Create a fresh session
  const newSession: FocusSession = {
    id: createId('sess'),
    taskId,
    originalAllocatedSeconds: task.allocatedSeconds,
    extensions: [],
    startedAt: nowIso,
    status: 'running',
    accumulatedActiveSeconds: 0,
    lastResumedAt: nowIso,
    createdAt: nowIso,
  };

  const startEvent: SessionEvent = {
    id: createId('evt'),
    sessionId: newSession.id,
    taskId,
    eventType: 'started',
    occurredAt: nowIso,
    durationSeconds: task.allocatedSeconds,
  };

  nextState = {
    ...nextState,
    tasks: nextState.tasks.map((t) =>
      t.id === taskId ? { ...t, status: 'in_progress', updatedAt: nowIso } : t
    ),
    sessions: [...nextState.sessions, newSession],
    events: [...nextState.events, startEvent],
    activeSessionId: newSession.id,
  };

  return {
    ok: true,
    state: nextState,
    data: { session: newSession, pausedOtherTaskTitle },
  };
}

export function pauseSession(
  state: AppState,
  sessionId: string,
  nowMs: number = Date.now()
): ActionResult<FocusSession> {
  const reconciled = reconcileSessions(state, nowMs).state;
  const session = reconciled.sessions.find((s) => s.id === sessionId);
  if (!session) {
    return { ok: false, state: reconciled, error: 'Focus session not found.' };
  }
  if (session.status === 'expired') {
    return { ok: false, state: reconciled, error: 'Timer has already expired.' };
  }
  if (session.status !== 'running') {
    return { ok: true, state: reconciled, data: session };
  }
  const todayKey = getLocalDateKey(new Date(nowMs));
  const nextState = withDaySnapshot(
    pauseRunningSessionInternal(reconciled, sessionId, nowMs),
    todayKey,
    nowMs,
    { overrideGoalSeconds: reconciled.settings.dailyGoalSeconds }
  );
  const updated = nextState.sessions.find((s) => s.id === sessionId)!;
  return { ok: true, state: nextState, data: updated };
}

export function extendSession(
  state: AppState,
  sessionId: string,
  additionalSeconds: number,
  nowMs: number = Date.now()
): ActionResult<FocusSession> {
  const reconciled = reconcileSessions(state, nowMs).state;
  const extra = Math.floor(additionalSeconds);
  if (!Number.isFinite(extra) || extra <= 0) {
    return { ok: false, state: reconciled, error: 'Extension time must be greater than zero.' };
  }
  if (extra > 4 * 3600) {
    return { ok: false, state: reconciled, error: 'Extension cannot exceed 4 hours at once.' };
  }

  const session = reconciled.sessions.find((s) => s.id === sessionId);
  if (!session) {
    return { ok: false, state: reconciled, error: 'Focus session not found.' };
  }
  if (session.status === 'completed' || session.status === 'cancelled') {
    return { ok: false, state: reconciled, error: 'Cannot extend a finished session.' };
  }

  // Pause any other running session first to uphold single-timer rule
  let nextState = reconciled;
  for (const running of nextState.sessions.filter((s) => s.status === 'running' && s.id !== sessionId)) {
    nextState = pauseRunningSessionInternal(nextState, running.id, nowMs);
  }

  const nowIso = new Date(nowMs).toISOString();
  const activeSec = getActiveSeconds(session, nowMs);

  const extendedSession: FocusSession = {
    ...session,
    extensions: [
      ...session.extensions,
      { id: createId('ext'), seconds: extra, addedAt: nowIso },
    ],
    accumulatedActiveSeconds: activeSec,
    lastResumedAt: nowIso,
    expiredAt: undefined,
    status: 'running',
  };

  const extendEvent: SessionEvent = {
    id: createId('evt'),
    sessionId: session.id,
    taskId: session.taskId,
    eventType: 'extended',
    occurredAt: nowIso,
    durationSeconds: extra,
  };

  const todayKey = getLocalDateKey(new Date(nowMs));
  const finalState = withDaySnapshot(
    {
      ...nextState,
      tasks: nextState.tasks.map((t) =>
        t.id === session.taskId ? { ...t, status: 'in_progress', updatedAt: nowIso } : t
      ),
      sessions: nextState.sessions.map((s) => (s.id === sessionId ? extendedSession : s)),
      events: [...nextState.events, extendEvent],
      activeSessionId: session.id,
    },
    todayKey,
    nowMs,
    { overrideGoalSeconds: nextState.settings.dailyGoalSeconds }
  );

  return {
    ok: true,
    state: finalState,
    data: extendedSession,
  };
}

export function completeTask(
  state: AppState,
  taskId: string,
  nowMs: number = Date.now()
): ActionResult<{
  task: Task;
  session?: FocusSession;
  originalAllocatedSeconds: number;
  extensionSeconds: number;
  activeSeconds: number;
}> {
  const reconciled = reconcileSessions(state, nowMs).state;
  const task = reconciled.tasks.find((t) => t.id === taskId);
  if (!task) {
    return { ok: false, state: reconciled, error: 'Task not found.' };
  }
  if (task.status === 'completed') {
    return { ok: false, state: reconciled, error: 'Task is already completed.' };
  }

  const nowIso = new Date(nowMs).toISOString();
  const openSession = reconciled.sessions.find(
    (s) =>
      s.taskId === taskId &&
      (s.status === 'running' || s.status === 'paused' || s.status === 'expired')
  );

  let nextSessions = reconciled.sessions;
  let nextEvents = reconciled.events;
  let nextActiveSessionId = reconciled.activeSessionId;
  let completedSession: FocusSession | undefined;

  if (openSession) {
    const activeSec = getActiveSeconds(openSession, nowMs);
    completedSession = {
      ...openSession,
      status: 'completed',
      accumulatedActiveSeconds: activeSec,
      lastResumedAt: undefined,
      endedAt: nowIso,
    };
    nextSessions = reconciled.sessions.map((s) =>
      s.id === openSession.id ? completedSession! : s
    );
    nextEvents = [
      ...reconciled.events,
      {
        id: createId('evt'),
        sessionId: openSession.id,
        taskId,
        eventType: 'completed',
        occurredAt: nowIso,
        durationSeconds: activeSec,
      },
    ];
    if (nextActiveSessionId === openSession.id) {
      nextActiveSessionId = null;
    }
  }

  const updatedTask: Task = {
    ...task,
    status: 'completed',
    completedAt: nowIso,
    updatedAt: nowIso,
  };

  const todayKey = getLocalDateKey(new Date(nowMs));
  const finalState = withDaySnapshot(
    {
      ...reconciled,
      tasks: reconciled.tasks.map((t) => (t.id === taskId ? updatedTask : t)),
      sessions: nextSessions,
      events: nextEvents,
      activeSessionId: nextActiveSessionId,
    },
    todayKey,
    nowMs,
    { overrideGoalSeconds: reconciled.settings.dailyGoalSeconds }
  );

  const scheduledActiveSeconds = isScheduledTask(updatedTask)
    ? getScheduledTaskProgress(updatedTask, nowMs, updatedTask.scheduledDate)?.elapsedSeconds ?? 0
    : 0;

  return {
    ok: true,
    state: finalState,
    data: {
      task: updatedTask,
      session: completedSession,
      originalAllocatedSeconds: completedSession?.originalAllocatedSeconds ?? task.allocatedSeconds,
      extensionSeconds: completedSession ? getExtensionSeconds(completedSession) : 0,
      activeSeconds: completedSession
        ? completedSession.accumulatedActiveSeconds
        : scheduledActiveSeconds,
    },
  };
}

export function cancelSession(
  state: AppState,
  sessionId: string,
  nowMs: number = Date.now()
): ActionResult<FocusSession> {
  const reconciled = reconcileSessions(state, nowMs).state;
  const session = reconciled.sessions.find((s) => s.id === sessionId);
  if (!session) {
    return { ok: false, state: reconciled, error: 'Session not found.' };
  }
  if (session.status === 'completed' || session.status === 'cancelled') {
    return { ok: true, state: reconciled, data: session };
  }
  const activeSec = getActiveSeconds(session, nowMs);
  const nowIso = new Date(nowMs).toISOString();

  const cancelledSession: FocusSession = {
    ...session,
    status: 'cancelled',
    accumulatedActiveSeconds: activeSec,
    lastResumedAt: undefined,
    endedAt: nowIso,
  };

  const cancelEvent: SessionEvent = {
    id: createId('evt'),
    sessionId: session.id,
    taskId: session.taskId,
    eventType: 'cancelled',
    occurredAt: nowIso,
    durationSeconds: activeSec,
  };

  return {
    ok: true,
    state: {
      ...reconciled,
      tasks: reconciled.tasks.map((t) =>
        t.id === session.taskId && t.status === 'in_progress'
          ? { ...t, status: 'todo', updatedAt: nowIso }
          : t
      ),
      sessions: reconciled.sessions.map((s) =>
        s.id === sessionId ? cancelledSession : s
      ),
      events: [...reconciled.events, cancelEvent],
      activeSessionId:
        reconciled.activeSessionId === sessionId ? null : reconciled.activeSessionId,
    },
    data: cancelledSession,
  };
}

export function rolloverTasks(
  state: AppState,
  nowMs: number = Date.now()
): { state: AppState; rolledOverCount: number; dailyCreatedCount: number } {
  const todayKey = getLocalDateKey(new Date(nowMs));
  const nowIso = new Date(nowMs).toISOString();

  // Step 0: Reconcile any scheduled tasks whose set hours have passed or started
  // BEFORE identifying overdue unfinished tasks or freezing prior-day snapshots.
  let nextState = reconcileScheduledTasks(state, nowMs).state;

  // Identify tasks scheduled strictly before todayKey that are not completed
  const overdueTaskIds = new Set(
    nextState.tasks
      .filter((t) => t.status !== 'completed' && t.scheduledDate < todayKey)
      .map((t) => t.id)
  );

  // Step 1: For any running session belonging to an overdue task (from a previous day),
  // reconcile up to end of its scheduled day first, then pause if still running.
  for (const session of nextState.sessions) {
    if (session.status !== 'running') continue;
    const task = nextState.tasks.find((t) => t.id === session.taskId);
    if (!task) continue;

    if (overdueTaskIds.has(task.id) || getLocalDateKey(session.startedAt) < todayKey) {
      const sessionDayKey = getLocalDateKey(session.startedAt);
      const endOfSessionDayMs = Math.min(nowMs, getEndOfLocalDayMs(sessionDayKey));
      nextState = reconcileSessions(nextState, endOfSessionDayMs).state;
      const updatedSession = nextState.sessions.find((s) => s.id === session.id);
      if (updatedSession && updatedSession.status === 'running') {
        nextState = pauseRunningSessionInternal(nextState, updatedSession.id, endOfSessionDayMs);
      }
    }
  }

  // Reconcile any remaining running sessions at current time
  nextState = reconcileSessions(nextState, nowMs).state;

  // Step 1b: Freeze daily history snapshots for all prior days (< todayKey)
  // BEFORE mutating overdue tasks onto todayKey, preserving each day's exact
  // goalSeconds, activeFocusSeconds, completed counts, and task records.
  const priorDateKeys = new Set<string>();
  for (const t of nextState.tasks) {
    if (t.scheduledDate < todayKey) priorDateKeys.add(t.scheduledDate);
    if (t.completedAt) {
      const ck = getLocalDateKey(t.completedAt);
      if (ck < todayKey) priorDateKeys.add(ck);
    }
    if (Array.isArray(t.plannedDates)) {
      for (const d of t.plannedDates) {
        if (d < todayKey) priorDateKeys.add(d);
      }
    }
  }
  for (const s of nextState.sessions) {
    const sk = getLocalDateKey(s.startedAt);
    if (sk < todayKey) priorDateKeys.add(sk);
  }
  if (nextState.lastOpenedDate < todayKey) {
    priorDateKeys.add(nextState.lastOpenedDate);
  }

  let historyMap = nextState.dailyHistory ? { ...nextState.dailyHistory } : {};
  let historyUpdated = false;
  for (const dateKey of priorDateKeys) {
    const stats = computeDailyStatistics(nextState, dateKey, nowMs);
    if (stats.plannedTasksCount === 0 && stats.activeFocusSeconds === 0) continue;
    // Update snapshot if missing OR if we are rolling over from that exact day
    if (!historyMap[dateKey] || dateKey >= nextState.lastOpenedDate) {
      historyMap[dateKey] = buildDailyHistoryRecord(nextState, dateKey, nowMs, {
        markUnfinishedAsCarriedOver: true,
      });
      historyUpdated = true;
    }
  }
  if (historyUpdated) {
    nextState = { ...nextState, dailyHistory: historyMap };
  }

  let rolledOverCount = 0;
  let updatedTasks =
    overdueTaskIds.size === 0
      ? nextState.tasks
      : nextState.tasks.map((task) => {
          if (!overdueTaskIds.has(task.id)) {
            return task;
          }
          rolledOverCount += 1;
          const existingPlanned = Array.isArray(task.plannedDates)
            ? task.plannedDates
            : [task.scheduledDate];
          const nextPlanned = existingPlanned.includes(todayKey)
            ? existingPlanned
            : [...existingPlanned, todayKey];

          return {
            ...task,
            carriedOverFrom: task.scheduledDate,
            scheduledDate: todayKey,
            plannedDates: nextPlanned,
            status: 'todo' as const,
            updatedAt: nowIso,
          };
        });

  // Step 2: Spawn fresh instances for daily repeating tasks whose latest instance
  // was completed on a previous day (skipping any group that already has a task today).
  const latestByGroup = new Map<string, Task>();
  for (const task of updatedTasks) {
    const groupId = task.recurrenceGroupId;
    if (!groupId) continue;
    const existing = latestByGroup.get(groupId);
    if (
      !existing ||
      task.scheduledDate > existing.scheduledDate ||
      (task.scheduledDate === existing.scheduledDate && task.updatedAt > existing.updatedAt)
    ) {
      latestByGroup.set(groupId, task);
    }
  }

  const newDailyTasks: Task[] = [];
  for (const [groupId, latest] of latestByGroup.entries()) {
    if (!latest.repeatDaily) continue;
    if (latest.scheduledDate >= todayKey) continue;
    const alreadyExistsToday = updatedTasks.some(
      (t) => t.recurrenceGroupId === groupId && t.scheduledDate === todayKey
    );
    if (alreadyExistsToday) continue;

    newDailyTasks.push({
      id: createId('task'),
      title: latest.title,
      description: latest.description,
      allocatedSeconds: latest.allocatedSeconds,
      status: 'todo',
      createdAt: nowIso,
      scheduledDate: todayKey,
      plannedDates: [todayKey],
      repeatDaily: true,
      recurrenceGroupId: groupId,
      mode: isScheduledTask(latest) ? 'scheduled' : undefined,
      scheduledStartTime: isScheduledTask(latest) ? latest.scheduledStartTime : undefined,
      scheduledEndTime: isScheduledTask(latest) ? latest.scheduledEndTime : undefined,
      updatedAt: nowIso,
    });
  }

  if (newDailyTasks.length > 0) {
    updatedTasks = [...newDailyTasks, ...updatedTasks];
  }

  if (
    rolledOverCount === 0 &&
    newDailyTasks.length === 0 &&
    !historyUpdated &&
    nextState.lastOpenedDate === todayKey &&
    nextState === state
  ) {
    return { state: nextState, rolledOverCount: 0, dailyCreatedCount: 0 };
  }

  let finalState: AppState = {
    ...nextState,
    tasks: updatedTasks,
    lastOpenedDate: todayKey,
  };
  if (newDailyTasks.length > 0) {
    finalState = reconcileScheduledTasks(finalState, nowMs).state;
  }
  if (rolledOverCount > 0 || newDailyTasks.length > 0) {
    finalState = withDaySnapshot(finalState, todayKey, nowMs, {
      overrideGoalSeconds: finalState.settings.dailyGoalSeconds,
    });
  }

  return {
    state: finalState,
    rolledOverCount,
    dailyCreatedCount: newDailyTasks.length,
  };
}

export function computeDailyStatistics(
  state: AppState,
  dateKey: string,
  nowMs: number = Date.now()
): DailyStatistics {
  const plannedTasks = state.tasks.filter((t) => {
    const planned = Array.isArray(t.plannedDates) ? t.plannedDates : [t.scheduledDate];
    return (
      t.scheduledDate === dateKey ||
      planned.includes(dateKey) ||
      (t.completedAt ? getLocalDateKey(t.completedAt) === dateKey : false)
    );
  });

  const completedTasks = state.tasks.filter((t) => {
    if (t.status !== 'completed') return false;
    if (t.completedAt) {
      return getLocalDateKey(t.completedAt) === dateKey;
    }
    return t.scheduledDate === dateKey;
  });

  const sessionFocusSeconds = state.sessions.reduce((sum, session) => {
    if (getLocalDateKey(session.startedAt) !== dateKey) {
      return sum;
    }
    return sum + getActiveSeconds(session, nowMs);
  }, 0);

  const scheduledFocusSeconds = state.tasks.reduce(
    (sum, task) => sum + getScheduledSecondsForDate(task, dateKey, nowMs),
    0
  );

  const activeFocusSeconds = sessionFocusSeconds + scheduledFocusSeconds;

  const plannedTasksCount = plannedTasks.length;
  const completedTasksCount = completedTasks.length;
  const completionRate =
    plannedTasksCount > 0
      ? Math.round((completedTasksCount / plannedTasksCount) * 100)
      : null;

  return {
    dateKey,
    plannedTasksCount,
    completedTasksCount,
    activeFocusSeconds,
    completionRate,
    completedTasks,
    plannedTasks,
  };
}

export function getTaskFocusSummary(
  state: AppState,
  taskId: string,
  nowMs: number = Date.now()
): {
  totalActiveSeconds: number;
  totalExtensionSeconds: number;
  sessionCount: number;
} {
  const task = state.tasks.find((t) => t.id === taskId);
  const taskSessions = state.sessions.filter((s) => s.taskId === taskId);
  const scheduledSeconds =
    task && isScheduledTask(task)
      ? getScheduledTaskProgress(task, nowMs, task.scheduledDate)?.elapsedSeconds ?? 0
      : 0;
  return {
    totalActiveSeconds:
      taskSessions.reduce((sum, s) => sum + getActiveSeconds(s, nowMs), 0) +
      scheduledSeconds,
    totalExtensionSeconds: taskSessions.reduce(
      (sum, s) => sum + getExtensionSeconds(s),
      0
    ),
    sessionCount: taskSessions.length,
  };
}

export function getAvailableDateKeys(state: AppState, todayKey: string): string[] {
  const set = new Set<string>([todayKey]);
  if (state.dailyHistory) {
    for (const dateKey of Object.keys(state.dailyHistory)) {
      set.add(dateKey);
    }
  }
  for (const t of state.tasks) {
    set.add(t.scheduledDate);
    if (t.completedAt) set.add(getLocalDateKey(t.completedAt));
    if (Array.isArray(t.plannedDates)) {
      for (const d of t.plannedDates) set.add(d);
    }
  }
  for (const s of state.sessions) {
    set.add(getLocalDateKey(s.startedAt));
  }
  return Array.from(set).sort((a, b) => (a < b ? 1 : -1));
}

export { formatHumanDate };
