import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Bell, Check, PictureInPicture2, Pause, Play, Plus } from 'lucide-react';
import {
  formatClock,
  formatDuration,
  getActiveSeconds,
  getExtensionSeconds,
  getRemainingSeconds,
  getTotalAllowedSeconds,
} from '../core/time';
import { FocusSession, StartCountdownSeconds, Task } from '../core/types';
import { NotificationSupportStatus } from '../services/notifications';
import { DurationWheelPicker } from './DurationWheelPicker';

const EXTENSION_PRESETS = [5, 10, 15];

interface FocusModeViewProps {
  task: Task;
  session: FocusSession | null;
  isReadyToStart: boolean;
  startCountdownSeconds: StartCountdownSeconds;
  otherRunningTaskTitle?: string;
  nowMs: number;
  notificationStatus: NotificationSupportStatus;
  isExiting?: boolean;
  isFloatingSupported?: boolean;
  isFloatingOpen?: boolean;
  onToggleFloatingTimer?: () => void;
  onRequestNotifications: () => void;
  onBackToMyDay: () => void;
  onConfirmStart: (taskId: string) => void;
  onPause: (sessionId: string) => void;
  onResume: (taskId: string) => void;
  onExtend: (sessionId: string, additionalSeconds: number) => void;
  onFinish: (taskId: string) => void;
}

export function FocusModeView({
  task,
  session,
  isReadyToStart,
  startCountdownSeconds,
  otherRunningTaskTitle,
  nowMs,
  notificationStatus,
  isExiting = false,
  isFloatingSupported = false,
  isFloatingOpen = false,
  onToggleFloatingTimer,
  onRequestNotifications,
  onBackToMyDay,
  onConfirmStart,
  onPause,
  onResume,
  onExtend,
  onFinish,
}: FocusModeViewProps) {
  const [showCustomExtend, setShowCustomExtend] = useState(false);
  const [customExtensionSeconds, setCustomExtensionSeconds] = useState(5 * 60);
  const [extensionError, setExtensionError] = useState<string | null>(null);
  const [confirmingFinish, setConfirmingFinish] = useState(false);

  // Pre-start countdown state (used only when isReadyToStart is true)
  const [countdownRemaining, setCountdownRemaining] = useState<number | null>(null);
  const [countdownProgress, setCountdownProgress] = useState(1);
  const countdownEndMsRef = useRef<number | null>(null);
  const onConfirmStartRef = useRef(onConfirmStart);
  onConfirmStartRef.current = onConfirmStart;

  // Reset countdown and finish confirmation when task or ready mode changes
  useEffect(() => {
    setCountdownRemaining(null);
    setCountdownProgress(1);
    setConfirmingFinish(false);
    countdownEndMsRef.current = null;
  }, [task.id, session?.id, isReadyToStart]);

  // Timestamp-driven countdown loop for 3s / 5s pre-start
  useEffect(() => {
    if (!isReadyToStart || countdownRemaining === null || countdownEndMsRef.current === null) {
      return;
    }

    const totalMs = startCountdownSeconds * 1000;
    const endMs = countdownEndMsRef.current;

    const tick = () => {
      const leftMs = Math.max(0, endMs - Date.now());
      setCountdownProgress(leftMs / totalMs);
      if (leftMs <= 0) {
        countdownEndMsRef.current = null;
        setCountdownRemaining(null);
        setCountdownProgress(0);
        onConfirmStartRef.current(task.id);
        return;
      }
      setCountdownRemaining(Math.ceil(leftMs / 1000));
    };

    tick();
    const id = window.setInterval(tick, 100);
    return () => window.clearInterval(id);
  }, [isReadyToStart, countdownRemaining !== null, startCountdownSeconds, task.id]);

  const handleBeginCountdown = () => {
    countdownEndMsRef.current = Date.now() + startCountdownSeconds * 1000;
    setCountdownProgress(1);
    setCountdownRemaining(startCountdownSeconds);
  };

  const handleCancelCountdown = () => {
    countdownEndMsRef.current = null;
    setCountdownRemaining(null);
    setCountdownProgress(1);
  };

  // Pre-start ready / countdown screen
  if (isReadyToStart) {
    const isCountingDown = countdownRemaining !== null;
    const targetDurationSeconds =
      session && session.status === 'paused'
        ? getRemainingSeconds(session, nowMs)
        : task.allocatedSeconds;
    const ringRadius = 64;
    const ringCircumference = 2 * Math.PI * ringRadius;
    const strokeDashoffset = ringCircumference * (1 - countdownProgress);

    return (
      <div
        data-testid="focus-mode-screen"
        data-session-status={isCountingDown ? 'countdown' : 'ready'}
        className={`fixed inset-0 z-40 flex flex-col justify-between overflow-y-auto bg-[var(--focus-screen-bg)] px-5 py-6 text-white sm:px-8 sm:py-8 ${
          isExiting ? 'anim-overlay-out' : 'anim-overlay-in'
        }`}
      >
        <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4">
          <button
            type="button"
            onClick={() => {
              handleCancelCountdown();
              onBackToMyDay();
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-[#B5B5B5] transition-colors hover:bg-[var(--focus-screen-card)] hover:text-white whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>My Day</span>
          </button>

          <span className="text-xs font-medium tracking-wide text-[#A3A3A3]">
            {isCountingDown ? 'Starting…' : 'Ready'}
          </span>
        </div>

        <div className="mx-auto my-auto flex w-full max-w-2xl flex-col items-center py-8 text-center">
          <h1 className="max-w-xl text-balance text-xl font-medium leading-snug text-white sm:text-2xl">
            {task.title}
          </h1>

          {task.description && (
            <p className="mt-2 max-w-md text-sm text-[#A3A3A3]">
              {task.description}
            </p>
          )}

          <p className="mt-4 font-mono text-2xl font-medium tabular-nums text-[#A3A3A3]">
            {formatClock(targetDurationSeconds)}
          </p>

          <div className="mt-10 flex flex-col items-center justify-center">
            {isCountingDown ? (
              <div className="relative flex h-36 w-36 items-center justify-center">
                <svg
                  className="absolute inset-0 h-full w-full -rotate-90"
                  viewBox="0 0 144 144"
                  aria-hidden="true"
                >
                  <circle
                    cx="72"
                    cy="72"
                    r={ringRadius}
                    fill="none"
                    stroke="#2A2A2A"
                    strokeWidth="3"
                  />
                  <circle
                    cx="72"
                    cy="72"
                    r={ringRadius}
                    fill="none"
                    stroke="#FFFFFF"
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={strokeDashoffset}
                    style={{ transition: 'stroke-dashoffset 100ms linear' }}
                  />
                </svg>
                <span
                  data-testid="start-countdown-value"
                  aria-live="assertive"
                  className="font-mono text-6xl font-semibold tabular-nums text-white"
                >
                  {countdownRemaining}
                </span>
              </div>
            ) : (
              <button
                type="button"
                onClick={handleBeginCountdown}
                aria-label={
                  session?.status === 'paused'
                    ? `Resume ${task.title} with ${startCountdownSeconds} second countdown`
                    : `Start ${task.title} with ${startCountdownSeconds} second countdown`
                }
                className="group flex h-32 w-32 items-center justify-center rounded-full bg-white text-[#111111] shadow-lg transition-transform hover:scale-[1.03] active:scale-[0.97] focus-visible:outline-white"
              >
                <Play
                  className="h-12 w-12 translate-x-0.5 fill-current"
                  aria-hidden="true"
                />
              </button>
            )}

            <div className="mt-6 min-h-[44px]">
              {isCountingDown ? (
                <button
                  type="button"
                  onClick={handleCancelCountdown}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[var(--focus-screen-border)] px-5 py-2 text-xs font-medium text-[#B5B5B5] transition-colors hover:border-white hover:text-white"
                >
                  Cancel countdown
                </button>
              ) : (
                <p className="text-xs text-[#A3A3A3] tabular-nums">
                  {startCountdownSeconds}s countdown before timer begins
                </p>
              )}
            </div>
          </div>

          {otherRunningTaskTitle && (
            <p className="mt-4 max-w-sm text-xs text-[#A3A3A3]">
              Starting will pause “{otherRunningTaskTitle}”.
            </p>
          )}
        </div>

        <div className="mx-auto w-full max-w-3xl text-center">
          <p className="text-xs text-[#707070]">
            Change the countdown duration in Settings.
          </p>
        </div>
      </div>
    );
  }

  if (!session) return null;

  const totalAllowed = getTotalAllowedSeconds(session);
  const activeSeconds = getActiveSeconds(session, nowMs);
  const remainingSeconds = getRemainingSeconds(session, nowMs);
  const extensionSeconds = getExtensionSeconds(session);

  const progressRatio =
    totalAllowed > 0
      ? Math.min(1, Math.max(0, remainingSeconds / totalAllowed))
      : 0;

  const isRunning = session.status === 'running';
  const isPaused = session.status === 'paused';
  const isExpired = session.status === 'expired';

  const handleApplyCustomExtension = () => {
    if (customExtensionSeconds < 1 || customExtensionSeconds > 4 * 3600) {
      setExtensionError('Select a duration of at least 1 second.');
      return;
    }
    setExtensionError(null);
    setShowCustomExtend(false);
    onExtend(session.id, customExtensionSeconds);
  };

  return (
    <div
      data-testid="focus-mode-screen"
      data-session-status={session.status}
      className={`fixed inset-0 z-40 flex flex-col justify-between overflow-y-auto bg-[var(--focus-screen-bg)] px-5 py-6 text-white sm:px-8 sm:py-8 ${
        isExiting ? 'anim-overlay-out' : 'anim-overlay-in'
      }`}
    >
      {/* Top Bar */}
      <div className="mx-auto flex w-full max-w-3xl items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBackToMyDay}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-[#B5B5B5] transition-colors hover:bg-[var(--focus-screen-card)] hover:text-white whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>My Day</span>
        </button>

        <div className="flex items-center gap-2 sm:gap-3">
          {isFloatingSupported && onToggleFloatingTimer && (
            <button
              type="button"
              onClick={onToggleFloatingTimer}
              aria-label={isFloatingOpen ? 'Close mini timer' : 'Pop out floating mini timer'}
              className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                isFloatingOpen
                  ? 'border-emerald-500/60 bg-emerald-950/60 text-emerald-300'
                  : 'border-[var(--focus-screen-border)] bg-[var(--focus-screen-card)] text-[#B5B5B5] hover:border-white hover:text-white'
              }`}
            >
              <PictureInPicture2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">{isFloatingOpen ? 'Mini open' : 'Mini timer'}</span>
            </button>
          )}
          {notificationStatus === 'default' && (isRunning || isPaused) && (
            <button
              type="button"
              onClick={onRequestNotifications}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[var(--focus-screen-border)] bg-[var(--focus-screen-card)] px-2.5 py-1.5 text-xs font-medium text-[#B5B5B5] transition-colors hover:border-white hover:text-white whitespace-nowrap shrink-0"
            >
              <Bell className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Enable notification bar</span>
              <span className="sm:hidden">Alerts</span>
            </button>
          )}
          <span className="text-xs font-medium tracking-wide text-[#A3A3A3] whitespace-nowrap">
            {isRunning ? 'Focusing' : isPaused ? 'Paused' : 'Time ended'}
          </span>
        </div>
      </div>

      {/* Main Countdown Centerpiece */}
      <div className="mx-auto my-auto flex w-full max-w-2xl flex-col items-center py-8 text-center">
        <h1 className="max-w-xl text-balance text-xl font-medium leading-snug text-white sm:text-2xl">
          {task.title}
        </h1>

        {task.description && (
          <p className="mt-2 max-w-md text-sm text-[#A3A3A3]">
            {task.description}
          </p>
        )}

        <div
          aria-live="off"
          data-testid="focus-countdown"
          className="mt-8 font-mono text-6xl font-semibold tracking-tight tabular-nums text-white sm:mt-10 sm:text-8xl"
        >
          {isExpired ? '00:00' : formatClock(remainingSeconds)}
        </div>

        {/* Subtle hairline progress bar */}
        <div
          aria-hidden="true"
          className="mt-6 h-[2px] w-full max-w-sm overflow-hidden bg-[var(--focus-screen-border)]"
        >
          <div
            className="h-full bg-white transition-[width] duration-300"
            style={{ width: `${Math.round(progressRatio * 100)}%` }}
          />
        </div>

        {/* Transparent time accounting */}
        <p className="mt-4 text-xs text-[#A3A3A3] tabular-nums">
          <span>Limit {formatDuration(session.originalAllocatedSeconds)}</span>
          {extensionSeconds > 0 && (
            <>
              <span aria-hidden="true"> · </span>
              <span>+{formatDuration(extensionSeconds)} extended</span>
            </>
          )}
          <span aria-hidden="true"> · </span>
          <span>Active {formatClock(activeSeconds)}</span>
        </p>

        {/* State Controls */}
        {isExpired ? (
          <div
            role="region"
            aria-label="Timer expiration options"
            className="mt-10 w-full max-w-md rounded-2xl border border-[var(--focus-screen-border)] bg-[var(--focus-screen-card)] p-5 text-left sm:p-6"
          >
            <p className="text-sm font-semibold text-white">
              Your allocated time has ended
            </p>
            <p className="mt-1 text-xs leading-relaxed text-[#A3A3A3]">
              Finish this task now or extend the session. Extensions are recorded separately from your original limit.
            </p>

            <div className="mt-5 flex flex-col gap-3">
              {!confirmingFinish ? (
                <button
                  type="button"
                  onClick={() => setConfirmingFinish(true)}
                  className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-semibold text-[#111111] transition-colors hover:bg-[#F5F5F5] whitespace-nowrap"
                >
                  <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                  <span>Finish task</span>
                </button>
              ) : (
                <div
                  role="group"
                  aria-label="Confirm finishing task"
                  className="anim-pop-in rounded-xl border border-emerald-500/40 bg-emerald-950/50 p-3"
                >
                  <p className="mb-2.5 text-center text-xs font-medium text-emerald-100">
                    Mark this task as completed?
                  </p>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setConfirmingFinish(false)}
                      className="min-h-[44px] rounded-lg border border-[#3A3A3A] bg-[#1C1C1C] px-3 py-2 text-xs font-medium text-white transition-colors hover:border-white whitespace-nowrap"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      data-testid="confirm-finish-btn"
                      onClick={() => {
                        setConfirmingFinish(false);
                        onFinish(task.id);
                      }}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 whitespace-nowrap"
                    >
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>Confirm finish</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="border-t border-[var(--focus-screen-border)] pt-4">
                <div className="mb-2.5 flex items-center justify-between">
                  <p className="text-xs font-medium text-[#B5B5B5]">
                    Extend session
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setShowCustomExtend((prev) => !prev);
                      setExtensionError(null);
                    }}
                    className="text-xs font-medium text-white underline-offset-2 hover:underline"
                  >
                    {showCustomExtend ? 'Hide custom' : 'Custom'}
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {EXTENSION_PRESETS.map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => onExtend(session.id, mins * 60)}
                      className="inline-flex min-h-[44px] items-center justify-center gap-1 rounded-lg border border-[var(--focus-screen-border)] bg-[var(--focus-screen-bg)] px-3 py-2 text-xs font-medium tabular-nums text-white transition-colors hover:border-white whitespace-nowrap"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{mins}m</span>
                    </button>
                  ))}
                </div>

                {showCustomExtend && (
                  <div className="anim-pop-in mt-3 space-y-2.5">
                    <DurationWheelPicker
                      valueSeconds={customExtensionSeconds}
                      maxHours={4}
                      visibleRows={3}
                      theme="dark"
                      onChange={(nextSecs) => {
                        setCustomExtensionSeconds(nextSecs);
                        if (extensionError) setExtensionError(null);
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleApplyCustomExtension}
                      className="min-h-[44px] w-full rounded-lg border border-[var(--focus-screen-border)] bg-[var(--focus-screen-bg)] px-4 py-2 text-xs font-medium text-white transition-colors hover:border-white whitespace-nowrap"
                    >
                      Add {customExtensionSeconds > 0 ? formatDuration(customExtensionSeconds) : 'custom'}
                    </button>
                  </div>
                )}

                {extensionError && (
                  <p role="alert" className="mt-2 text-xs text-red-400">
                    {extensionError}
                  </p>
                )}
              </div>
            </div>
          </div>
        ) : confirmingFinish ? (
          <div
            role="group"
            aria-label="Confirm finishing task"
            className="anim-pop-in mt-10 w-full max-w-sm rounded-2xl border border-emerald-500/40 bg-[var(--focus-screen-card)] p-4"
          >
            <p className="text-sm font-medium text-white">
              Finish this task now?
            </p>
            <p className="mt-1 text-xs text-[#B5B5B5]">
              Your active focus time will be recorded as completed.
            </p>
            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmingFinish(false)}
                className="min-h-[46px] flex-1 rounded-xl border border-[var(--focus-screen-border)] bg-[var(--focus-screen-bg)] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:border-white whitespace-nowrap"
              >
                Keep going
              </button>
              <button
                type="button"
                data-testid="confirm-finish-btn"
                onClick={() => {
                  setConfirmingFinish(false);
                  onFinish(task.id);
                }}
                className="inline-flex min-h-[46px] flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 active:scale-[0.98] whitespace-nowrap"
              >
                <Check className="h-4 w-4" aria-hidden="true" />
                <span>Confirm finish</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-10 flex w-full max-w-sm flex-col gap-3 sm:flex-row">
            {isRunning ? (
              <button
                type="button"
                onClick={() => onPause(session.id)}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-[#111111] transition-colors hover:bg-[#F5F5F5] active:scale-[0.98] whitespace-nowrap"
              >
                <Pause className="h-4 w-4" aria-hidden="true" />
                <span>Pause</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onResume(task.id)}
                className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-[#111111] transition-colors hover:bg-[#F5F5F5] active:scale-[0.98] whitespace-nowrap"
              >
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>Resume</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setConfirmingFinish(true)}
              className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--focus-screen-border)] bg-[var(--focus-screen-card)] px-6 py-3 text-sm font-medium text-white transition-colors hover:border-emerald-500 hover:text-emerald-300 whitespace-nowrap"
            >
              <Check className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              <span>Finish</span>
            </button>
          </div>
        )}
      </div>

      {/* Quiet bottom helper */}
      <div className="mx-auto w-full max-w-3xl text-center">
        <p className="text-xs text-[#707070]">
          {isPaused
            ? 'Timer is frozen. Paused time is excluded from active focus.'
            : isRunning
            ? 'Timer stays accurate if you switch tabs or leave the page.'
            : 'Session paused at expiration.'}
        </p>
      </div>
    </div>
  );
}
