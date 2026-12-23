import { ArrowUpRight, Check, Clock, Pause, Play, Plus, Repeat } from 'lucide-react';
import { ThemeBrandLogo } from './ThemeBrandLogo';
import { DailyGoalBar } from './DailyGoalBar';
import { getOpenSessionForTask } from '../core/engine';
import {
  formatScheduleRange,
  getScheduledTaskProgress,
  isScheduledTask,
} from '../core/schedule';
import {
  formatClock,
  formatDuration,
  formatHumanDate,
  getActiveSeconds,
  getExtensionSeconds,
  getLocalDateKey,
  getRemainingSeconds,
} from '../core/time';
import { AppState, DailyStatistics, FocusSession, Task } from '../core/types';

interface MyDayViewProps {
  state: AppState;
  todayKey: string;
  nowMs: number;
  todayStats: DailyStatistics;
  onOpenCreate: () => void;
  onOpenSettings: () => void;
  onStartOrResume: (taskId: string) => void;
  onOpenTaskDetails: (taskId: string) => void;
  onOpenFocusMode: (sessionId: string) => void;
}

export function MyDayView({
  state,
  todayKey,
  nowMs,
  todayStats,
  onOpenCreate,
  onOpenSettings,
  onStartOrResume,
  onOpenTaskDetails,
  onOpenFocusMode,
}: MyDayViewProps) {
  const inProgressTasks = state.tasks.filter(
    (t) => t.scheduledDate === todayKey && t.status === 'in_progress'
  );
  const todoTasks = state.tasks.filter(
    (t) => t.scheduledDate === todayKey && t.status === 'todo'
  );
  const completedTodayTasks = state.tasks.filter((t) => {
    if (t.status !== 'completed') return false;
    const completedKey = t.completedAt
      ? getLocalDateKey(t.completedAt)
      : t.scheduledDate;
    return completedKey === todayKey;
  });

  const hasAnyTodayTasks =
    inProgressTasks.length > 0 ||
    todoTasks.length > 0 ||
    completedTodayTasks.length > 0;

  // Locate a currently running or newly expired session for quick return
  const liveSession: FocusSession | undefined =
    state.sessions.find((s) => s.status === 'running') ??
    state.sessions.find((s) => s.status === 'expired');

  const liveTask: Task | undefined = liveSession
    ? state.tasks.find((t) => t.id === liveSession.taskId)
    : undefined;

  const liveRemaining = liveSession ? getRemainingSeconds(liveSession, nowMs) : 0;

  return (
    <main className="anim-view-enter mx-auto max-w-5xl px-4 pb-24 pt-6 sm:px-6 md:pb-12 md:pt-8">
      <div className="mb-6 flex flex-col gap-1 border-b border-[var(--border)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[var(--text-muted)]">
            {formatHumanDate(todayKey, todayKey)}
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-[-0.025em] text-[var(--text-primary)] sm:text-3xl">
            My Day
          </h1>
        </div>
        <p className="text-sm text-[var(--text-muted)] tabular-nums">
          <span className={todayStats.completedTasksCount > 0 ? 'font-medium text-[var(--emerald-text)]' : ''}>
            {todayStats.completedTasksCount} of {todayStats.plannedTasksCount} completed
          </span>
          <span aria-hidden="true"> · </span>
          {formatDuration(todayStats.activeFocusSeconds)} focused
        </p>
      </div>

      <DailyGoalBar
        activeSeconds={todayStats.activeFocusSeconds}
        goalSeconds={state.settings.dailyGoalSeconds}
        onEditGoal={onOpenSettings}
      />

      {liveSession && liveTask && (
        <section
          aria-label="Active focus session"
          className="anim-pop-in mb-6 flex flex-col justify-between gap-4 rounded-xl border border-[var(--border)] bg-[var(--live-banner-bg)] p-4 text-[var(--live-banner-fg)] sm:flex-row sm:items-center sm:px-5"
        >
          <div className="min-w-0">
            <p className="text-xs font-medium text-[var(--live-banner-muted)]">
              {liveSession.status === 'expired'
                ? 'Allocated time ended'
                : 'Focus timer running'}
            </p>
            <p className="mt-0.5 truncate text-base font-medium text-[var(--live-banner-fg)]">
              {liveTask.title}
            </p>
          </div>
          <div className="flex items-center justify-between gap-4 sm:justify-end">
            <span className="font-mono text-2xl font-semibold tabular-nums text-[var(--live-banner-fg)]">
              {liveSession.status === 'expired' ? '00:00' : formatClock(liveRemaining)}
            </span>
            <button
              type="button"
              onClick={() => onOpenFocusMode(liveSession.id)}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[var(--live-banner-btn-bg)] px-4 py-2 text-sm font-medium text-[var(--live-banner-btn-fg)] transition-opacity hover:opacity-90 whitespace-nowrap shrink-0"
            >
              <span>{liveSession.status === 'expired' ? 'Resolve' : 'Open focus'}</span>
              <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </section>
      )}

      {!hasAnyTodayTasks ? (
        <section
          aria-label="Empty workspace"
          className="anim-pop-in rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] px-6 py-12 text-center sm:px-10 sm:py-16"
        >
          <ThemeBrandLogo variant="stacked" className="mx-auto mb-6 w-36 sm:w-44" />
          <h2 className="mx-auto max-w-md text-lg font-bold tracking-[-0.02em] text-[var(--text-primary)]">
            Give your next task a clear time boundary
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed text-[var(--text-muted)]">
            Work expands to fill the time available. Add one task, choose how many minutes to allocate, and start focusing.
          </p>
          <div className="mt-6 flex items-center justify-center">
            <button
              type="button"
              onClick={onOpenCreate}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Create first task</span>
            </button>
          </div>
        </section>
      ) : (
        <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_280px] lg:items-start">
          <div className="space-y-8">
            {/* In Progress Section */}
            <section aria-labelledby="section-in-progress" className="anim-pop-in" style={{ animationDelay: '40ms' }}>
              <div className="mb-3 flex items-baseline justify-between">
                <h2
                  id="section-in-progress"
                  className="text-sm font-semibold text-[var(--text-primary)]"
                >
                  In progress
                </h2>
                <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                  {inProgressTasks.length}
                </span>
              </div>

              {inProgressTasks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--bg-surface)] px-4 py-5 text-sm text-[var(--text-muted)]">
                  No tasks currently in progress. Start one from To do.
                </div>
              ) : (
                <ul className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--bg-surface)]">
                  {inProgressTasks.map((task) => {
                    if (isScheduledTask(task)) {
                      const sched = getScheduledTaskProgress(task, nowMs, todayKey);
                      const elapsed = sched?.elapsedSeconds ?? 0;
                      const remaining = sched?.remainingSeconds ?? 0;
                      const pct = sched?.progressPercent ?? 0;
                      return (
                        <li
                          key={task.id}
                          className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
                        >
                          <button
                            type="button"
                            onClick={() => onOpenTaskDetails(task.id)}
                            aria-label={`Inspect scheduled task ${task.title}`}
                            className="min-w-0 flex-1 py-1 text-left"
                          >
                            <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                              {task.title}
                            </p>
                            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-muted)] tabular-nums">
                              <span className="font-mono text-[var(--text-primary)] whitespace-nowrap">
                                {formatScheduleRange(
                                  task.scheduledStartTime!,
                                  task.scheduledEndTime!
                                )}
                              </span>
                              {task.repeatDaily && (
                                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                                  <Repeat className="h-3 w-3" aria-hidden="true" />
                                  <span>Daily</span>
                                </span>
                              )}
                            </p>
                            <div
                              aria-hidden="true"
                              className="mt-2 h-1 w-full overflow-hidden rounded-full bg-[var(--progress-track)]"
                            >
                              <div
                                className="h-full rounded-full bg-[var(--progress-fill)] transition-[width] duration-500 ease-out"
                                style={{ width: `${Math.min(100, Math.max(0, pct))}%` }}
                              />
                            </div>
                            <div className="mt-1.5 flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] tabular-nums">
                              <span className="whitespace-nowrap">
                                {formatDuration(elapsed)} elapsed
                              </span>
                              <span className="whitespace-nowrap">
                                {formatDuration(remaining)} left
                              </span>
                            </div>
                          </button>

                          <button
                            type="button"
                            onClick={() => onOpenTaskDetails(task.id)}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface-inset)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-hover)] whitespace-nowrap shrink-0"
                            aria-label={`Scheduled task ${task.title}, counting automatically`}
                          >
                            <Clock className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                            <span>Auto</span>
                          </button>
                        </li>
                      );
                    }

                    const session = getOpenSessionForTask(state, task.id, todayKey);
                    const isRunning = session?.status === 'running';
                    const isExpired = session?.status === 'expired';
                    const remaining = session
                      ? getRemainingSeconds(session, nowMs)
                      : task.allocatedSeconds;
                    const extSeconds = session ? getExtensionSeconds(session) : 0;

                    return (
                      <li
                        key={task.id}
                        className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
                      >
                        <button
                          type="button"
                          onClick={() => onOpenTaskDetails(task.id)}
                          aria-label={`Inspect task ${task.title}`}
                          className="min-w-0 flex-1 py-1 text-left"
                        >
                          <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                            {task.title}
                          </p>
                          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-[var(--text-muted)] tabular-nums">
                            <span>
                              {isRunning
                                ? 'Running'
                                : isExpired
                                ? 'Time ended'
                                : 'Paused'}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono text-[var(--text-primary)]">
                              {isExpired ? '00:00 left' : `${formatClock(remaining)} left`}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{formatDuration(task.allocatedSeconds)} limit</span>
                            {extSeconds > 0 && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>+{formatDuration(extSeconds)} ext</span>
                              </>
                            )}
                            {task.repeatDaily && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1">
                                  <Repeat className="h-3 w-3" aria-hidden="true" />
                                  <span>Daily</span>
                                </span>
                              </>
                            )}
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            if (isRunning || isExpired) {
                              if (session) onOpenFocusMode(session.id);
                            } else {
                              onStartOrResume(task.id);
                            }
                          }}
                          aria-label={
                            isRunning
                              ? `Open focus mode for ${task.title}`
                              : isExpired
                              ? `Resolve expired timer for ${task.title}`
                              : `Resume ${task.title}`
                          }
                          className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                            isRunning || isExpired
                              ? 'bg-[var(--accent)] text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]'
                              : 'border border-[var(--border)] bg-[var(--bg-surface-muted)] text-[var(--text-primary)] hover:border-[var(--accent)] hover:bg-[var(--bg-surface-hover)]'
                          }`}
                        >
                          {isRunning ? (
                            <>
                              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Focus</span>
                            </>
                          ) : (
                            <>
                              <Play className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>{isExpired ? 'Resolve' : 'Resume'}</span>
                            </>
                          )}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* To Do Section */}
            <section aria-labelledby="section-todo" className="anim-pop-in" style={{ animationDelay: '90ms' }}>
              <div className="mb-3 flex items-baseline justify-between">
                <h2
                  id="section-todo"
                  className="text-sm font-semibold text-[var(--text-primary)]"
                >
                  To do
                </h2>
                <span className="text-xs font-mono tabular-nums text-[var(--text-muted)]">
                  {todoTasks.length}
                </span>
              </div>

              {todoTasks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--bg-surface)] px-4 py-5 text-sm text-[var(--text-muted)]">
                  Nothing waiting in To do.
                </div>
              ) : (
                <ul className="divide-y divide-[var(--border)] rounded-xl border border-[var(--border)] bg-[var(--bg-surface)]">
                  {todoTasks.map((task) => {
                    if (isScheduledTask(task)) {
                      const sched = getScheduledTaskProgress(task, nowMs, todayKey);
                      const secondsUntilStart = sched
                        ? Math.max(0, Math.ceil((sched.startMs - nowMs) / 1000))
                        : 0;
                      return (
                        <li
                          key={task.id}
                          className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
                        >
                          <button
                            type="button"
                            onClick={() => onOpenTaskDetails(task.id)}
                            aria-label={`Inspect scheduled task ${task.title}`}
                            className="min-w-0 flex-1 py-1 text-left"
                          >
                            <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                              {task.title}
                            </p>
                            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--text-muted)] tabular-nums">
                              <span className="font-mono text-[var(--text-primary)] whitespace-nowrap">
                                {formatScheduleRange(
                                  task.scheduledStartTime!,
                                  task.scheduledEndTime!
                                )}
                              </span>
                              <span className="whitespace-nowrap">
                                {formatDuration(task.allocatedSeconds)}
                              </span>
                              {task.repeatDaily && (
                                <span className="inline-flex items-center gap-1 whitespace-nowrap">
                                  <Repeat className="h-3 w-3" aria-hidden="true" />
                                  <span>Daily</span>
                                </span>
                              )}
                            </p>
                            {secondsUntilStart > 0 && (
                              <p className="mt-0.5 text-[11px] text-[var(--text-muted)] tabular-nums">
                                {secondsUntilStart > 60
                                  ? `Starts in ${formatDuration(secondsUntilStart)}`
                                  : 'Starting soon'}
                              </p>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => onOpenTaskDetails(task.id)}
                            aria-label={`Scheduled task ${task.title}`}
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface-inset)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-surface-hover)] whitespace-nowrap shrink-0"
                          >
                            <Clock className="h-3.5 w-3.5 text-[var(--text-muted)]" aria-hidden="true" />
                            <span>Scheduled</span>
                          </button>
                        </li>
                      );
                    }

                    return (
                      <li
                        key={task.id}
                        className="flex items-center justify-between gap-3 px-4 py-3.5 sm:px-5"
                      >
                        <button
                          type="button"
                          onClick={() => onOpenTaskDetails(task.id)}
                          aria-label={`Inspect task ${task.title}`}
                          className="min-w-0 flex-1 py-1 text-left"
                        >
                          <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                            {task.title}
                          </p>
                          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-xs text-[var(--text-muted)] tabular-nums">
                            <span>{formatDuration(task.allocatedSeconds)}</span>
                            {task.repeatDaily && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1">
                                  <Repeat className="h-3 w-3" aria-hidden="true" />
                                  <span>Daily</span>
                                </span>
                              </>
                            )}
                            {task.carriedOverFrom && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>Carried over</span>
                              </>
                            )}
                          </p>
                        </button>

                        <button
                          type="button"
                          onClick={() => onStartOrResume(task.id)}
                          aria-label={`Start ${task.title}`}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-medium text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] active:scale-[0.98] whitespace-nowrap shrink-0"
                        >
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Start</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>

            {/* Completed Section */}
            <section aria-labelledby="section-completed" className="anim-pop-in" style={{ animationDelay: '140ms' }}>
              <div className="mb-3 flex items-baseline justify-between">
                <h2
                  id="section-completed"
                  className={`text-sm font-semibold ${
                    completedTodayTasks.length > 0 ? 'text-[var(--emerald-text)]' : 'text-[var(--text-primary)]'
                  }`}
                >
                  Completed
                </h2>
                <span
                  className={`text-xs font-mono font-semibold tabular-nums ${
                    completedTodayTasks.length > 0 ? 'text-[var(--emerald-text)]' : 'text-[var(--text-muted)]'
                  }`}
                >
                  {completedTodayTasks.length}
                </span>
              </div>

              {completedTodayTasks.length === 0 ? (
                <div className="rounded-xl border border-dashed border-[var(--border)] bg-[var(--bg-surface)] px-4 py-5 text-sm text-[var(--text-muted)]">
                  Completed tasks for today will appear here.
                </div>
              ) : (
                <ul className="divide-y divide-[var(--emerald-border)] rounded-xl border border-[var(--emerald-border)] bg-[var(--emerald-bg)] overflow-hidden">
                  {completedTodayTasks.map((task) => {
                    const scheduled = isScheduledTask(task);
                    const schedProgress = scheduled
                      ? getScheduledTaskProgress(task, nowMs, task.scheduledDate)
                      : null;
                    const taskSessions = state.sessions.filter(
                      (s) => s.taskId === task.id && getLocalDateKey(s.startedAt) === todayKey
                    );
                    const lastSession = taskSessions[taskSessions.length - 1];
                    const activeSec = scheduled
                      ? schedProgress?.elapsedSeconds ?? task.allocatedSeconds
                      : taskSessions.reduce((sum, s) => sum + getActiveSeconds(s, nowMs), 0);
                    const origAlloc =
                      lastSession?.originalAllocatedSeconds ?? task.allocatedSeconds;

                    return (
                      <li key={task.id}>
                        <button
                          type="button"
                          onClick={() => onOpenTaskDetails(task.id)}
                          aria-label={`Inspect completed task ${task.title}`}
                          className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors hover:bg-[var(--emerald-hover)] sm:px-5"
                        >
                          <div className="flex min-w-0 items-center gap-3">
                            <span
                              aria-hidden="true"
                              className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-emerald-600 bg-emerald-600 text-white shadow-[0_1px_2px_rgba(5,150,105,0.3)]"
                            >
                              <Check className="h-3 w-3" strokeWidth={3} />
                            </span>
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-[var(--emerald-title)] line-through decoration-emerald-500/60">
                                {task.title}
                              </p>
                              <p className="mt-0.5 text-xs text-[var(--emerald-text-muted)] tabular-nums">
                                {scheduled
                                  ? `${formatDuration(activeSec)} scheduled · ${formatScheduleRange(
                                      task.scheduledStartTime!,
                                      task.scheduledEndTime!
                                    )}`
                                  : activeSec > 0
                                  ? `${formatDuration(activeSec)} focused · ${formatDuration(origAlloc)} limit`
                                  : `Completed · ${formatDuration(origAlloc)} limit`}
                              </p>
                            </div>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          </div>

          {/* Desktop Right Summary Column */}
          <aside
            aria-label="Today summary"
            style={{ animationDelay: '100ms' }}
            className="anim-pop-in hidden lg:block space-y-4 rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-5"
          >
            <h2 className="text-sm font-semibold text-[var(--text-primary)]">Today at a glance</h2>
            <dl className="space-y-4 border-t border-[var(--border)] pt-4">
              <div className="flex items-baseline justify-between">
                <dt className="text-sm text-[var(--text-muted)]">Completed</dt>
                <dd className="font-mono text-base font-semibold tabular-nums text-[var(--text-primary)]">
                  {todayStats.completedTasksCount}/{todayStats.plannedTasksCount}
                </dd>
              </div>
              <div className="flex items-baseline justify-between">
                <dt className="text-sm text-[var(--text-muted)]">Active focus</dt>
                <dd className="font-mono text-base font-semibold tabular-nums text-[var(--text-primary)]">
                  {formatDuration(todayStats.activeFocusSeconds)}
                </dd>
              </div>
              <div className="flex items-baseline justify-between">
                <dt className="text-sm text-[var(--text-muted)]">Completion rate</dt>
                <dd className="font-mono text-base font-semibold tabular-nums text-[var(--text-primary)]">
                  {todayStats.completionRate !== null
                    ? `${todayStats.completionRate}%`
                    : '—'}
                </dd>
              </div>
            </dl>
            <p className="border-t border-[var(--border)] pt-4 text-xs leading-relaxed text-[var(--text-muted)]">
              Only one focus timer runs at a time. Scheduled tasks count automatically during their set hours, even when Parky is closed.
            </p>
          </aside>
        </div>
      )}
    </main>
  );
}
