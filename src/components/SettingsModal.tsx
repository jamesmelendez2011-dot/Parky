import { useEffect, useState } from 'react';
import {
  Bell,
  Check,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  RefreshCw,
  Smartphone,
  Volume2,
  X,
} from 'lucide-react';
import { countAndroidChecklistDone } from '../core/engine';
import { formatDuration } from '../core/time';
import { AndroidSetupChecklist, StartCountdownSeconds } from '../core/types';
import { usePWAInstall } from '../hooks/usePWAInstall';
import {
  APP_VERSION,
  checkForLatestRelease,
  RELEASES_LATEST_URL,
  UpdateCheckResult,
} from '../services/appUpdates';
import { NotificationSupportStatus } from '../services/notifications';
import { DurationWheelPicker } from './DurationWheelPicker';
import { useAnimatedPresence } from '../hooks/useAnimatedPresence';

interface SettingsModalProps {
  isOpen: boolean;
  startCountdownSeconds: StartCountdownSeconds;
  dailyGoalSeconds: number;
  liveTimerNotification: boolean;
  soundAndVibration: boolean;
  notificationStatus: NotificationSupportStatus;
  androidChecklist: AndroidSetupChecklist;
  onChangeStartCountdown: (seconds: StartCountdownSeconds) => void;
  onChangeDailyGoal: (seconds: number) => void;
  onChangeNotificationSettings: (patch: {
    liveTimerNotification?: boolean;
    soundAndVibration?: boolean;
  }) => void;
  onRequestNotifications: () => void;
  onTestAlert: () => void;
  onOpenAndroidSetup: () => void;
  onClose: () => void;
}

const COUNTDOWN_OPTIONS: StartCountdownSeconds[] = [3, 5];
const GOAL_PRESETS = [30 * 60, 60 * 60, 2 * 3600, 4 * 3600];

export function SettingsModal({
  isOpen,
  startCountdownSeconds,
  dailyGoalSeconds,
  liveTimerNotification,
  soundAndVibration,
  notificationStatus,
  androidChecklist,
  onChangeStartCountdown,
  onChangeDailyGoal,
  onChangeNotificationSettings,
  onRequestNotifications,
  onTestAlert,
  onOpenAndroidSetup,
  onClose,
}: SettingsModalProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [isCheckingUpdate, setIsCheckingUpdate] = useState(false);
  const [updateResult, setUpdateResult] = useState<UpdateCheckResult | null>(null);
  const [copiedDownloadLink, setCopiedDownloadLink] = useState(false);
  const setupProgress = countAndroidChecklistDone(androidChecklist);
  const setupComplete = setupProgress.done === setupProgress.total;

  const handleCheckUpdate = async () => {
    setIsCheckingUpdate(true);
    const result = await checkForLatestRelease();
    setUpdateResult(result);
    setIsCheckingUpdate(false);
  };

  const handleCopyDownloadLink = async () => {
    try {
      await navigator.clipboard.writeText(RELEASES_LATEST_URL);
      setCopiedDownloadLink(true);
      window.setTimeout(() => setCopiedDownloadLink(false), 2200);
    } catch {
      setCopiedDownloadLink(false);
    }
  };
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

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[1px] sm:items-center sm:p-4 ${
        isExiting ? 'anim-backdrop-out' : 'anim-backdrop-in'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />
      <div
        className={`relative z-10 flex max-h-[90dvh] w-full max-w-md flex-col overflow-hidden rounded-t-2xl border border-[#E5E5E5] bg-white shadow-xl sm:rounded-2xl ${
          isExiting ? 'anim-sheet-out' : 'anim-sheet-in'
        }`}
      >
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-[#E5E5E5] px-5 py-3.5 sm:px-6">
          <h2
            id="settings-modal-title"
            className="text-base font-bold tracking-[-0.02em] text-[#111111] sm:text-lg"
          >
            Settings
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#707070] transition-colors hover:bg-[#F5F5F5] hover:text-[#111111]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-4 sm:px-6">
          {/* Daily Focus Goal */}
          <div className="border-b border-[#E5E5E5] pb-5">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-medium text-[#111111]">
                Daily focus goal
              </h3>
              <span
                data-testid="settings-daily-goal-label"
                className="font-mono text-xs font-semibold tabular-nums text-[#525252]"
              >
                {formatDuration(dailyGoalSeconds)}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#707070]">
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
                        ? 'border-[#111111] bg-[#111111] text-white'
                        : 'border-[#E5E5E5] bg-white text-[#111111] hover:bg-[#F5F5F5]'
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
                theme="light"
                onChange={(nextSecs) => {
                  if (nextSecs >= 60) {
                    onChangeDailyGoal(nextSecs);
                  }
                }}
              />
            </div>
          </div>

          {/* Start Countdown */}
          <div className="border-b border-[#E5E5E5] pb-5">
            <h3 className="text-sm font-medium text-[#111111]">
              Start countdown
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[#707070]">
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
                        ? 'border-[#111111] bg-[#111111] text-white'
                        : 'border-[#E5E5E5] bg-white text-[#111111] hover:bg-[#F5F5F5]'
                    }`}
                  >
                    {sec} seconds
                  </button>
                );
              })}
            </div>
          </div>

          {/* Notifications & Alerts */}
          <div className={isInstalled ? '' : 'border-b border-[#E5E5E5] pb-5'}>
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-medium text-[#111111]">
                Timer notifications
              </h3>
              <span
                className={`text-[11px] font-medium ${
                  notificationStatus === 'granted'
                    ? 'text-emerald-700'
                    : notificationStatus === 'denied'
                    ? 'text-red-600'
                    : 'text-[#707070]'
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
            <p className="mt-1 text-xs leading-relaxed text-[#707070]">
              See time left with Pause, +5m, and Finish controls from your notification bar without returning to the tab.
            </p>

            {notificationStatus === 'default' && (
              <button
                type="button"
                onClick={onRequestNotifications}
                className="mt-3 inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg bg-[#111111] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#2A2A2A]"
              >
                <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Enable notification bar</span>
              </button>
            )}

            {notificationStatus === 'denied' && (
              <p className="mt-2.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] leading-relaxed text-red-700">
                Notifications are blocked for this site. Open your browser site settings and allow Notifications to show the live timer bar.
              </p>
            )}

            <div className="mt-3 space-y-2.5">
              {/* Live timer bar toggle */}
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E5E5E5] px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#111111]">
                    Live timer notification bar
                  </p>
                  <p className="text-[11px] text-[#707070]">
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
                    liveTimerNotification ? 'bg-emerald-600' : 'bg-[#D4D4D4]'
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
              <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E5E5E5] px-3.5 py-2.5">
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#111111]">
                    Chime &amp; vibration on finish
                  </p>
                  <p className="text-[11px] text-[#707070]">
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
                    soundAndVibration ? 'bg-emerald-600' : 'bg-[#D4D4D4]'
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
                className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs font-medium text-[#525252] transition-colors hover:border-[#111111] hover:text-[#111111]"
              >
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Test alert &amp; vibration</span>
              </button>
            </div>
          </div>

          {/* Standalone Android App (APK) Guided Setup */}
          <div>
            <button
              type="button"
              onClick={onOpenAndroidSetup}
              data-testid="open-android-setup-btn"
              className="flex min-h-[60px] w-full items-center justify-between gap-3 rounded-xl border border-[#111111]/15 bg-[#FAFAFA] px-4 py-3 text-left transition-colors hover:border-[#111111] hover:bg-white"
            >
              <div className="flex min-w-0 items-center gap-3">
                <span
                  aria-hidden="true"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#111111] text-white"
                >
                  <Smartphone className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-[#111111]">
                    Get Android app (APK) &amp; setup guide
                  </p>
                  <p
                    className={`mt-0.5 text-[11px] tabular-nums ${
                      setupComplete ? 'font-medium text-emerald-700' : 'text-[#707070]'
                    }`}
                  >
                    {setupComplete
                      ? 'All 4 setup steps complete'
                      : `Step-by-step guide · ${setupProgress.done} of ${setupProgress.total} done`}
                  </p>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-[#707070]" aria-hidden="true" />
            </button>

            {!isInstalled && (
              <div className="mt-3">
                {isInstallable ? (
                  <button
                    type="button"
                    onClick={() => {
                      void install();
                    }}
                    className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-[#E5E5E5] bg-white px-4 py-2 text-xs font-medium text-[#111111] transition-colors hover:border-[#111111]"
                  >
                    <Download className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Quick home screen shortcut</span>
                  </button>
                ) : isIOS ? (
                  <div>
                    <button
                      type="button"
                      onClick={() => setShowIOSGuide((prev) => !prev)}
                      className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-lg border border-[#E5E5E5] bg-white px-4 py-2 text-xs font-medium text-[#111111] transition-colors hover:border-[#111111]"
                    >
                      <Download className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{showIOSGuide ? 'Hide steps' : 'How to install on iPhone / iPad'}</span>
                    </button>
                    {showIOSGuide && (
                      <p className="anim-pop-in mt-2 rounded-lg bg-[#F5F5F5] px-3 py-2 text-[11px] leading-relaxed text-[#525252]">
                        Tap the <strong>Share</strong> button in Safari, then choose{' '}
                        <strong>Add to Home Screen</strong>.
                      </p>
                    )}
                  </div>
                ) : null}
              </div>
            )}
          </div>

          {/* App Updates & Shareable Download Link */}
          <div className="border-t border-[#E5E5E5] pt-5">
            <div className="flex items-baseline justify-between gap-2">
              <h3 className="text-sm font-medium text-[#111111]">
                App updates
              </h3>
              <span
                data-testid="settings-app-version"
                className="font-mono text-xs font-medium tabular-nums text-[#707070]"
              >
                v{APP_VERSION}
              </span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#707070]">
              Share one permanent download link or check whether a newer Android APK is ready.
            </p>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  void handleCheckUpdate();
                }}
                disabled={isCheckingUpdate}
                data-testid="check-updates-btn"
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-xs font-medium text-[#111111] transition-colors hover:border-[#111111] disabled:opacity-60"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isCheckingUpdate ? 'animate-spin' : ''}`}
                  aria-hidden="true"
                />
                <span>{isCheckingUpdate ? 'Checking…' : 'Check updates'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  void handleCopyDownloadLink();
                }}
                data-testid="copy-release-link-btn"
                className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-xs font-medium text-[#111111] transition-colors hover:border-[#111111]"
              >
                {copiedDownloadLink ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                    <span className="text-emerald-700">Link copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy APK link</span>
                  </>
                )}
              </button>
            </div>

            {updateResult?.status === 'up_to_date' && (
              <p className="anim-pop-in mt-2.5 flex items-center gap-1.5 text-xs font-medium text-emerald-700">
                <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>You have the latest version (v{updateResult.latestVersion}).</span>
              </p>
            )}

            {updateResult?.status === 'update_available' && (
              <div className="anim-pop-in mt-2.5 flex items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5">
                <p className="text-xs font-medium text-emerald-900">
                  New version <strong>v{updateResult.latestVersion}</strong> is ready.
                </p>
                <a
                  href={updateResult.apkDownloadUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg bg-[#111111] px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#2A2A2A]"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Download</span>
                </a>
              </div>
            )}

            {updateResult?.status === 'not_published' && (
              <p className="anim-pop-in mt-2.5 text-xs leading-relaxed text-[#707070]">
                No public release is published yet. Once you sync this update to GitHub, the newest build will publish automatically.
              </p>
            )}

            {updateResult?.status === 'unavailable' && (
              <div className="anim-pop-in mt-2.5 flex items-center justify-between gap-2 text-xs text-[#707070]">
                <span>
                  {updateResult.reason === 'network'
                    ? 'Could not check right now (check your connection).'
                    : 'Repo may be private or busy. Open Releases to check manually.'}
                </span>
                <a
                  href={updateResult.releaseUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 font-medium text-[#111111] underline underline-offset-2"
                >
                  <span>Open</span>
                  <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              </div>
            )}
          </div>
        </div>

        <div className="flex shrink-0 justify-end border-t border-[#E5E5E5] bg-white px-5 py-3 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] rounded-lg bg-[#111111] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#2A2A2A]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
