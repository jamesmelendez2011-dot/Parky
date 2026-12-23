import { triggerCompletionFeedback } from './alerts';
import {
  cancelNativeFinishAlarm,
  cancelNativeLiveTimer,
  ensureNativeNotificationSetup,
  getNativeNotificationStatus,
  isNativeAndroidApp,
  requestNativeNotificationPermission,
  scheduleNativeFinishAlarm,
  showNativeExpiredAlertNow,
  showNativeLiveTimer,
  subscribeNativeNotificationActions,
  triggerNativeHapticFeedback,
} from './nativeNotifications';

export type NotificationSupportStatus = 'granted' | 'denied' | 'default' | 'unsupported';

export type NotificationActionType = 'pause' | 'resume' | 'extend5' | 'finish' | 'open';

export interface NotificationActionEvent {
  action: NotificationActionType;
  taskId: string;
  sessionId: string;
}

export interface LiveTimerNotificationPayload {
  taskId: string;
  sessionId: string;
  taskTitle: string;
  remainingText: string;
  metaText: string;
  status: 'running' | 'paused';
  /** Target wall-clock expiration timestamp (ms) so native Android schedules an exact background alarm */
  expiresAtMs?: number;
}

const LIVE_TIMER_TAG = 'parky-live-timer';
const EXPIRED_TAG = 'parky-timer-expired';

let swRegistrationPromise: Promise<ServiceWorkerRegistration | null> | null = null;
let lastLiveSignature = '';
let lastLiveSentAtMs = 0;
let lastNativeLiveKey = '';
let lastScheduledAlarmKey = '';

function formatEndClock(expiresAtMs: number): string {
  try {
    return new Date(expiresAtMs).toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function isRunningAsStandaloneAndroidApk(): boolean {
  return isNativeAndroidApp();
}

export function getNotificationStatus(): NotificationSupportStatus {
  if (isNativeAndroidApp()) {
    // Synchronous fallback; App refreshes asynchronously via refreshNotificationStatus()
    return 'default';
  }
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export async function refreshNotificationStatus(): Promise<NotificationSupportStatus> {
  if (isNativeAndroidApp()) {
    return await getNativeNotificationStatus();
  }
  return getNotificationStatus();
}

export function isServiceWorkerSupported(): boolean {
  return typeof window !== 'undefined' && 'serviceWorker' in navigator;
}

export function registerParkyServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (isNativeAndroidApp()) {
    void ensureNativeNotificationSetup();
    return Promise.resolve(null);
  }
  if (!isServiceWorkerSupported()) {
    return Promise.resolve(null);
  }
  if (!swRegistrationPromise) {
    swRegistrationPromise = navigator.serviceWorker
      .register('/sw.js', { scope: '/' })
      .then((reg) => {
        reg.update().catch(() => {});
        return reg;
      })
      .catch(() => null);
  }
  return swRegistrationPromise;
}

async function getReadyRegistration(): Promise<ServiceWorkerRegistration | null> {
  if (!isServiceWorkerSupported()) return null;
  try {
    const reg = await registerParkyServiceWorker();
    if (!reg) return null;
    if (reg.active) return reg;
    return await navigator.serviceWorker.ready;
  } catch {
    return null;
  }
}

export function subscribeNotificationActions(
  handler: (event: NotificationActionEvent) => void
): () => void {
  if (isNativeAndroidApp()) {
    return subscribeNativeNotificationActions(handler);
  }
  if (!isServiceWorkerSupported()) {
    return () => {};
  }
  const listener = (event: MessageEvent) => {
    const data = event.data;
    if (data && data.type === 'NOTIFICATION_ACTION' && typeof data.action === 'string') {
      handler({
        action: data.action as NotificationActionType,
        taskId: typeof data.taskId === 'string' ? data.taskId : '',
        sessionId: typeof data.sessionId === 'string' ? data.sessionId : '',
      });
    }
  };
  navigator.serviceWorker.addEventListener('message', listener);
  return () => navigator.serviceWorker.removeEventListener('message', listener);
}

export async function requestNotificationPermissionOnce(): Promise<NotificationSupportStatus> {
  if (isNativeAndroidApp()) {
    return await requestNativeNotificationPermission();
  }
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  void registerParkyServiceWorker();

  if (Notification.permission === 'granted' || Notification.permission === 'denied') {
    return Notification.permission;
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

/**
 * Dual-mode live timer notification bar:
 * - Inside standalone Android APK: ongoing Capacitor local notification + exact scheduled finish alarm.
 * - Inside browser / PWA: silent Service Worker notification with Pause / Resume / +5m / Finish controls.
 */
export function updateLiveTimerNotification(
  payload: LiveTimerNotificationPayload,
  options?: { force?: boolean }
): void {
  const title =
    payload.status === 'paused'
      ? `Paused · ${payload.remainingText}`
      : `${payload.remainingText} remaining`;

  const signature = `${payload.sessionId}|${payload.status}|${payload.remainingText}|${payload.taskTitle}|${payload.metaText}`;
  const now = Date.now();
  if (!options?.force && signature === lastLiveSignature) {
    return;
  }
  if (!options?.force && payload.status === 'running' && now - lastLiveSentAtMs < 950) {
    return;
  }

  lastLiveSignature = signature;
  lastLiveSentAtMs = now;

  // Native Android APK: Capacitor's schedule() dismisses & re-posts the notification every call.
  // Never re-post every second! Post ONCE on start, pause, resume, +5m, or task switch,
  // using the silent IMPORTANCE_LOW channel and showing the finish wall-clock time.
  if (isNativeAndroidApp()) {
    const expiresSecond =
      payload.status === 'running' && payload.expiresAtMs
        ? Math.round(payload.expiresAtMs / 1000)
        : 0;
    const nativeKey = `${payload.sessionId}|${payload.status}|${payload.taskTitle}|${expiresSecond}`;

    if (options?.force || nativeKey !== lastNativeLiveKey) {
      lastNativeLiveKey = nativeKey;
      const endTimeText =
        payload.status === 'running' && payload.expiresAtMs
          ? formatEndClock(payload.expiresAtMs)
          : '';
      const nativeTitle =
        payload.status === 'paused'
          ? `Paused · ${payload.remainingText} left`
          : endTimeText
          ? `Focus · ends ${endTimeText}`
          : 'Focus session running';
      const nativeBody =
        payload.status === 'paused'
          ? `${payload.taskTitle} · Tap Resume to continue`
          : `${payload.taskTitle} · Use Pause, +5m, or Finish below`;

      void showNativeLiveTimer({
        title: nativeTitle,
        body: nativeBody,
        taskId: payload.taskId,
        sessionId: payload.sessionId,
        status: payload.status,
      });
    }

    if (payload.status === 'running' && payload.expiresAtMs) {
      const alarmKey = `${payload.sessionId}|${expiresSecond}`;
      if (alarmKey !== lastScheduledAlarmKey) {
        lastScheduledAlarmKey = alarmKey;
        void scheduleNativeFinishAlarm({
          fireAtMs: payload.expiresAtMs,
          taskTitle: payload.taskTitle,
          taskId: payload.taskId,
          sessionId: payload.sessionId,
        });
      }
    } else if (payload.status === 'paused') {
      lastScheduledAlarmKey = '';
      void cancelNativeFinishAlarm();
    }
    return;
  }

  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  void getReadyRegistration().then((reg) => {
    if (!reg) return;
    if (reg.active) {
      reg.active.postMessage({
        type: 'SHOW_LIVE_TIMER',
        payload: {
          title,
          taskId: payload.taskId,
          sessionId: payload.sessionId,
          taskTitle: payload.taskTitle,
          metaText: payload.metaText,
          status: payload.status,
        },
      });
      return;
    }
    reg
      .showNotification(title, {
        body: payload.metaText ? `${payload.taskTitle} · ${payload.metaText}` : payload.taskTitle,
        icon: '/pwa-192x192.png',
        badge: '/badge-96x96.png',
        tag: LIVE_TIMER_TAG,
        silent: true,
        requireInteraction: payload.status === 'running',
      })
      .catch(() => {});
  });
}

export function clearLiveTimerNotification(): void {
  lastLiveSignature = '';
  lastLiveSentAtMs = 0;
  lastNativeLiveKey = '';
  lastScheduledAlarmKey = '';

  if (isNativeAndroidApp()) {
    void cancelNativeLiveTimer();
    void cancelNativeFinishAlarm();
    return;
  }
  if (!isServiceWorkerSupported()) return;

  void getReadyRegistration().then((reg) => {
    if (!reg) return;
    if (reg.active) {
      reg.active.postMessage({ type: 'CLEAR_LIVE_TIMER' });
      return;
    }
    reg
      .getNotifications({ tag: LIVE_TIMER_TAG })
      .then((list) => list.forEach((n) => n.close()))
      .catch(() => {});
  });
}

export function clearExpiredNotification(): void {
  lastScheduledAlarmKey = '';
  if (isNativeAndroidApp()) {
    void cancelNativeFinishAlarm();
    return;
  }
  if (!isServiceWorkerSupported()) return;
  void getReadyRegistration().then((reg) => {
    if (!reg) return;
    if (reg.active) {
      reg.active.postMessage({ type: 'CLEAR_EXPIRED_ALERT' });
      return;
    }
    reg
      .getNotifications({ tag: EXPIRED_TAG })
      .then((list) => list.forEach((n) => n.close()))
      .catch(() => {});
  });
}

export function sendExpirationNotification(
  taskTitle: string,
  options?: {
    taskId?: string;
    sessionId?: string;
    soundAndVibration?: boolean;
  }
): void {
  const withFeedback = options?.soundAndVibration !== false;
  if (withFeedback) {
    triggerCompletionFeedback();
  }

  lastLiveSignature = '';
  lastLiveSentAtMs = 0;
  lastNativeLiveKey = '';
  lastScheduledAlarmKey = '';

  if (isNativeAndroidApp()) {
    void showNativeExpiredAlertNow({
      taskTitle,
      taskId: options?.taskId ?? '',
      sessionId: options?.sessionId ?? '',
      vibrate: withFeedback,
    });
    return;
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return;
  }
  if (Notification.permission !== 'granted') {
    return;
  }

  void getReadyRegistration().then((reg) => {
    if (reg?.active) {
      reg.active.postMessage({
        type: 'SHOW_EXPIRED_ALERT',
        payload: {
          taskTitle,
          taskId: options?.taskId ?? '',
          sessionId: options?.sessionId ?? '',
          vibrate: withFeedback,
        },
      });
      return;
    }

    if (reg) {
      reg
        .showNotification('Time is up — Parky', {
          body: `Allocated time ended for "${taskTitle}". Finish or add more time.`,
          icon: '/pwa-192x192.png',
          badge: '/badge-96x96.png',
          tag: EXPIRED_TAG,
          requireInteraction: true,
        })
        .catch(() => {});
      return;
    }

    try {
      new Notification('Time is up — Parky', {
        body: `Allocated time ended for "${taskTitle}". Finish or add more time.`,
        icon: '/pwa-192x192.png',
        tag: EXPIRED_TAG,
        requireInteraction: true,
      });
    } catch {
      // Delivery is best-effort on browsers that restrict constructor notifications
    }
  });
}

export function sendTestNotification(soundAndVibration: boolean): void {
  if (soundAndVibration) {
    triggerCompletionFeedback();
    if (isNativeAndroidApp()) {
      void triggerNativeHapticFeedback();
    }
  }

  if (isNativeAndroidApp()) {
    void showNativeLiveTimer({
      title: 'Focus · ends soon (preview)',
      body: 'Quiet live bar — no sound or buzzing while you focus',
      taskId: '',
      sessionId: 'preview',
      status: 'running',
      ongoing: false,
    });
    return;
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return;
  }
  if (Notification.permission !== 'granted') {
    return;
  }
  void getReadyRegistration().then((reg) => {
    if (reg?.active) {
      reg.active.postMessage({
        type: 'SHOW_LIVE_TIMER',
        payload: {
          title: '24:59 remaining',
          taskTitle: 'Parky live timer preview',
          metaText: 'Tap Pause, +5m, or Finish anytime',
          status: 'running',
        },
      });
      return;
    }
    try {
      new Notification('24:59 remaining', {
        body: 'Parky live timer preview · Tap to return anytime.',
        icon: '/pwa-192x192.png',
        tag: LIVE_TIMER_TAG,
      });
    } catch {
      // Ignore unsupported constructor notifications
    }
  });
}
