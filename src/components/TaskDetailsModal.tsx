import { useEffect, useState } from 'react';
import { Check, Pencil, Play, Trash2, X } from 'lucide-react';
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

  const taskSessions = sessions.filter((s) => s.taskId === activeTask.id);
  const openSession = taskSessions.find(
    (s) =>
      (s.status === 'running' || s.status === 'paused' || s.status === 'expired') &&
      getLocalDateKey(s.startedAt) === todayKey
  );
  const totalActiveSeconds = taskSessions.reduce(
    (sum, s) => sum + getActiveSeconds(s, nowMs),
    0
  );

  const statusLabel =
    activeTask.status === 'completed'
      ? 'Completed'
      : openSession?.status === 'running'
      ? 'In progress · Running'
      : openSession?.status === 'expired'
      ? 'In progress · Time ended'
      : activeTask.status === 'in_progress'
      ? 'In progress · Paused'
      : 'To do';

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[1px] sm:items-center sm:p-4 ${
        isExiting ? 'anim-backdrop-out' : 'anim-backdrop-in'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="details-task-title"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div
        className={`relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-[#E5E5E5] bg-white p-5 shadow-xl sm:rounded-2xl sm:p-6 ${
          isExiting ? 'anim-sheet-out' : 'anim-sheet-in'
        }`}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <p
              className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                activeTask.status === 'completed'
                  ? 'text-emerald-700'
                  : 'text-[#707070]'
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
              className="mt-1 text-lg font-semibold leading-snug text-[#111111] break-words"
            >
              {activeTask.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close task details"
            className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-[#707070] transition-colors hover:bg-[#F5F5F5] hover:text-[#111111]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {activeTask.description && (
          <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[#707070]">
            {activeTask.description}
          </p>
        )}

        <dl className="mt-5 grid grid-cols-2 gap-4 border-y border-[#E5E5E5] py-4 text-sm">
          <div>
            <dt className="text-xs text-[#707070]">Allocated limit</dt>
            <dd className="mt-0.5 font-mono font-medium tabular-nums text-[#111111]">
              {formatDuration(activeTask.allocatedSeconds)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-[#707070]">Total active focus</dt>
            <dd className="mt-0.5 font-mono font-medium tabular-nums text-[#111111]">
              {formatDuration(totalActiveSeconds)}
            </dd>
          </div>
          {openSession && (
            <div>
              <dt className="text-xs text-[#707070]">Remaining in session</dt>
              <dd className="mt-0.5 font-mono font-medium tabular-nums text-[#111111]">
                {formatDuration(getRemainingSeconds(openSession, nowMs))}
              </dd>
            </div>
          )}
          {activeTask.repeatDaily && (
            <div>
              <dt className="text-xs text-[#707070]">Repeat</dt>
              <dd className="mt-0.5 text-sm font-medium text-[#111111]">
                Every day
              </dd>
            </div>
          )}
          {activeTask.carriedOverFrom && (
            <div>
              <dt className="text-xs text-[#707070]">Carried over from</dt>
              <dd className="mt-0.5 font-mono text-xs tabular-nums text-[#111111]">
                {activeTask.carriedOverFrom}
              </dd>
            </div>
          )}
        </dl>

        {taskSessions.length > 0 && (
          <div className="mt-5">
            <h3 className="text-xs font-semibold text-[#111111]">Session history</h3>
            <ul className="mt-2 divide-y divide-[#E5E5E5] rounded-lg border border-[#E5E5E5]">
              {taskSessions.map((s) => {
                const ext = getExtensionSeconds(s);
                const active = getActiveSeconds(s, nowMs);
                return (
                  <li
                    key={s.id}
                    className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-medium capitalize text-[#111111]">
                        {s.status}
                      </span>
                      <span className="text-[#707070]">
                        {' '}
                        · {new Date(s.startedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <div className="font-mono tabular-nums text-[#707070] whitespace-nowrap">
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
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onStartOrResume(activeTask.id);
                  }}
                  className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#111111] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#2A2A2A] whitespace-nowrap"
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

                <button
                  type="button"
                  onClick={() => {
                    setConfirmingDelete(false);
                    setConfirmingFinish(true);
                  }}
                  className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-800 transition-colors hover:border-emerald-400 hover:bg-emerald-100 whitespace-nowrap"
                >
                  <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  <span>Finish</span>
                </button>
              </div>
            ) : (
              <div
                role="group"
                aria-label="Confirm finishing task"
                className="anim-pop-in rounded-xl border border-emerald-200 bg-emerald-50/80 p-3.5"
              >
                <p className="text-xs font-medium text-emerald-950">
                  Mark this task as completed?
                </p>
                <div className="mt-2.5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmingFinish(false)}
                    className="min-h-[42px] flex-1 rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F5F5F5] whitespace-nowrap"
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
            {activeTask.status !== 'completed' ? (
              <button
                type="button"
                onClick={() => onEdit(activeTask)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3.5 py-2 text-xs font-medium text-[#111111] transition-colors hover:bg-[#F5F5F5] whitespace-nowrap"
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
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-medium text-[#DC2626] transition-colors hover:bg-[#DC2626]/5 whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Delete</span>
              </button>
            ) : (
              <div className="anim-pop-in flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmingDelete(false)}
                  className="min-h-[44px] rounded-lg border border-[#E5E5E5] px-3 py-2 text-xs font-medium text-[#111111] hover:bg-[#F5F5F5] whitespace-nowrap"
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
