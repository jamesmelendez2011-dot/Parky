import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Check,
  Copy,
  Download,
  Smartphone,
  Volume2,
  X,
} from 'lucide-react';
import { countAndroidChecklistDone } from '../core/engine';
import { AndroidSetupChecklist } from '../core/types';
import { useAnimatedPresence } from '../hooks/useAnimatedPresence';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { RELEASES_LATEST_URL } from '../services/appUpdates';
import {
  isRunningAsStandaloneAndroidApk,
  NotificationSupportStatus,
} from '../services/notifications';
import { BrandLogo } from './BrandLogo';

type SetupStep = 1 | 2 | 3 | 4;
type InstallOption = 'apk' | 'shortcut';

interface AndroidSetupModalProps {
  isOpen: boolean;
  liveTimerNotification: boolean;
  soundAndVibration: boolean;
  notificationStatus: NotificationSupportStatus;
  checklist: AndroidSetupChecklist;
  onChangeNotificationSettings: (patch: {
    liveTimerNotification?: boolean;
    soundAndVibration?: boolean;
  }) => void;
  onUpdateChecklist: (patch: Partial<AndroidSetupChecklist>) => void;
  onRequestNotifications: () => void;
  onTestAlert: () => void;
  onClose: () => void;
}

const STEP_LABELS: Record<SetupStep, string> = {
  1: 'Choose app style',
  2: 'Alerts & test',
  3: 'Get your APK',
  4: 'Phone checklist',
};

const CHECKLIST_ITEMS: Array<{
  key: keyof AndroidSetupChecklist;
  title: string;
  detail: string;
}> = [
  {
    key: 'notificationsAllowed',
    title: 'Allow notifications & pop on screen',
    detail: 'Phone Settings → Apps → Parky → Notifications → turn on Allow and floating alerts.',
  },
  {
    key: 'batteryUnrestricted',
    title: 'Set battery to Unrestricted',
    detail: 'Phone Settings → Apps → Parky → Battery → Unrestricted so Android never freezes your timer.',
  },
  {
    key: 'soundAndVibrationChecked',
    title: 'Turn on sound & vibration',
    detail: 'Inside Parky’s notification categories, make sure Timer finished alerts play sound and vibrate.',
  },
  {
    key: 'homeScreenPlaced',
    title: 'Place Parky on your home screen',
    detail: 'Keep the Parky icon where your thumb reaches it for one-tap focus sessions.',
  },
];

export function AndroidSetupModal({
  isOpen,
  liveTimerNotification,
  soundAndVibration,
  notificationStatus,
  checklist,
  onChangeNotificationSettings,
  onUpdateChecklist,
  onRequestNotifications,
  onTestAlert,
  onClose,
}: AndroidSetupModalProps) {
  const [step, setStep] = useState<SetupStep>(1);
  const [selectedOption, setSelectedOption] = useState<InstallOption>('apk');
  const [copiedId, setCopiedId] = useState(false);
  const [testedFeedback, setTestedFeedback] = useState(false);
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const isNativeApk = isRunningAsStandaloneAndroidApk();

  useEffect(() => {
    if (!isOpen) return;
    setStep(1);
    setCopiedId(false);
    setTestedFeedback(false);
  }, [isOpen]);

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

  const progress = countAndroidChecklistDone(checklist);
  const allDone = progress.done === progress.total;

  const handleCopyBuildInfo = async () => {
    try {
      await navigator.clipboard.writeText(RELEASES_LATEST_URL);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 2200);
    } catch {
      setCopiedId(false);
    }
  };

  const handleRunTestAlert = () => {
    onTestAlert();
    setTestedFeedback(true);
    window.setTimeout(() => setTestedFeedback(false), 2800);
  };

  const goNext = () => {
    if (step < 4) {
      setStep((step + 1) as SetupStep);
    } else {
      onClose();
    }
  };

  const goBack = () => {
    if (step > 1) {
      setStep((step - 1) as SetupStep);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-end justify-center bg-black/50 backdrop-blur-[1px] sm:items-center sm:p-4 ${
        isExiting ? 'anim-backdrop-out' : 'anim-backdrop-in'
      }`}
      role="dialog"
      aria-modal="true"
      aria-labelledby="android-setup-title"
      data-testid="android-setup-modal"
    >
      <div className="fixed inset-0" onClick={onClose} aria-hidden="true" />

      <div
        className={`relative z-10 flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-[#E5E5E5] bg-white shadow-xl sm:rounded-2xl ${
          isExiting ? 'anim-sheet-out' : 'anim-sheet-in'
        }`}
      >
        {/* Header */}
        <div className="shrink-0 border-b border-[#E5E5E5] px-5 pb-3.5 pt-4 sm:px-6">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-[#707070] tabular-nums">
                <span>Step {step} of 4</span>
                <span aria-hidden="true">·</span>
                <span>{STEP_LABELS[step]}</span>
              </div>
              <h2
                id="android-setup-title"
                className="mt-1 text-base font-bold tracking-[-0.02em] text-[#111111] sm:text-lg"
              >
                {isNativeApk ? 'Android notifications setup' : 'Get Parky on Android'}
              </h2>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close Android setup guide"
              className="flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg text-[#707070] transition-colors hover:bg-[#F5F5F5] hover:text-[#111111]"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          {/* 4-segment step progress bar */}
          <div
            className="mt-3 grid grid-cols-4 gap-1.5"
            role="tablist"
            aria-label="Setup steps"
          >
            {([1, 2, 3, 4] as SetupStep[]).map((num) => {
              const isCurrent = step === num;
              const isPast = num < step;
              return (
                <button
                  key={num}
                  type="button"
                  role="tab"
                  aria-selected={isCurrent}
                  aria-label={`Step ${num}: ${STEP_LABELS[num]}`}
                  onClick={() => setStep(num)}
                  className="flex min-h-[18px] items-center py-1"
                >
                  <span
                    className={`block h-1.5 w-full rounded-full transition-colors ${
                      isCurrent
                        ? 'bg-[#111111]'
                        : isPast
                        ? 'bg-emerald-600'
                        : 'bg-[#E5E5E5]'
                    }`}
                  />
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Step Content */}
        <div className="flex-1 overflow-y-auto overscroll-contain px-5 py-5 sm:px-6">
          {step === 1 && (
            <div key="step-1" className="anim-pop-in space-y-4">
              <div className="flex items-center gap-3.5 pb-1">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-[#E5E5E5] bg-white p-1.5">
                  <BrandLogo variant="stacked" className="w-9" />
                </div>
                <p className="text-sm leading-relaxed text-[#525252]">
                  {isNativeApk
                    ? 'You are already running the standalone Parky Android app. Follow the next steps to tune your live timer bar and alerts.'
                    : 'Right now Parky opens inside Chrome. Choose how you want it to live on your Android phone.'}
                </p>
              </div>

              <div className="space-y-2.5" role="radiogroup" aria-label="Android app option">
                <button
                  type="button"
                  role="radio"
                  aria-checked={selectedOption === 'apk'}
                  onClick={() => setSelectedOption('apk')}
                  className={`w-full rounded-xl border p-4 text-left transition-colors ${
                    selectedOption === 'apk'
                      ? 'border-[#111111] bg-[#FAFAFA]'
                      : 'border-[#E5E5E5] bg-white hover:border-[#A3A3A3]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#111111]">
                        Independent Android app (APK)
                      </p>
                      <p className="mt-0.5 text-xs text-emerald-700 font-medium">
                        Recommended · Not connected to Chrome
                      </p>
                    </div>
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                        selectedOption === 'apk'
                          ? 'border-[#111111] bg-[#111111] text-white'
                          : 'border-[#D4D4D4] bg-white'
                      }`}
                    >
                      {selectedOption === 'apk' && <Check className="h-3 w-3" strokeWidth={3} />}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#525252]">
                    Installs as its own real app on your phone. Opens straight to Parky with no browser bars, its own notification shade timer, and exact finish alerts even if the screen is locked.
                  </p>
                </button>

                <button
                  type="button"
                  role="radio"
                  aria-checked={selectedOption === 'shortcut'}
                  onClick={() => setSelectedOption('shortcut')}
                  className={`w-full rounded-xl border p-4 text-left transition-colors ${
                    selectedOption === 'shortcut'
                      ? 'border-[#111111] bg-[#FAFAFA]'
                      : 'border-[#E5E5E5] bg-white hover:border-[#A3A3A3]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#111111]">
                        Quick home screen shortcut
                      </p>
                      <p className="mt-0.5 text-xs text-[#707070]">
                        Instant today · Still uses Chrome underneath
                      </p>
                    </div>
                    <span
                      aria-hidden="true"
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                        selectedOption === 'shortcut'
                          ? 'border-[#111111] bg-[#111111] text-white'
                          : 'border-[#D4D4D4] bg-white'
                      }`}
                    >
                      {selectedOption === 'shortcut' && <Check className="h-3 w-3" strokeWidth={3} />}
                    </span>
                  </div>
                  <p className="mt-2 text-xs leading-relaxed text-[#525252]">
                    Adds a full-screen Parky icon in two taps from Chrome so you can use it right away before downloading the standalone APK.
                  </p>
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div key="step-2" className="anim-pop-in space-y-4">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[#111111]">
                    Notification permission
                  </h3>
                  <span
                    className={`text-xs font-medium ${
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
                      ? 'Blocked'
                      : notificationStatus === 'unsupported'
                      ? 'Unavailable here'
                      : 'Not enabled yet'}
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#525252]">
                  Turn this on to see time remaining in your notification bar with Pause, +5m, and Finish buttons while using other apps.
                </p>

                {notificationStatus === 'default' && (
                  <button
                    type="button"
                    onClick={onRequestNotifications}
                    className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#111111] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#2A2A2A]"
                  >
                    <Bell className="h-4 w-4" aria-hidden="true" />
                    <span>Enable notifications</span>
                  </button>
                )}

                {notificationStatus === 'denied' && (
                  <p className="mt-3 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs leading-relaxed text-red-700">
                    Notifications are blocked right now. Tap the lock/settings icon next to the address bar (or Phone Settings → Apps → Parky → Notifications) and set it to Allow.
                  </p>
                )}
              </div>

              <div className="space-y-2.5 border-t border-[#E5E5E5] pt-4">
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E5E5E5] px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#111111]">
                      Live timer notification bar
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#707070]">
                      Keeps countdown visible while a task runs
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={liveTimerNotification}
                    aria-label="Toggle live timer notification bar in setup"
                    onClick={() =>
                      onChangeNotificationSettings({
                        liveTimerNotification: !liveTimerNotification,
                      })
                    }
                    className={`relative inline-flex h-[28px] w-[48px] shrink-0 items-center rounded-full transition-colors ${
                      liveTimerNotification ? 'bg-emerald-600' : 'bg-[#D4D4D4]'
                    }`}
                  >
                    <span
                      className={`inline-block h-[22px] w-[22px] rounded-full bg-white shadow-sm transition-transform ${
                        liveTimerNotification ? 'translate-x-[23px]' : 'translate-x-[3px]'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E5E5E5] px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#111111]">
                      Chime &amp; vibration on finish
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#707070]">
                      Plays a soft bell and vibrates when time ends
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={soundAndVibration}
                    aria-label="Toggle chime and vibration in setup"
                    onClick={() =>
                      onChangeNotificationSettings({
                        soundAndVibration: !soundAndVibration,
                      })
                    }
                    className={`relative inline-flex h-[28px] w-[48px] shrink-0 items-center rounded-full transition-colors ${
                      soundAndVibration ? 'bg-emerald-600' : 'bg-[#D4D4D4]'
                    }`}
                  >
                    <span
                      className={`inline-block h-[22px] w-[22px] rounded-full bg-white shadow-sm transition-transform ${
                        soundAndVibration ? 'translate-x-[23px]' : 'translate-x-[3px]'
                      }`}
                    />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleRunTestAlert}
                  className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-[#E5E5E5] bg-white px-4 py-2 text-xs font-semibold text-[#111111] transition-colors hover:border-[#111111]"
                >
                  {testedFeedback ? (
                    <>
                      <Check className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                      <span className="text-emerald-700">Test alert sent</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                      <span>Test alert &amp; vibration</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div key="step-3" className="anim-pop-in space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-[#111111]">
                  {selectedOption === 'shortcut'
                    ? 'Add Parky right now (quick option)'
                    : 'Download your independent Android APK'}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#525252]">
                  {selectedOption === 'shortcut'
                    ? 'This puts a full-screen Parky icon on your home screen right away. Switch back to step 1 anytime when you want the separate APK file.'
                    : 'Everything for building a real Android app is already inside Parky. Follow these 3 quick steps—no computer or coding needed.'}
                </p>
              </div>

              {selectedOption === 'apk' ? (
                <>
                  <ol className="divide-y divide-[#E5E5E5] rounded-xl border border-[#E5E5E5] bg-white">
                    <li className="flex gap-3 px-4 py-3.5">
                      <span className="font-mono text-xs font-semibold text-[#707070] tabular-nums pt-0.5">
                        01
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#111111]">
                          Connect Parky to GitHub
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-[#525252]">
                          Click the GitHub button in the AI Studio toolbar to send this project to your free GitHub account.
                        </p>
                      </div>
                    </li>
                    <li className="flex gap-3 px-4 py-3.5">
                      <span className="font-mono text-xs font-semibold text-[#707070] tabular-nums pt-0.5">
                        02
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#111111]">
                          GitHub builds &amp; publishes your latest release
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-[#525252]">
                          Wait about 2–3 minutes for <strong>Build Parky Android APK</strong> to turn green. It automatically puts <strong>Parky-Android.apk</strong> on your permanent <strong>Releases</strong> page.
                        </p>
                      </div>
                    </li>
                    <li className="flex gap-3 px-4 py-3.5">
                      <span className="font-mono text-xs font-semibold text-[#707070] tabular-nums pt-0.5">
                        03
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#111111]">
                          Share one link &amp; tap to install
                        </p>
                        <p className="mt-0.5 text-xs leading-relaxed text-[#525252]">
                          Anyone can open your Releases link, tap <strong>Parky-Android.apk</strong> (no unzip needed), and install it right onto their phone—never in Chrome.
                        </p>
                      </div>
                    </li>
                  </ol>

                  <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-4 py-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-[#707070]">
                        Permanent download link
                      </p>
                      <p className="truncate font-mono text-xs text-[#111111]">
                        {RELEASES_LATEST_URL.replace('https://', '')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        void handleCopyBuildInfo();
                      }}
                      className="inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-3 py-1.5 text-xs font-medium text-[#111111] transition-colors hover:border-[#111111] whitespace-nowrap"
                    >
                      {copiedId ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
                          <span className="text-emerald-700">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Copy link</span>
                        </>
                      )}
                    </button>
                  </div>

                  <p className="text-[11px] leading-relaxed text-[#707070]">
                    Optional alternative: PWABuilder can also wrap a published Parky URL into an Android package, though that version still uses Chrome underneath.
                  </p>
                </>
              ) : (
                <div className="space-y-3">
                  {isInstalled ? (
                    <div className="flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-xs font-medium text-emerald-800">
                      <Check className="h-4 w-4 text-emerald-600 shrink-0" aria-hidden="true" />
                      <span>Parky is already installed on this device.</span>
                    </div>
                  ) : isInstallable ? (
                    <button
                      type="button"
                      onClick={() => {
                        void install();
                      }}
                      className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#111111] px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#2A2A2A]"
                    >
                      <Download className="h-4 w-4" aria-hidden="true" />
                      <span>Install shortcut now</span>
                    </button>
                  ) : isIOS ? (
                    <p className="rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-4 py-3 text-xs leading-relaxed text-[#525252]">
                      Tap the <strong>Share</strong> button in Safari, then choose <strong>Add to Home Screen</strong>.
                    </p>
                  ) : (
                    <div className="rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-4 py-3.5 text-xs leading-relaxed text-[#525252]">
                      In Chrome on Android, tap the menu button (<strong>⋮</strong>) at the top right, then tap <strong>Add to Home screen</strong> or <strong>Install app</strong>.
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setSelectedOption('apk')}
                    className="inline-flex min-h-[40px] items-center gap-1.5 text-xs font-medium text-[#111111] underline underline-offset-2 hover:text-[#525252]"
                  >
                    <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Show me the standalone APK steps instead</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {step === 4 && (
            <div key="step-4" className="anim-pop-in space-y-4">
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#111111]">
                  Final Android phone checklist
                </h3>
                <span
                  data-testid="android-checklist-count"
                  className={`font-mono text-xs font-semibold tabular-nums ${
                    allDone ? 'text-emerald-700' : 'text-[#707070]'
                  }`}
                >
                  {progress.done} of {progress.total} done
                </span>
              </div>
              <p className="text-xs leading-relaxed text-[#525252]">
                Tap each row after checking it on your phone so your live timer bar and finish vibration work reliably every day.
              </p>

              <ul className="divide-y divide-[#E5E5E5] overflow-hidden rounded-xl border border-[#E5E5E5] bg-white">
                {CHECKLIST_ITEMS.map((item) => {
                  const checked = checklist[item.key];
                  return (
                    <li key={item.key}>
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        onClick={() =>
                          onUpdateChecklist({ [item.key]: !checked })
                        }
                        className={`flex min-h-[60px] w-full items-start gap-3 px-4 py-3.5 text-left transition-colors ${
                          checked
                            ? 'bg-emerald-50/70 hover:bg-emerald-100/60'
                            : 'hover:bg-[#FAFAFA]'
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors ${
                            checked
                              ? 'border-emerald-600 bg-emerald-600 text-white'
                              : 'border-[#C4C4C4] bg-white'
                          }`}
                        >
                          {checked && <Check className="h-3 w-3" strokeWidth={3} />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p
                            className={`text-xs font-semibold ${
                              checked
                                ? 'text-emerald-950 line-through decoration-emerald-600/55'
                                : 'text-[#111111]'
                            }`}
                          >
                            {item.title}
                          </p>
                          <p
                            className={`mt-0.5 text-[11px] leading-relaxed ${
                              checked ? 'text-emerald-800/80' : 'text-[#707070]'
                            }`}
                          >
                            {item.detail}
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>

              {allDone && (
                <div
                  role="status"
                  className="anim-pop-in flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800"
                >
                  <Check className="h-4 w-4 shrink-0 text-emerald-600" strokeWidth={2.5} aria-hidden="true" />
                  <span>You’re all set. Parky is ready to focus with you anytime.</span>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Fixed Thumb-Zone Navigation Footer */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-[#E5E5E5] bg-white px-5 py-3 sm:px-6">
          {step > 1 ? (
            <button
              type="button"
              onClick={goBack}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#E5E5E5] bg-white px-4 py-2 text-sm font-medium text-[#111111] transition-colors hover:border-[#111111] whitespace-nowrap"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              <span>Back</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm font-medium text-[#707070] transition-colors hover:bg-[#F5F5F5] hover:text-[#111111] whitespace-nowrap"
            >
              Close
            </button>
          )}

          <button
            type="button"
            onClick={goNext}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg bg-[#111111] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#2A2A2A] active:scale-[0.98] whitespace-nowrap"
          >
            <span>{step === 4 ? 'Done' : 'Next'}</span>
            {step < 4 && <ArrowRight className="h-4 w-4" aria-hidden="true" />}
          </button>
        </div>
      </div>
    </div>
  );
}
