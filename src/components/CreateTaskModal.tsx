import React, { useEffect, useRef, useState } from 'react';
import { Clock, Mic, MicOff, Timer, X } from 'lucide-react';
import {
  formatScheduleRange,
  getScheduledDurationSeconds,
  isScheduledTask,
  isValidWallClockTime,
} from '../core/schedule';
import { formatDuration } from '../core/time';
import { Task, TaskMode } from '../core/types';
import {
  isSpeechRecognitionSupported,
  SpeechState,
  startSpeechCapture,
} from '../services/speech';
import { ClockWheelPicker } from './ClockWheelPicker';
import { DurationWheelPicker } from './DurationWheelPicker';
import { useAnimatedPresence } from '../hooks/useAnimatedPresence';

const PRESET_SECONDS = [5 * 60, 15 * 60, 25 * 60, 45 * 60, 60 * 60];
const DEFAULT_SCHEDULE_START = '09:00';
const DEFAULT_SCHEDULE_END = '17:00';

interface CreateTaskModalProps {
  isOpen: boolean;
  editingTask?: Task | null;
  hasOpenSessionOnEdit?: boolean;
  onClose: () => void;
  onSubmit: (data: {
    title: string;
    description?: string;
    allocatedSeconds: number;
    repeatDaily?: boolean;
    mode?: TaskMode;
    scheduledStartTime?: string;
    scheduledEndTime?: string;
  }) => string | null; // returns error string if invalid, null on success
}

export function CreateTaskModal({
  isOpen,
  editingTask,
  hasOpenSessionOnEdit = false,
  onClose,
  onSubmit,
}: CreateTaskModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [mode, setMode] = useState<TaskMode>('timer');
  const [allocatedSeconds, setAllocatedSeconds] = useState<number>(25 * 60);
  const [scheduledStartTime, setScheduledStartTime] = useState<string>(DEFAULT_SCHEDULE_START);
  const [scheduledEndTime, setScheduledEndTime] = useState<string>(DEFAULT_SCHEDULE_END);
  const [repeatDaily, setRepeatDaily] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [speechState, setSpeechState] = useState<SpeechState>(() =>
    isSpeechRecognitionSupported() ? 'idle' : 'unsupported'
  );
  const [speechMessage, setSpeechMessage] = useState<string | null>(null);

  const stopSpeechRef = useRef<(() => void) | null>(null);
  const titleInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      stopSpeechRef.current?.();
      stopSpeechRef.current = null;
      return;
    }

    if (editingTask) {
      setTitle(editingTask.title);
      setDescription(editingTask.description ?? '');
      if (isScheduledTask(editingTask)) {
        setMode('scheduled');
        setScheduledStartTime(editingTask.scheduledStartTime ?? DEFAULT_SCHEDULE_START);
        setScheduledEndTime(editingTask.scheduledEndTime ?? DEFAULT_SCHEDULE_END);
        setAllocatedSeconds(25 * 60);
      } else {
        setMode('timer');
        setAllocatedSeconds(Math.max(1, Math.min(8 * 3600, Math.floor(editingTask.allocatedSeconds))));
        setScheduledStartTime(DEFAULT_SCHEDULE_START);
        setScheduledEndTime(DEFAULT_SCHEDULE_END);
      }
      setRepeatDaily(Boolean(editingTask.repeatDaily));
    } else {
      setTitle('');
      setDescription('');
      setMode('timer');
      setAllocatedSeconds(25 * 60);
      setScheduledStartTime(DEFAULT_SCHEDULE_START);
      setScheduledEndTime(DEFAULT_SCHEDULE_END);
      setRepeatDaily(false);
    }
    setValidationError(null);
    setSpeechMessage(null);
    setSpeechState(isSpeechRecognitionSupported() ? 'idle' : 'unsupported');

    return () => {
      stopSpeechRef.current?.();
      stopSpeechRef.current = null;
    };
  }, [isOpen, editingTask]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const { shouldRender, isExiting } = useAnimatedPresence(isOpen, 330);

  if (!shouldRender) return null;

  const isDurationValid =
    Number.isFinite(allocatedSeconds) &&
    allocatedSeconds >= 1 &&
    allocatedSeconds <= 8 * 3600;

  const scheduledDurationSeconds = getScheduledDurationSeconds(
    scheduledStartTime,
    scheduledEndTime
  );
  const isScheduleValid =
    isValidWallClockTime(scheduledStartTime) &&
    isValidWallClockTime(scheduledEndTime) &&
    scheduledDurationSeconds > 0 &&
    scheduledDurationSeconds <= 24 * 3600;

  const handleToggleVoice = () => {
    if (speechState === 'listening') {
      stopSpeechRef.current?.();
      stopSpeechRef.current = null;
      setSpeechState('idle');
      setSpeechMessage(null);
      return;
    }

    if (!isSpeechRecognitionSupported()) {
      setSpeechState('unsupported');
      setSpeechMessage(
        'Voice input is not supported in this browser. Type your task title instead.'
      );
      return;
    }

    setSpeechMessage(null);
    setSpeechState('listening');
    const stop = startSpeechCapture({
      onListening: () => {
        setSpeechState('listening');
        setSpeechMessage('Listening… speak your task title.');
      },
      onTranscript: (text, isFinal) => {
        setTitle(text);
        setValidationError(null);
        if (isFinal) {
          setSpeechState('ready');
          setSpeechMessage('Transcription ready. Review or edit before saving.');
        }
      },
      onError: (msg) => {
        setSpeechState('error');
        setSpeechMessage(msg);
      },
      onEnd: () => {
        stopSpeechRef.current = null;
        setSpeechState((prev) => (prev === 'listening' ? 'idle' : prev));
      },
    });
    stopSpeechRef.current = stop;
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setValidationError('Please enter a task title.');
      titleInputRef.current?.focus();
      return;
    }
    if (mode === 'scheduled') {
      if (!isValidWallClockTime(scheduledStartTime) || !isValidWallClockTime(scheduledEndTime)) {
        setValidationError('Please select both start and end times.');
        return;
      }
      if (scheduledDurationSeconds <= 0) {
        setValidationError('End time must be after start time.');
        return;
      }
      const err = onSubmit({
        title: trimmed,
        description: description.trim() || undefined,
        allocatedSeconds: scheduledDurationSeconds,
        repeatDaily,
        mode: 'scheduled',
        scheduledStartTime,
        scheduledEndTime,
      });
      if (err) {
        setValidationError(err);
      }
      return;
    }

    if (!isDurationValid) {
      setValidationError('Please select a time limit of at least 1 second.');
      return;
    }
    const err = onSubmit({
      title: trimmed,
      description: description.trim() || undefined,
      allocatedSeconds: Math.floor(allocatedSeconds),
      repeatDaily,
      mode: 'timer',
    });
    if (err) {
      setValidationError(err);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center bg-[var(--backdrop)] backdrop-blur-[1px] sm:items-center sm:p-4 ${
        isExiting ? 'anim-backdrop-out' : 'anim-backdrop-in'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
    >
      <div
        className="fixed inset-0"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`relative z-10 flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-[var(--border)] bg-[var(--bg-surface)] shadow-xl sm:rounded-2xl ${
          isExiting ? 'anim-sheet-out' : 'anim-sheet-in'
        }`}
      >
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-[var(--border)] px-4 py-3 sm:px-6 sm:py-4">
          <h2
            id="task-modal-title"
            className="text-base font-bold tracking-[-0.02em] text-[var(--text-primary)] sm:text-lg"
          >
            {editingTask ? 'Edit task' : 'New task'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close task dialog"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-4 py-3.5 sm:space-y-4 sm:px-6 sm:py-4">
            <div>
              <label
                htmlFor="task-title-input"
                className="mb-1 block text-sm font-medium text-[var(--text-primary)]"
              >
                Task name
              </label>
              <div className="flex items-stretch gap-2">
                <input
                  ref={titleInputRef}
                  id="task-title-input"
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    if (validationError) setValidationError(null);
                  }}
                  maxLength={160}
                  placeholder="What needs your focus?"
                  className="min-h-[42px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface-inset)] px-3.5 py-2 text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none sm:text-sm"
                />
                <button
                  type="button"
                  onClick={handleToggleVoice}
                  aria-label={
                    speechState === 'listening'
                      ? 'Stop voice input'
                      : 'Dictate task name with voice'
                  }
                  aria-pressed={speechState === 'listening'}
                  className={`flex min-h-[42px] min-w-[42px] shrink-0 items-center justify-center rounded-lg border transition-colors ${
                    speechState === 'listening'
                      ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                      : 'border-[var(--border)] bg-[var(--bg-surface-muted)] text-[var(--text-primary)] hover:border-[var(--accent)]'
                  }`}
                >
                  {speechState === 'listening' ? (
                    <MicOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Mic className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {speechMessage && (
                <p
                  role="status"
                  className={`mt-1 text-xs ${
                    speechState === 'error' || speechState === 'unsupported'
                      ? 'text-[var(--text-muted)]'
                      : 'text-[var(--text-primary)]'
                  }`}
                >
                  {speechMessage}
                </p>
              )}
            </div>

            <div>
              <span className="mb-1.5 block text-sm font-medium text-[var(--text-primary)]">
                Task type
              </span>
              <div
                role="group"
                aria-label="Task type"
                className="grid grid-cols-2 gap-1 rounded-lg border border-[var(--border)] bg-[var(--bg-surface-muted)] p-1"
              >
                <button
                  type="button"
                  data-testid="task-mode-timer"
                  aria-pressed={mode === 'timer'}
                  onClick={() => {
                    setMode('timer');
                    if (validationError) setValidationError(null);
                  }}
                  className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors whitespace-nowrap ${
                    mode === 'timer'
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Timer className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Focus timer</span>
                </button>
                <button
                  type="button"
                  data-testid="task-mode-scheduled"
                  aria-pressed={mode === 'scheduled'}
                  onClick={() => {
                    setMode('scheduled');
                    if (validationError) setValidationError(null);
                  }}
                  className={`inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors whitespace-nowrap ${
                    mode === 'scheduled'
                      ? 'bg-[var(--accent)] text-[var(--accent-fg)] shadow-sm'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Clock className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Scheduled</span>
                </button>
              </div>
            </div>

            {mode === 'timer' ? (
              <div className="anim-pop-in">
                <div className="mb-1.5 flex items-baseline justify-between gap-2">
                  <span className="block text-sm font-medium text-[var(--text-primary)]">
                    Time limit
                  </span>
                  <span
                    data-testid="selected-duration-label"
                    className="font-mono text-xs font-medium tabular-nums text-[var(--text-secondary)]"
                  >
                    {allocatedSeconds > 0 ? formatDuration(allocatedSeconds) : '0s'}
                  </span>
                </div>

                <div className="grid grid-cols-5 gap-1.5 sm:gap-2" role="group" aria-label="Preset time limits">
                  {PRESET_SECONDS.map((secs) => {
                    const isSelected = allocatedSeconds === secs;
                    const mins = Math.round(secs / 60);
                    return (
                      <button
                        key={secs}
                        type="button"
                        onClick={() => {
                          setAllocatedSeconds(secs);
                          if (validationError) setValidationError(null);
                        }}
                        className={`min-h-[38px] rounded-lg border text-sm font-medium tabular-nums transition-colors whitespace-nowrap shrink-0 ${
                          isSelected
                            ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                            : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
                        }`}
                      >
                        {mins}m
                      </button>
                    );
                  })}
                </div>

                <div className="mt-2.5">
                  <DurationWheelPicker
                    valueSeconds={allocatedSeconds}
                    maxHours={8}
                    visibleRows={3}
                    theme="surface"
                    onChange={(nextSeconds) => {
                      setAllocatedSeconds(nextSeconds);
                      if (validationError) setValidationError(null);
                    }}
                  />
                </div>

                {editingTask && hasOpenSessionOnEdit && (
                  <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                    This task already has an active or paused session. Updating the limit applies to future sessions only.
                  </p>
                )}
              </div>
            ) : (
              <div className="anim-pop-in space-y-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="block text-sm font-medium text-[var(--text-primary)]">
                    Hours
                  </span>
                  <span
                    data-testid="selected-schedule-duration"
                    className={`font-mono text-xs font-medium tabular-nums ${
                      isScheduleValid ? 'text-[var(--text-secondary)]' : 'text-[var(--danger-text)]'
                    }`}
                  >
                    {isScheduleValid
                      ? `${formatDuration(scheduledDurationSeconds)} total`
                      : 'End after start'}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <ClockWheelPicker
                    label="Start time"
                    valueHHMM={scheduledStartTime}
                    visibleRows={3}
                    testId="schedule-start-wheel"
                    onChange={(nextHHMM) => {
                      setScheduledStartTime(nextHHMM);
                      if (validationError) setValidationError(null);
                    }}
                  />
                  <ClockWheelPicker
                    label="End time"
                    valueHHMM={scheduledEndTime}
                    visibleRows={3}
                    testId="schedule-end-wheel"
                    onChange={(nextHHMM) => {
                      setScheduledEndTime(nextHHMM);
                      if (validationError) setValidationError(null);
                    }}
                  />
                </div>

                <div className="rounded-lg border border-[var(--border)] bg-[var(--bg-surface-inset)] px-3.5 py-2 text-xs text-[var(--text-secondary)]">
                  {isScheduleValid ? (
                    <span>
                      <span className="font-medium text-[var(--text-primary)]">
                        {formatScheduleRange(scheduledStartTime, scheduledEndTime)}
                      </span>
                      {' · '}Counts automatically even when Parky is closed.
                    </span>
                  ) : (
                    <span className="text-[var(--danger-text)]">
                      Choose an end time later than the start time on the same day.
                    </span>
                  )}
                </div>
              </div>
            )}

            <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-surface-inset)] px-3.5 py-2.5">
              <div className="min-w-0">
                <span
                  id="repeat-daily-label"
                  className="block text-sm font-medium text-[var(--text-primary)]"
                >
                  Repeat every day
                </span>
                <span className="block text-xs text-[var(--text-muted)]">
                  Appears on My Day each morning
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={repeatDaily}
                aria-labelledby="repeat-daily-label"
                data-testid="repeat-daily-toggle"
                onClick={() => setRepeatDaily((prev) => !prev)}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-200 ${
                  repeatDaily ? 'bg-[var(--accent)]' : 'bg-[var(--toggle-off)]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`inline-block h-6 w-6 transform rounded-full shadow-sm transition-transform duration-200 ease-out ${
                    repeatDaily
                      ? 'translate-x-[22px] bg-[var(--accent-fg)]'
                      : 'translate-x-0.5 bg-white'
                  }`}
                />
              </button>
            </div>

            <div>
              <label
                htmlFor="task-description-input"
                className="mb-1 block text-sm font-medium text-[var(--text-primary)]"
              >
                Notes <span className="font-normal text-[var(--text-muted)]">(optional)</span>
              </label>
              <textarea
                id="task-description-input"
                rows={1}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                maxLength={500}
                placeholder="Add context or definition of done"
                className="min-h-[40px] w-full resize-none rounded-lg border border-[var(--border)] bg-[var(--bg-surface-inset)] px-3.5 py-2 text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none sm:text-sm"
              />
            </div>

            {validationError && (
              <p
                role="alert"
                className="rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-xs font-medium text-[var(--danger-text)]"
              >
                {validationError}
              </p>
            )}
          </div>

          <div className="flex shrink-0 items-center justify-end gap-3 border-t border-[var(--border)] bg-[var(--bg-surface)] px-4 py-3 sm:px-6 sm:py-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[42px] rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-hover)] whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[42px] rounded-lg bg-[var(--accent)] px-5 py-2 text-sm font-medium text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              {editingTask ? 'Save changes' : 'Save task'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
