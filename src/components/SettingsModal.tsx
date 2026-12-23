import { useEffect, useState } from 'react';
import { Bell, Check, Download, Volume2, X } from 'lucide-react';
import { formatDuration } from '../core/time';
import { AppTheme, StartCountdownSeconds } from '../core/types';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { NotificationSupportStatus } from '../services/notifications';
import { DurationWheelPicker } from './DurationWheelPicker';
import { useAnimatedPresence } from '../hooks/useAnimatedPresence';

interface SettingsModalProps {
  isOpen: boolean;
  theme: AppTheme;
  startCountdownSeconds: StartCountdownSeconds;
  dailyGoalSeconds: number;
  liveTimerNotification: boolean;
  soundAndVibration: boolean;
  notificationStatus: NotificationSupportStatus;
  onChangeTheme: (theme: AppTheme) => void;
  onChangeStartCountdown: (seconds: StartCountdownSeconds) => void;
  onChangeDailyGoal: (seconds: number) => void;
  onChangeNotificationSettings: (patch: {
    liveTimerNotification?: boolean;
    soundAndVibration?: boolean;
  }) => void;
  onRequestNotifications: () => void;
  onTestAlert: () => void;
  onClose: () => void;
}

const THEME_OPTIONS: Array<{
  id: AppTheme;
  label: string;
  swatchBg: string;
  swatchBorder: string;
  barColor: string;
  dotColor: string;
}> = [
  {
    id: 'white',
    label: 'White',
    swatchBg: '#FFFFFF',
    swatchBorder: '#D4D4D4',
    barColor: '#111111',
    dotColor: '#A3A3A3',
  },
  {
    id: 'gray',
    label: 'Gray',
    swatchBg: '#3F3F46',
    swatchBorder: '#71717A',
    barColor: '#FFFFFF',
    dotColor: '#D4D4D8',
  },
  {
    id: 'black',
    label: 'Black',
    swatchBg: '#000000',
    swatchBorder: '#3F3F46',
    barColor: '#FFFFFF',
    dotColor: '#737373',
  },
];

const COUNTDOWN_OPTIONS: StartCountdownSeconds[] = [3, 5];
const GOAL_PRESETS = [30 * 60, 60 * 60, 2 * 3600, 4 * 3600];

export function SettingsModal({
  isOpen,
  theme,
  startCountdownSeconds,
  dailyGoalSeconds,
  liveTimerNotification,
  soundAndVibration,
  notificationStatus,
  onChangeTheme,
  onChangeStartCountdown,
  onChangeDailyGoal,
  onChangeNotificationSettings,
  onRequestNotifications,
  onTestAlert,
  onClose,
}: SettingsModalProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const { shouldRender, isExiting } = useAnimatedPresence(isOpen, 330);

  if (!shouldRender) return null;

  const hasInstallSection = !isInstalled && (isInstallable || isIOS);

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center bg-[var(--backdrop)] backdrop-blur-[1px] sm:items-center sm:p-4 ${
        isExiting ? 'anim-backdrop-out' : 'anim-backdrop-in'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div
        className={`relative z-10 flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-[var(--border)] bg-[var(--bg-surface)] shadow-xl sm:rounded-2xl ${
          isExiting ? 'anim-sheet-out' : 'anim-sheet-in'
        }`}
      >
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-[var(--border)] px-5 py-3.5 sm:px-6">
          <h2
            id="settings-modal-title"
            className="text-base font-bold tracking-[-0.02em] text-[var(--text-primary)] sm:text-lg"
          >
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6">
          {/* Appearance (3 Themes: White / Gray / Black) */}
          <div className="border-b border-[var(--border)] pb-5">
            <h3 className="text-sm font-medium text-[var(--text-primary)]">
              Appearance
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
              Choose your background color. Text adjusts automatically for clear contrast.
            </p>

            <div
              role="radiogroup"
              aria-label="App color theme"
              className="mt-3 grid grid-cols-3 gap-2"
            >
              {THEME_OPTIONS.map((opt) => {
                const isSelected = theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    data-testid={`theme-option-${opt.id}`}
                    onClick={() => onChangeTheme(opt.id)}
                    className={`flex flex-col items-center gap-2 rounded-xl border p-2.5 transition-all ${
                      isSelected
                        ? 'border-[var(--accent)] bg-[var(--bg-surface-muted)] ring-1 ring-[var(--accent)]'
                        : 'border-[var(--border)] bg-[var(--bg-surface)] hover:bg-[var(--bg-surface-hover)]'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className="flex h-10 w-full flex-col justify-center gap-1 rounded-lg border px-2.5"
                      style={{
                        backgroundColor: opt.swatchBg,
                        borderColor: opt.swatchBorder,
                      }}
                    >
                      <span
                        className="block h-1.5 w-8 rounded-full"
                        style={{ backgroundColor: opt.barColor }}
                      />
                      <span
                        className="block h-1 w-5 rounded-full"
                        style={{ backgroundColor: opt.dotColor }}
                      />
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-medium text-[var(--text-primary)]">
                      {isSelected && <Check className="h-3 w-3 shrink-0" strokeWidth={2.75} aria-hidden="true" />}
                      <span>{opt.label}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Daily Focus Goal */}
          <div className="border-b border-[var(--border)] pb-5">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-medium text-[var(--text-primary)]">
                Daily focus goal
              </h3>
              <span
                data-testid="settings-daily-goal-label"
                className="font-mono text-xs font-semibold tabular-nums text-[var(--text-secondary)]"
              >
                {formatDuration(dailyGoalSeconds)}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
              Track your daily focus bar on My Day. Reach 100% for green, and 200% to ignite the flame state.
            </p>

            <div
              className="mt-3 grid grid-cols-4 gap-1.5"
              role="group"
              aria-label="Daily goal presets"
            >
              {GOAL_PRESETS.map((secs) => {
                const isSelected = dailyGoalSeconds === secs;
                return (
                  <button
                    key={secs}
                    type="button"
                    onClick={() => onChangeDailyGoal(secs)}
                    className={`min-h-[38px] rounded-lg border text-xs font-medium tabular-nums transition-colors ${
                      isSelected
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                        : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
                    }`}
                  >
                    {formatDuration(secs)}
                  </button>
                );
              })}
            </div>

            <div className="mt-2.5">
              <DurationWheelPicker
                valueSeconds={dailyGoalSeconds}
                maxHours={12}
                visibleRows={3}
                theme="surface"
                onChange={(nextSecs) => {
                  if (nextSecs >= 60) {
                    onChangeDailyGoal(nextSecs);
                  }
                }}
              />
            </div>
          </div>

          {/* Start Countdown */}
          <div className="border-b border-[var(--border)] pb-5">
            <h3 className="text-sm font-medium text-[var(--text-primary)]">
              Start countdown
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
              Choose the countdown duration after pressing the Play button before the task timer begins.
            </p>

            <div
              role="radiogroup"
              aria-label="Start countdown duration"
              className="mt-3 grid grid-cols-2 gap-2"
            >
              {COUNTDOWN_OPTIONS.map((sec) => {
                const isSelected = startCountdownSeconds === sec;
                return (
                  <button
                    key={sec}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => onChangeStartCountdown(sec)}
                    className={`min-h-[42px] rounded-lg border text-sm font-medium tabular-nums transition-colors ${
                      isSelected
                        ? 'border-[var(--accent)] bg-[var(--accent)] text-[var(--accent-fg)]'
                        : 'border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)]'
                    }`}
                  >
                    {sec} seconds
                  </button>
                );
              })}
            </div>
          </div>

          {/* Notifications & Alerts */}
          <div className={hasInstallSection ? 'border-b border-[var(--border)] pb-5' : ''}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-medium text-[var(--text-primary)]">
                Timer notifications
              </h3>
              <span
                className={`text-[11px] font-medium ${
                  notificationStatus === 'granted'
                    ? 'text-[var(--emerald-text)]'
                    : notificationStatus === 'denied'
                    ? 'text-[var(--danger-text)]'
                    : 'text-[var(--text-muted)]'
                }`}
              >
                {notificationStatus === 'granted'
                  ? 'Allowed'
                  : notificationStatus === 'denied'
                  ? 'Blocked in browser'
                  : notificationStatus === 'unsupported'
                  ? 'Unavailable'
                  : 'Off'}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-muted)]">
              See time left with Pause, +5m, and Finish controls from your notification bar without returning to the tab.
            </p>

            {notificationStatus === 'default' && (
              <button
                type="button"
                onClick={onRequestNotifications}
                className="mt-3 inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-semibold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)]"
              >
                <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Enable notification bar</span>
              </button>
            )}

            {notificationStatus === 'denied' && (
              <p className="mt-2.5 rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3 py-2 text-[11px] leading-relaxed text-[var(--danger-text)]">
                Notifications are blocked for this site. Open your browser site settings and allow Notifications to show the live timer bar.
              </p>
            )}

            <div className="mt-3 space-y-2.5">
              {/* Live timer bar toggle */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-surface-inset)] px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[var(--text-primary)]">
                    Live timer notification bar
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Updates time left while a task runs
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={liveTimerNotification}
                  aria-label="Toggle live timer notification bar"
                  onClick={() =>
                    onChangeNotificationSettings({
                      liveTimerNotification: !liveTimerNotification,
                    })
                  }
                  className={`relative inline-flex h-[26px] w-[46px] shrink-0 items-center rounded-full transition-colors ${
                    liveTimerNotification ? 'bg-emerald-600' : 'bg-[var(--toggle-off)]'
                  }`}
                >
                  <span
                    className={`inline-block h-[22px] w-[22px] rounded-full bg-white shadow-sm transition-transform ${
                      liveTimerNotification ? 'translate-x-[22px]' : 'translate-x-[2px]'
                    }`}
                  />
                </button>
              </div>

              {/* Sound & vibration toggle */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--border)] bg-[var(--bg-surface-inset)] px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[var(--text-primary)]">
                    Chime &amp; vibration on finish
                  </p>
                  <p className="text-[11px] text-[var(--text-muted)]">
                    Gentle sound and vibration when time is up
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={soundAndVibration}
                  aria-label="Toggle chime and vibration on finish"
                  onClick={() =>
                    onChangeNotificationSettings({
                      soundAndVibration: !soundAndVibration,
                    })
                  }
                  className={`relative inline-flex h-[26px] w-[46px] shrink-0 items-center rounded-full transition-colors ${
                    soundAndVibration ? 'bg-emerald-600' : 'bg-[var(--toggle-off)]'
                  }`}
                >
                  <span
                    className={`inline-block h-[22px] w-[22px] rounded-full bg-white shadow-sm transition-transform ${
                      soundAndVibration ? 'translate-x-[22px]' : 'translate-x-[2px]'
                    }`}
                  />
                </button>
              </div>

              <button
                type="button"
                onClick={onTestAlert}
                className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
              >
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Test alert &amp; vibration</span>
              </button>
            </div>
          </div>

          {/* Quick Home Screen Shortcut (browser only) */}
          {hasInstallSection && (
            <div>
              {isInstallable ? (
                <button
                  type="button"
                  onClick={() => {
                    void install();
                  }}
                  className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent)]"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Quick home screen shortcut</span>
                </button>
              ) : isIOS ? (
                <div>
                  <button
                    type="button"
                    onClick={() => setShowIOSGuide((prev) => !prev)}
                    className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent)]"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{showIOSGuide ? 'Hide steps' : 'How to install on iPhone / iPad'}</span>
                  </button>
                  {showIOSGuide && (
                    <p className="anim-pop-in mt-2 rounded-lg bg-[var(--bg-surface-muted)] px-3 py-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                      Tap the <strong>Share</strong> button in Safari, then choose{' '}
                      <strong>Add to Home Screen</strong>.
                    </p>
                  )}
                </div>
              ) : null}
            </div>
          )}
        </div>

        <div className="flex shrink-0 justify-end border-t border-[var(--border)] bg-[var(--bg-surface)] px-5 py-3 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-lg bg-[var(--accent)] px-5 py-2 text-sm font-medium text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
