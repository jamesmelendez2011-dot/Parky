import { useEffect, useState } from 'react';
import { Check, Clock, Pencil, Play, Trash2, X } from 'lucide-react';
import {
  formatScheduleRange,
  getScheduledTaskProgress,
  isScheduledTask,
} from '../core/schedule';
import {
  formatDuration,
  getActiveSeconds,
  getExtensionSeconds,
  getLocalDateKey,
  getRemainingSeconds,
} from '../core/time';
import { FocusSession, Task } from '../core/types';
import { useAnimatedPresence } from '../hooks/useAnimatedPresence';

interface TaskDetailsModalProps {
  task: Task | null;
  sessions: FocusSession[];
  nowMs: number;
  todayKey: string;
  onClose: () => void;
  onStartOrResume: (taskId: string) => void;
  onEdit: (task: Task) => void;
  onComplete: (taskId: string) => void;
  onDelete: (taskId: string) => void;
}

export function TaskDetailsModal({
  task,
  sessions,
  nowMs,
  todayKey,
  onClose,
  onStartOrResume,
  onEdit,
  onComplete,
  onDelete,
}: TaskDetailsModalProps) {
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [confirmingFinish, setConfirmingFinish] = useState(false);

  useEffect(() => {
    setConfirmingDelete(false);
    setConfirmingFinish(false);
  }, [task?.id]);

  useEffect(() => {
    if (!task) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [task, onClose]);

  const { shouldRender, isExiting, displayValue: activeTask } = useAnimatedPresence(task, 330);

  if (!shouldRender || !activeTask) return null;

  const scheduled = isScheduledTask(activeTask);
  const schedProgress = scheduled
    ? getScheduledTaskProgress(activeTask, nowMs, activeTask.scheduledDate)
    : null;

  const taskSessions = sessions.filter((s) => s.taskId === activeTask.id);
  const openSession = taskSessions.find(
    (s) =>
      (s.status === 'running' || s.status === 'paused' || s.status === 'expired') &&
      getLocalDateKey(s.startedAt) === todayKey
  );
  const totalActiveSeconds = scheduled
    ? schedProgress?.elapsedSeconds ?? 0
    : taskSessions.reduce((sum, s) => sum + getActiveSeconds(s, nowMs), 0);

  const statusLabel =
    activeTask.status === 'completed'
      ? 'Completed'
      : scheduled
      ? schedProgress?.phase === 'active'
        ? 'In progress · Scheduled'
        : 'Scheduled'
      : openSession?.status === 'running'
      ? 'In progress · Running'
      : openSession?.status === 'expired'
      ? 'In progress · Time ended'
      : activeTask.status === 'in_progress'
      ? 'In progress · Paused'
      : 'To do';

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center bg-[var(--backdrop)] backdrop-blur-[1px] sm:items-center sm:p-4 ${
        isExiting ? 'anim-backdrop-out' : 'anim-backdrop-in'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="details-task-title"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div
        className={`relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-xl sm:rounded-2xl sm:p-6 ${
          isExiting ? 'anim-sheet-out' : 'anim-sheet-in'
        }`}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p
              className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                activeTask.status === 'completed'
                  ? 'text-[var(--emerald-text)]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              {activeTask.status === 'completed' && (
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-white">
                  <Check className="h-2.5 w-2.5" strokeWidth={3} aria-hidden="true" />
                </span>
              )}
              <span>{statusLabel}</span>
            </p>
            <h2
              id="details-task-title"
              className="mt-1 text-lg font-semibold leading-snug text-[var(--text-primary)] break-words"
            >
              {activeTask.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close task details"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {activeTask.description && (
          <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-muted)]">
            {activeTask.description}
          </p>
        )}

        <dl className="mt-5 grid grid-cols-2 gap-4 border-y border-[var(--border)] py-4 text-sm">
          {scheduled ? (
            <>
              <div>
                <dt className="text-xs text-[var(--text-muted)]">Schedule</dt>
                <dd className="mt-0.5 font-mono text-xs font-medium tabular-nums text-[var(--text-primary)] sm:text-sm">
                  {formatScheduleRange(
                    activeTask.scheduledStartTime!,
                    activeTask.scheduledEndTime!
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--text-muted)]">Total duration</dt>
                <dd className="mt-0.5 font-mono font-medium tabular-nums text-[var(--text-primary)]">
                  {formatDuration(activeTask.allocatedSeconds)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--text-muted)]">Counted so far</dt>
                <dd className="mt-0.5 font-mono font-medium tabular-nums text-[var(--text-primary)]">
                  {formatDuration(totalActiveSeconds)}
                </dd>
              </div>
              {activeTask.status !== 'completed' && schedProgress && (
                <div>
                  <dt className="text-xs text-[var(--text-muted)]">Remaining</dt>
                  <dd className="mt-0.5 font-mono font-medium tabular-nums text-[var(--text-primary)]">
                    {formatDuration(schedProgress.remainingSeconds)}
                  </dd>
                </div>
              )}
            </>
          ) : (
            <>
              <div>
                <dt className="text-xs text-[var(--text-muted)]">Allocated limit</dt>
                <dd className="mt-0.5 font-mono font-medium tabular-nums text-[var(--text-primary)]">
                  {formatDuration(activeTask.allocatedSeconds)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[var(--text-muted)]">Total active focus</dt>
                <dd className="mt-0.5 font-mono font-medium tabular-nums text-[var(--text-primary)]">
                  {formatDuration(totalActiveSeconds)}
                </dd>
              </div>
              {openSession && (
                <div>
                  <dt className="text-xs text-[var(--text-muted)]">Remaining in session</dt>
                  <dd className="mt-0.5 font-mono font-medium tabular-nums text-[var(--text-primary)]">
                    {formatDuration(getRemainingSeconds(openSession, nowMs))}
                  </dd>
                </div>
              )}
            </>
          )}
          {activeTask.repeatDaily && (
            <div>
              <dt className="text-xs text-[var(--text-muted)]">Repeat</dt>
              <dd className="mt-0.5 text-sm font-medium text-[var(--text-primary)]">
                Every day
              </dd>
            </div>
          )}
          {activeTask.carriedOverFrom && (
            <div>
              <dt className="text-xs text-[var(--text-muted)]">Carried over from</dt>
              <dd className="mt-0.5 font-mono text-xs tabular-nums text-[var(--text-primary)]">
                {activeTask.carriedOverFrom}
              </dd>
            </div>
          )}
        </dl>

        {scheduled && (
          <div className="mt-4 flex items-center gap-2.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface-inset)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
            <Clock className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" aria-hidden="true" />
            <span>
              Counts automatically using clock time — even when Parky is closed.
            </span>
          </div>
        )}

        {!scheduled && taskSessions.length > 0 && (
          <div className="mt-5">
            <h3 className="text-xs font-semibold text-[var(--text-primary)]">Session history</h3>
            <ul className="mt-2 divide-y divide-[var(--border)] rounded-lg border border-[var(--border)]">
              {taskSessions.map((s) => {
                const ext = getExtensionSeconds(s);
                const active = getActiveSeconds(s, nowMs);
                return (
                  <li
                    key={s.id}
                    className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-medium capitalize text-[var(--text-primary)]">
                        {s.status}
                      </span>
                      <span className="text-[var(--text-muted)]">
                        {' '}
                        · {new Date(s.startedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="font-mono tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                      {formatDuration(active)} / {formatDuration(s.originalAllocatedSeconds)}
                      {ext > 0 ? ` (+${formatDuration(ext)})` : ''}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {/* Action controls */}
        <div className="mt-6 space-y-3">
          {activeTask.status !== 'completed' && (
            !confirmingFinish ? (
              <div className="anim-pop-in flex flex-wrap gap-2.5">
                {!scheduled ? (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onStartOrResume(activeTask.id);
                    }}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap"
                  >
                    <Play className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {openSession?.status === 'running'
                        ? 'Open focus'
                        : openSession?.status === 'expired'
                        ? 'Resolve timer'
                        : openSession
                        ? 'Resume focus'
                        : 'Start focus'}
                    </span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onEdit(activeTask)}
                    className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap"
                  >
                    <Pencil className="h-4 w-4" aria-hidden="true" />
                    <span>Edit schedule</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    setConfirmingDelete(false);
                    setConfirmingFinish(true);
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[var(--emerald-btn-border)] bg-[var(--emerald-btn-bg)] px-4 py-2 text-sm font-medium text-[var(--emerald-btn-text)] transition-colors hover:border-[var(--emerald-btn-hover-border)] hover:bg-[var(--emerald-btn-hover-bg)] whitespace-nowrap"
                >
                  <Check className="h-4 w-4 text-emerald-500" aria-hidden="true" />
                  <span>{scheduled ? 'Finish early' : 'Finish'}</span>
                </button>
              </div>
            ) : (
              <div
                role="group"
                aria-label="Confirm finishing task"
                className="anim-pop-in rounded-xl border border-[var(--emerald-border)] bg-[var(--emerald-bg)] p-3.5"
              >
                <p className="text-xs font-medium text-[var(--emerald-title)]">
                  {scheduled
                    ? 'Mark this scheduled task as finished early? Only time counted so far will be recorded.'
                    : 'Mark this task as completed?'}
                </p>
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmingFinish(false)}
                    className="min-h-[42px] flex-1 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-hover)] whitespace-nowrap"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    data-testid="details-confirm-finish-btn"
                    onClick={() => {
                      setConfirmingFinish(false);
                      onClose();
                      onComplete(activeTask.id);
                    }}
                    className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 whitespace-nowrap"
                  >
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Confirm finish</span>
                  </button>
                </div>
              </div>
            )
          )}

          <div className="flex items-center justify-between gap-3 pt-1">
            {activeTask.status !== 'completed' && !scheduled ? (
              <button
                type="button"
                onClick={() => onEdit(activeTask)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-hover)] whitespace-nowrap"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Edit task</span>
              </button>
            ) : (
              <span />
            )}

            {!confirmingDelete ? (
              <button
                type="button"
                onClick={() => setConfirmingDelete(true)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-[var(--danger-text)] transition-colors hover:bg-[var(--danger-bg)] whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Delete</span>
              </button>
            ) : (
              <div className="anim-pop-in flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  className="min-h-[44px] rounded-lg border border-[var(--border)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(activeTask.id)}
                  className="min-h-[44px] rounded-lg bg-[#DC2626] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#B91C1C] whitespace-nowrap"
                >
                  Confirm delete
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
