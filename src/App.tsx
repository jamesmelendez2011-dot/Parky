import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CompletionSummaryData, CompletionView } from './components/CompletionView';
import { CreateTaskModal } from './components/CreateTaskModal';
import { FocusModeView } from './components/FocusModeView';
import { Header, AppTab } from './components/Header';
import { LaunchIntro } from './components/LaunchIntro';
import { MyDayView } from './components/MyDayView';
import { SettingsModal } from './components/SettingsModal';
import { StatisticsView } from './components/StatisticsView';
import { TaskDetailsModal } from './components/TaskDetailsModal';
import {
  backfillDailyHistory,
  completeTask,
  computeDailyStatistics,
  createTask,
  deleteTask,
  extendSession,
  getOpenSessionForTask,
  pauseSession,
  reconcileScheduledTasks,
  reconcileSessions,
  rolloverTasks,
  startOrResumeTask,
  updateAndroidChecklist,
  updateDailyGoal,
  updateNotificationSettings,
  updateStartCountdown,
  updateTask,
  updateTheme,
} from './core/engine';
import { isScheduledTask } from './core/schedule';
import {
  formatClock,
  getExpirationTimestampMs,
  getLocalDateKey,
  getRemainingSeconds,
  getTotalAllowedSeconds,
} from './core/time';
import { AppState, AppTheme, StartCountdownSeconds, Task, TaskMode } from './core/types';
import { useAnimatedPresence } from './hooks/useAnimatedPresence';
import { unlockCompletionAudio } from './services/alerts';
import {
  closeFloatingTimer,
  isFloatingTimerOpen,
  isFloatingTimerSupported,
  openFloatingTimer,
  updateFloatingTimer,
} from './services/floatingTimer';
import {
  clearExpiredNotification,
  clearLiveTimerNotification,
  getNotificationStatus,
  NotificationActionEvent,
  NotificationSupportStatus,
  refreshNotificationStatus,
  registerParkyServiceWorker,
  requestNotificationPermissionOnce,
  sendExpirationNotification,
  sendTestNotification,
  subscribeNotificationActions,
  updateLiveTimerNotification,
} from './services/notifications';
import { loadAppState, saveAppState, STORAGE_KEY } from './services/storage';

const FOCUS_VIEW_STORAGE_KEY = 'parky.openFocusSessionId';

function readPersistedFocusId(): string | null {
  try {
    return window.sessionStorage.getItem(FOCUS_VIEW_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writePersistedFocusId(sessionId: string | null): void {
  try {
    if (sessionId) {
      window.sessionStorage.setItem(FOCUS_VIEW_STORAGE_KEY, sessionId);
    } else {
      window.sessionStorage.removeItem(FOCUS_VIEW_STORAGE_KEY);
    }
  } catch {
    // Ignore sessionStorage restrictions
  }
}

function readNotificationLaunchIntent(): {
  isFromNotification: boolean;
  sessionId: string | null;
  taskId: string | null;
} {
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('from') !== 'notification') {
      return { isFromNotification: false, sessionId: null, taskId: null };
    }
    const sessionId = params.get('session') || null;
    const taskId = params.get('task') || null;
    // Strip query string cleanly so a normal reload later behaves like a regular launch
    window.history.replaceState({}, '', window.location.pathname + window.location.hash);
    return { isFromNotification: true, sessionId, taskId };
  } catch {
    return { isFromNotification: false, sessionId: null, taskId: null };
  }
}

export default function App() {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [activeTab, setActiveTab] = useState<AppTab>('my-day');
  const [selectedStatsDate, setSelectedStatsDate] = useState<string>(() =>
    getLocalDateKey()
  );

  // Initial load + rollover + expiration reconciliation
  const [bootResult] = useState(() => {
    const now = Date.now();
    const todayKey = getLocalDateKey(new Date(now));
    const loaded = loadAppState();
    const isNewDay = loaded.state.lastOpenedDate !== todayKey;
    const {
      state: rolledState,
      rolledOverCount,
      dailyCreatedCount,
    } = rolloverTasks(loaded.state, now);
    const { state: reconciledState, newlyExpiredSessions } = reconcileSessions(
      rolledState,
      now
    );
    const { state: schedReconciledState } = reconcileScheduledTasks(
      reconciledState,
      now
    );
    const backfilledState = backfillDailyHistory(schedReconciledState, now);
    saveAppState(backfilledState);

    // When opening first thing on a new morning, land directly on the My Day home page
    if (isNewDay) {
      writePersistedFocusId(null);
    }

    const notificationLaunch = readNotificationLaunchIntent();
    const persistedFocus = isNewDay ? null : readPersistedFocusId();
    const expiredId = isNewDay
      ? null
      : newlyExpiredSessions[0]?.id ??
        reconciledState.sessions.find((s) => s.status === 'expired')?.id ??
        null;
    const validPersistedFocus =
      persistedFocus &&
      reconciledState.sessions.some(
        (s) =>
          s.id === persistedFocus &&
          (s.status === 'running' || s.status === 'paused' || s.status === 'expired')
      )
        ? persistedFocus
        : null;

    const notifTargetSession = notificationLaunch.isFromNotification
      ? (notificationLaunch.sessionId
          ? reconciledState.sessions.find(
              (s) =>
                s.id === notificationLaunch.sessionId &&
                (s.status === 'running' || s.status === 'paused' || s.status === 'expired')
            )
          : undefined) ??
        (notificationLaunch.taskId
          ? reconciledState.sessions.find(
              (s) =>
                s.taskId === notificationLaunch.taskId &&
                (s.status === 'running' || s.status === 'paused' || s.status === 'expired')
            )
          : undefined) ??
        reconciledState.sessions.find(
          (s) => s.status === 'running' || s.status === 'expired' || s.status === 'paused'
        )
      : undefined;

    const shouldPlayIntro =
      !notificationLaunch.isFromNotification && !expiredId && !validPersistedFocus;

    return {
      initialState: backfilledState,
      loadError: loaded.error,
      isNewDay,
      rolledOverCount,
      dailyCreatedCount,
      newlyExpiredSessions: isNewDay ? [] : newlyExpiredSessions,
      initialFocusSessionId:
        notifTargetSession?.id ?? expiredId ?? validPersistedFocus ?? null,
      shouldPlayIntro,
    };
  });

  const [state, setState] = useState<AppState>(bootResult.initialState);
  const [showIntro, setShowIntro] = useState<boolean>(bootResult.shouldPlayIntro);
  const [introExiting, setIntroExiting] = useState<boolean>(false);
  const [openFocusSessionId, setOpenFocusSessionId] = useState<string | null>(
    bootResult.initialFocusSessionId
  );
  const [completionSummary, setCompletionSummary] =
    useState<CompletionSummaryData | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [pendingStartTaskId, setPendingStartTaskId] = useState<string | null>(null);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [inspectingTaskId, setInspectingTaskId] = useState<string | null>(null);
  const [notificationStatus, setNotificationStatus] =
    useState<NotificationSupportStatus>(() => getNotificationStatus());
  const [isFloatingOpen, setIsFloatingOpen] = useState(false);
  const floatingSupported = useMemo(() => isFloatingTimerSupported(), []);

  const stateRef = useRef<AppState>(state);
  stateRef.current = state;

  const activeTheme: AppTheme = state.settings.theme ?? 'white';

  // Keep <html data-theme="..."> and browser chrome theme-color in sync with selected theme
  useEffect(() => {
    document.documentElement.dataset.theme = activeTheme;
    const color =
      activeTheme === 'black'
        ? '#000000'
        : activeTheme === 'gray'
        ? '#3F3F46'
        : '#FFFFFF';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', color);
    }
  }, [activeTheme]);

  // Persist state helper
  const commitState = useCallback((nextState: AppState) => {
    stateRef.current = nextState;
    setState(nextState);
    saveAppState(nextState);
  }, []);

  // Register Parky Service Worker (or native Android channels) & refresh permission status on boot
  useEffect(() => {
    void registerParkyServiceWorker();
    void refreshNotificationStatus().then((status) => {
      setNotificationStatus(status);
      if (status === 'granted' && !stateRef.current.settings.androidChecklist.notificationsAllowed) {
        const next = updateAndroidChecklist(stateRef.current, { notificationsAllowed: true });
        commitState(next);
      }
    });
    return () => {
      closeFloatingTimer();
    };
  }, [commitState]);

  // Sync focus modal sessionStorage
  useEffect(() => {
    writePersistedFocusId(openFocusSessionId);
  }, [openFocusSessionId]);

  // Periodic tick & visibility/focus reconciliation
  const syncClockAndState = useCallback(() => {
    const now = Date.now();
    setNowMs(now);

    setState((prev) => {
      const todayKey = getLocalDateKey(new Date(now));
      let working = prev;
      let mutated = false;

      if (working.lastOpenedDate !== todayKey) {
        const rolled = rolloverTasks(working, now);
        working = rolled.state;
        mutated = true;
        setSelectedStatsDate((curr) =>
          curr === prev.lastOpenedDate ? todayKey : curr
        );
      }

      const reconciled = reconcileSessions(working, now);
      if (reconciled.newlyExpiredSessions.length > 0) {
        working = backfillDailyHistory(reconciled.state, now);
        mutated = true;
        const firstExpired = reconciled.newlyExpiredSessions[0];
        const task = working.tasks.find((t) => t.id === firstExpired.taskId);
        if (task) {
          sendExpirationNotification(task.title, {
            taskId: task.id,
            sessionId: firstExpired.id,
            soundAndVibration: working.settings.soundAndVibration,
          });
        }
        setOpenFocusSessionId(firstExpired.id);
      }

      const schedReconciled = reconcileScheduledTasks(working, now);
      if (schedReconciled.changed) {
        working = backfillDailyHistory(schedReconciled.state, now);
        mutated = true;
      }

      if (mutated) {
        stateRef.current = working;
        saveAppState(working);
        return working;
      }
      return prev;
    });
  }, []);

  useEffect(() => {
    const interval = window.setInterval(syncClockAndState, 500);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncClockAndState();
      }
    };
    window.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', syncClockAndState);

    return () => {
      window.clearInterval(interval);
      window.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', syncClockAndState);
    };
  }, [syncClockAndState]);

  // Cross-tab localStorage sync
  useEffect(() => {
    const handleStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        const loaded = loadAppState();
        const rolled = rolloverTasks(loaded.state, Date.now());
        const sched = reconcileScheduledTasks(rolled.state, Date.now());
        setState(backfillDailyHistory(sched.state, Date.now()));
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  const todayKey = getLocalDateKey(new Date(nowMs));
  const todayStats = useMemo(
    () => computeDailyStatistics(state, todayKey, nowMs),
    [state, todayKey, nowMs]
  );

  // Sync browser tab title AND live system notification bar AND floating mini timer
  useEffect(() => {
    const running = state.sessions.find((s) => s.status === 'running');
    const expired = !running ? state.sessions.find((s) => s.status === 'expired') : undefined;
    const paused =
      !running && !expired
        ? state.sessions.find(
            (s) => s.status === 'paused' && s.id === openFocusSessionId
          ) ?? state.sessions.find((s) => s.status === 'paused')
        : undefined;

    const tracked = running ?? paused;

    if (running) {
      const task = state.tasks.find((t) => t.id === running.taskId);
      const rem = getRemainingSeconds(running, nowMs);
      document.title = `${formatClock(rem)} · ${task?.title ?? 'Focus'} — Parky`;
    } else if (expired) {
      const task = state.tasks.find((t) => t.id === expired.taskId);
      document.title = `Time is up · ${task?.title ?? 'Focus'} — Parky`;
    } else {
      document.title = 'Parky — Intentional Time-Boxed Focus';
    }

    // Live notification bar sync (dual-mode: native Android APK ongoing shade or browser SW)
    if (
      tracked &&
      (tracked.status === 'running' || tracked.status === 'paused') &&
      state.settings.liveTimerNotification &&
      notificationStatus === 'granted'
    ) {
      const task = state.tasks.find((t) => t.id === tracked.taskId);
      if (task) {
        const rem = getRemainingSeconds(tracked, nowMs);
        const expiresAtMs =
          tracked.status === 'running'
            ? getExpirationTimestampMs(tracked) ?? undefined
            : undefined;
        updateLiveTimerNotification({
          taskId: task.id,
          sessionId: tracked.id,
          taskTitle: task.title,
          remainingText: formatClock(rem),
          metaText: tracked.status === 'paused' ? 'Tap Resume to continue' : 'Tap to return to Parky',
          status: tracked.status,
          expiresAtMs,
        });
      }
    } else if (!expired) {
      clearLiveTimerNotification();
    }

    // Floating always-on-top mini timer sync
    const pipTarget = running ?? expired ?? paused;
    if (isFloatingTimerOpen()) {
      if (pipTarget && (pipTarget.status === 'running' || pipTarget.status === 'paused' || pipTarget.status === 'expired')) {
        const task = state.tasks.find((t) => t.id === pipTarget.taskId);
        if (task) {
          const total = getTotalAllowedSeconds(pipTarget);
          const rem = getRemainingSeconds(pipTarget, nowMs);
          updateFloatingTimer({
            taskId: task.id,
            sessionId: pipTarget.id,
            taskTitle: task.title,
            timeText: formatClock(rem),
            status: pipTarget.status,
            progressPercent: total > 0 ? Math.min(100, Math.max(0, (rem / total) * 100)) : 0,
          });
        }
      } else {
        closeFloatingTimer();
        setIsFloatingOpen(false);
      }
    }
  }, [
    state.sessions,
    state.tasks,
    state.settings.liveTimerNotification,
    openFocusSessionId,
    notificationStatus,
    nowMs,
  ]);

  const handleRequestNotifications = async () => {
    unlockCompletionAudio();
    const status = await requestNotificationPermissionOnce();
    setNotificationStatus(status);
    let next: AppState = { ...stateRef.current, notificationAsked: true };
    if (status === 'granted') {
      next = updateAndroidChecklist(next, { notificationsAllowed: true });
    }
    commitState(next);
  };

  const handleChangeNotificationSettings = (
    patch: Partial<Pick<AppState['settings'], 'liveTimerNotification' | 'soundAndVibration'>>
  ) => {
    const next = updateNotificationSettings(stateRef.current, patch);
    commitState(next);
    if (patch.liveTimerNotification === false) {
      clearLiveTimerNotification();
    }
  };

  const handleTestAlert = async () => {
    unlockCompletionAudio();
    let status = notificationStatus;
    if (status === 'default') {
      status = await requestNotificationPermissionOnce();
      setNotificationStatus(status);
      let next: AppState = { ...stateRef.current, notificationAsked: true };
      if (status === 'granted') {
        next = updateAndroidChecklist(next, { notificationsAllowed: true });
      }
      commitState(next);
    }
    sendTestNotification(stateRef.current.settings.soundAndVibration);
  };

  // Opens the centered Play ready screen before starting/resuming the clock
  const handlePrepareStartOrResume = (taskId: string) => {
    const task = state.tasks.find((t) => t.id === taskId);
    if (!task || isScheduledTask(task)) return;
    const existingOpen = getOpenSessionForTask(state, taskId, todayKey);
    if (existingOpen && (existingOpen.status === 'running' || existingOpen.status === 'expired')) {
      setPendingStartTaskId(null);
      setOpenFocusSessionId(existingOpen.id);
      return;
    }
    setCompletionSummary(null);
    setOpenFocusSessionId(null);
    setPendingStartTaskId(taskId);
  };

  // Executes actual timer start/resume once the 3s or 5s countdown finishes
  const handleStartOrResume = useCallback((taskId: string) => {
    unlockCompletionAudio();
    clearExpiredNotification();
    const now = Date.now();
    const res = startOrResumeTask(stateRef.current, taskId, now);
    if (!res.ok || !res.data) return;
    commitState(res.state);
    setCompletionSummary(null);
    setPendingStartTaskId(null);
    setOpenFocusSessionId(res.data.session.id);
  }, [commitState]);

  const handleChangeStartCountdown = (seconds: StartCountdownSeconds) => {
    commitState(updateStartCountdown(stateRef.current, seconds));
  };

  const handleChangeTheme = (theme: AppTheme) => {
    commitState(updateTheme(stateRef.current, theme));
  };

  const handleChangeDailyGoal = (goalSeconds: number) => {
    commitState(updateDailyGoal(stateRef.current, goalSeconds, Date.now()));
  };

  const handlePauseSession = useCallback((sessionId: string) => {
    const now = Date.now();
    const res = pauseSession(stateRef.current, sessionId, now);
    if (!res.ok) return;
    commitState(res.state);
  }, [commitState]);

  const handleExtendSession = useCallback((sessionId: string, additionalSeconds: number) => {
    clearExpiredNotification();
    const now = Date.now();
    const res = extendSession(stateRef.current, sessionId, additionalSeconds, now);
    if (!res.ok) return;
    commitState(res.state);
  }, [commitState]);

  const handleCompleteTask = useCallback((taskId: string) => {
    clearLiveTimerNotification();
    clearExpiredNotification();
    const now = Date.now();
    const res = completeTask(stateRef.current, taskId, now);
    if (!res.ok || !res.data) return;
    commitState(res.state);
    setOpenFocusSessionId(null);
    closeFloatingTimer();
    setIsFloatingOpen(false);
    setCompletionSummary({
      taskTitle: res.data.task.title,
      originalAllocatedSeconds: res.data.originalAllocatedSeconds,
      extensionSeconds: res.data.extensionSeconds,
      activeSeconds: res.data.activeSeconds,
    });
  }, [commitState]);

  // Listen for notification bar action clicks (Pause / Resume / +5m / Finish / Tap to return)
  useEffect(() => {
    const handleAction = (evt: NotificationActionEvent) => {
      // Entering via any notification or notification button skips the launch intro immediately
      setShowIntro(false);
      setIntroExiting(false);

      const current = stateRef.current;
      const targetSession =
        (evt.sessionId
          ? current.sessions.find((s) => s.id === evt.sessionId)
          : undefined) ??
        current.sessions.find(
          (s) => s.status === 'running' || s.status === 'expired' || s.status === 'paused'
        );
      const targetTaskId = evt.taskId || targetSession?.taskId || '';

      if (evt.action === 'pause' && targetSession) {
        handlePauseSession(targetSession.id);
        return;
      }
      if (evt.action === 'resume' && targetTaskId) {
        handleStartOrResume(targetTaskId);
        return;
      }
      if (evt.action === 'extend5' && targetSession) {
        handleExtendSession(targetSession.id, 5 * 60);
        setOpenFocusSessionId(targetSession.id);
        return;
      }
      if (evt.action === 'finish' && targetTaskId) {
        handleCompleteTask(targetTaskId);
        return;
      }
      if (targetSession) {
        setPendingStartTaskId(null);
        setCompletionSummary(null);
        setOpenFocusSessionId(targetSession.id);
      }
    };

    return subscribeNotificationActions(handleAction);
  }, [handlePauseSession, handleStartOrResume, handleExtendSession, handleCompleteTask]);

  const handleToggleFloatingTimer = useCallback(async () => {
    if (isFloatingTimerOpen()) {
      closeFloatingTimer();
      setIsFloatingOpen(false);
      return;
    }
    const current = stateRef.current;
    const target =
      (openFocusSessionId
        ? current.sessions.find(
            (s) =>
              s.id === openFocusSessionId &&
              (s.status === 'running' || s.status === 'paused' || s.status === 'expired')
          )
        : undefined) ??
      current.sessions.find(
        (s) => s.status === 'running' || s.status === 'expired' || s.status === 'paused'
      );
    if (!target) return;
    const task = current.tasks.find((t) => t.id === target.taskId);
    if (!task) return;

    const now = Date.now();
    const total = getTotalAllowedSeconds(target);
    const rem = getRemainingSeconds(target, now);
    const opened = await openFloatingTimer(
      {
        taskId: task.id,
        sessionId: target.id,
        taskTitle: task.title,
        timeText: formatClock(rem),
        status: target.status as 'running' | 'paused' | 'expired',
        progressPercent: total > 0 ? Math.min(100, Math.max(0, (rem / total) * 100)) : 0,
      },
      {
        onPause: handlePauseSession,
        onResume: handleStartOrResume,
        onExtend5: (sid) => handleExtendSession(sid, 5 * 60),
        onFinish: handleCompleteTask,
        onFocusApp: () => {
          setPendingStartTaskId(null);
          setCompletionSummary(null);
          setOpenFocusSessionId(target.id);
        },
        onClosed: () => setIsFloatingOpen(false),
      }
    );
    setIsFloatingOpen(opened);
  }, [openFocusSessionId, handlePauseSession, handleStartOrResume, handleExtendSession, handleCompleteTask]);

  const handleSaveTask = (data: {
    title: string;
    description?: string;
    allocatedSeconds: number;
    repeatDaily?: boolean;
    mode?: TaskMode;
    scheduledStartTime?: string;
    scheduledEndTime?: string;
  }): string | null => {
    const now = Date.now();
    if (editingTask) {
      const res = updateTask(state, editingTask.id, data, now);
      if (!res.ok) return res.error ?? 'Invalid task details.';
      commitState(res.state);
      setEditingTask(null);
      setIsCreateModalOpen(false);
      return null;
    }

    const res = createTask(state, data, now);
    if (!res.ok) return res.error ?? 'Invalid task details.';
    commitState(res.state);
    setIsCreateModalOpen(false);
    return null;
  };

  const handleDeleteTask = (taskId: string) => {
    const now = Date.now();
    const res = deleteTask(state, taskId, now);
    if (!res.ok) return;
    commitState(res.state);
    setInspectingTaskId(null);
    if (
      openFocusSessionId &&
      !res.state.sessions.some(
        (s) =>
          s.id === openFocusSessionId &&
          (s.status === 'running' || s.status === 'paused' || s.status === 'expired')
      )
    ) {
      setOpenFocusSessionId(null);
    }
  };

  const pendingStartTask = pendingStartTaskId
    ? state.tasks.find((t) => t.id === pendingStartTaskId && t.status !== 'completed') ?? null
    : null;

  const pendingStartSession = pendingStartTask
    ? getOpenSessionForTask(state, pendingStartTask.id, todayKey) ?? null
    : null;

  const otherRunningTaskTitle = pendingStartTask
    ? (() => {
        const otherRunning = state.sessions.find(
          (s) => s.status === 'running' && s.taskId !== pendingStartTask.id
        );
        return otherRunning
          ? state.tasks.find((t) => t.id === otherRunning.taskId)?.title
          : undefined;
      })()
    : undefined;

  const activeFocusSession = openFocusSessionId
    ? state.sessions.find(
        (s) =>
          s.id === openFocusSessionId &&
          (s.status === 'running' || s.status === 'paused' || s.status === 'expired')
      ) ?? null
    : null;

  const activeFocusTask = activeFocusSession
    ? state.tasks.find((t) => t.id === activeFocusSession.taskId) ?? null
    : null;

  const inspectingTask = inspectingTaskId
    ? state.tasks.find((t) => t.id === inspectingTaskId) ?? null
    : null;

  const editingHasOpenSession = editingTask
    ? Boolean(getOpenSessionForTask(state, editingTask.id, todayKey))
    : false;

  const liveFocusPayload =
    (pendingStartTask || (activeFocusSession && activeFocusTask)) && !completionSummary
      ? {
          task: pendingStartTask ?? activeFocusTask!,
          session: pendingStartTask ? pendingStartSession : activeFocusSession,
          isReadyToStart: Boolean(pendingStartTask),
          otherRunningTaskTitle,
        }
      : null;

  const focusPresence = useAnimatedPresence(liveFocusPayload, 330);
  const completionPresence = useAnimatedPresence(completionSummary, 330);

  return (
    <>
      {showIntro && (
        <LaunchIntro
          onExitStart={() => setIntroExiting(true)}
          onComplete={() => {
            setShowIntro(false);
            setIntroExiting(false);
          }}
        />
      )}
      <div
        className={`min-h-screen bg-[var(--bg-app)] text-[var(--text-primary)] ${
          introExiting ? 'intro-app-reveal' : ''
        }`}
      >
        <Header
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          if (tab === 'statistics') {
            setSelectedStatsDate(todayKey);
          }
        }}
        onOpenCreate={() => {
          setEditingTask(null);
          setIsCreateModalOpen(true);
        }}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      {activeTab === 'my-day' ? (
        <MyDayView
          key="tab-my-day"
          state={state}
          todayKey={todayKey}
          nowMs={nowMs}
          todayStats={todayStats}
          onOpenCreate={() => {
            setEditingTask(null);
            setIsCreateModalOpen(true);
          }}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onStartOrResume={handlePrepareStartOrResume}
          onOpenTaskDetails={(taskId) => setInspectingTaskId(taskId)}
          onOpenFocusMode={(sessionId) => {
            setPendingStartTaskId(null);
            setOpenFocusSessionId(sessionId);
          }}
        />
      ) : (
        <StatisticsView
          key="tab-statistics"
          state={state}
          selectedDateKey={selectedStatsDate}
          todayKey={todayKey}
          nowMs={nowMs}
          onSelectDate={setSelectedStatsDate}
          onOpenCreate={() => {
            setEditingTask(null);
            setIsCreateModalOpen(true);
          }}
        />
      )}

      {/* Full-screen Focus Mode (animated enter + nudge-up-then-slide-down exit) */}
      {focusPresence.shouldRender && focusPresence.displayValue && (
        <FocusModeView
          task={focusPresence.displayValue.task}
          session={focusPresence.displayValue.session}
          isReadyToStart={focusPresence.displayValue.isReadyToStart}
          isExiting={focusPresence.isExiting}
          startCountdownSeconds={state.settings.startCountdownSeconds}
          otherRunningTaskTitle={focusPresence.displayValue.otherRunningTaskTitle}
          nowMs={nowMs}
          notificationStatus={notificationStatus}
          isFloatingSupported={floatingSupported}
          isFloatingOpen={isFloatingOpen}
          onToggleFloatingTimer={() => {
            void handleToggleFloatingTimer();
          }}
          onRequestNotifications={handleRequestNotifications}
          onBackToMyDay={() => {
            setPendingStartTaskId(null);
            setOpenFocusSessionId(null);
          }}
          onConfirmStart={handleStartOrResume}
          onPause={handlePauseSession}
          onResume={handleStartOrResume}
          onExtend={handleExtendSession}
          onFinish={handleCompleteTask}
        />
      )}

      {/* Completion Summary (animated enter + nudge-up-then-slide-down exit) */}
      {completionPresence.shouldRender && completionPresence.displayValue && (
        <CompletionView
          summary={completionPresence.displayValue}
          isExiting={completionPresence.isExiting}
          onReturnToMyDay={() => {
            setCompletionSummary(null);
            setActiveTab('my-day');
          }}
        />
      )}

      {/* Create / Edit Task Modal */}
      <CreateTaskModal
        isOpen={isCreateModalOpen}
        editingTask={editingTask}
        hasOpenSessionOnEdit={editingHasOpenSession}
        onClose={() => {
          setIsCreateModalOpen(false);
          setEditingTask(null);
        }}
        onSubmit={handleSaveTask}
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsOpen}
        theme={activeTheme}
        startCountdownSeconds={state.settings.startCountdownSeconds}
        dailyGoalSeconds={state.settings.dailyGoalSeconds}
        liveTimerNotification={state.settings.liveTimerNotification}
        soundAndVibration={state.settings.soundAndVibration}
        notificationStatus={notificationStatus}
        onChangeTheme={handleChangeTheme}
        onChangeStartCountdown={handleChangeStartCountdown}
        onChangeDailyGoal={handleChangeDailyGoal}
        onChangeNotificationSettings={handleChangeNotificationSettings}
        onRequestNotifications={() => {
          void handleRequestNotifications();
        }}
        onTestAlert={() => {
          void handleTestAlert();
        }}
        onClose={() => setIsSettingsOpen(false)}
      />

      {/* Task Details Modal */}
      <TaskDetailsModal
        task={inspectingTask}
        sessions={state.sessions}
        nowMs={nowMs}
        todayKey={todayKey}
        onClose={() => setInspectingTaskId(null)}
        onStartOrResume={handlePrepareStartOrResume}
        onEdit={(task) => {
          setInspectingTaskId(null);
          setEditingTask(task);
          setIsCreateModalOpen(true);
        }}
        onComplete={handleCompleteTask}
        onDelete={handleDeleteTask}
      />
      </div>
    </>
  );
}
