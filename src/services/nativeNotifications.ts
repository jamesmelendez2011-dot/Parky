import { Capacitor } from '@capacitor/core';
import { Haptics, NotificationType } from '@capacitor/haptics';
import { LocalNotifications } from '@capacitor/local-notifications';

export const NATIVE_LIVE_ID = 1001;
export const NATIVE_EXPIRED_ID = 1002;

const LEGACY_LIVE_CHANNEL_ID = 'parky-live-timer';
const LIVE_CHANNEL_ID = 'parky-live-timer-silent';
const EXPIRED_CHANNEL_ID = 'parky-timer-finished';

const ACTION_TYPE_RUNNING = 'parky-running';
const ACTION_TYPE_PAUSED = 'parky-paused';
const ACTION_TYPE_EXPIRED = 'parky-expired';

export type NativeNotificationAction = 'pause' | 'resume' | 'extend5' | 'finish' | 'open';

export interface NativeActionEvent {
  action: NativeNotificationAction;
  taskId: string;
  sessionId: string;
}

let initialized = false;
let initPromise: Promise<void> | null = null;

export function isNativeAndroidApp(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export async function ensureNativeNotificationSetup(): Promise<void> {
  if (!isNativeAndroidApp()) return;
  if (initialized) return;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      // Remove the old importance-3 channel so phones upgrading in place stop buzzing/popping
      try {
        await LocalNotifications.deleteChannel({ id: LEGACY_LIVE_CHANNEL_ID });
      } catch {
        // Channel may not exist on fresh installs
      }

      await LocalNotifications.createChannel({
        id: LIVE_CHANNEL_ID,
        name: 'Live focus timer (silent)',
        description: 'Quietly shows your active focus session and Pause / +5m / Finish controls with no sound or vibration.',
        importance: 2, // IMPORTANCE_LOW: guaranteed silent, no vibration, no heads-up popup
        visibility: 1,
        vibration: false,
        lights: false,
      });

      await LocalNotifications.createChannel({
        id: EXPIRED_CHANNEL_ID,
        name: 'Timer finished alerts',
        description: 'Alerts you with sound and vibration when a focus timer ends.',
        importance: 5,
        visibility: 1,
        vibration: true,
        lights: true,
      });

      await LocalNotifications.registerActionTypes({
        types: [
          {
            id: ACTION_TYPE_RUNNING,
            actions: [
              { id: 'pause', title: 'Pause' },
              { id: 'extend5', title: '+5m' },
              { id: 'finish', title: 'Finish' },
            ],
          },
          {
            id: ACTION_TYPE_PAUSED,
            actions: [
              { id: 'resume', title: 'Resume' },
              { id: 'finish', title: 'Finish' },
            ],
          },
          {
            id: ACTION_TYPE_EXPIRED,
            actions: [
              { id: 'extend5', title: '+5m' },
              { id: 'finish', title: 'Finish' },
            ],
          },
        ],
      });

      initialized = true;
    } catch {
      // Allow retry on next interaction
    } finally {
      initPromise = null;
    }
  })();

  return initPromise;
}

export async function getNativeNotificationStatus(): Promise<'granted' | 'denied' | 'default'> {
  if (!isNativeAndroidApp()) return 'default';
  try {
    const res = await LocalNotifications.checkPermissions();
    if (res.display === 'granted') return 'granted';
    if (res.display === 'denied') return 'denied';
    return 'default';
  } catch {
    return 'default';
  }
}

export async function requestNativeNotificationPermission(): Promise<'granted' | 'denied' | 'default'> {
  if (!isNativeAndroidApp()) return 'default';
  await ensureNativeNotificationSetup();
  try {
    const res = await LocalNotifications.requestPermissions();
    if (res.display === 'granted') return 'granted';
    if (res.display === 'denied') return 'denied';
    return 'default';
  } catch {
    return 'default';
  }
}

export async function triggerNativeHapticFeedback(): Promise<void> {
  if (!isNativeAndroidApp()) return;
  try {
    await Haptics.notification({ type: NotificationType.Success });
  } catch {
    // Fallback to navigator.vibrate happens inside alerts.ts
  }
}

export async function showNativeLiveTimer(params: {
  title: string;
  body: string;
  taskId: string;
  sessionId: string;
  status: 'running' | 'paused';
  ongoing?: boolean;
}): Promise<void> {
  if (!isNativeAndroidApp()) return;
  await ensureNativeNotificationSetup();
  try {
    await LocalNotifications.schedule({
      notifications: [
        {
          id: NATIVE_LIVE_ID,
          title: params.title,
          body: params.body,
          channelId: LIVE_CHANNEL_ID,
          ongoing: params.ongoing ?? params.status === 'running',
          autoCancel: false,
          foreground: false,
          isExactNotification: false,
          smallIcon: 'ic_stat_parky',
          iconColor: '#111111',
          actionTypeId:
            params.status === 'paused' ? ACTION_TYPE_PAUSED : ACTION_TYPE_RUNNING,
          extra: {
            type: 'live-timer',
            taskId: params.taskId,
            sessionId: params.sessionId,
          },
        },
      ],
    });
  } catch {
    // Best-effort delivery
  }
}

export async function scheduleNativeFinishAlarm(params: {
  fireAtMs: number;
  taskTitle: string;
  taskId: string;
  sessionId: string;
}): Promise<void> {
  if (!isNativeAndroidApp()) return;
  if (params.fireAtMs <= Date.now()) return;
  await ensureNativeNotificationSetup();
  try {
    await LocalNotifications.cancel({ notifications: [{ id: NATIVE_EXPIRED_ID }] });
    await LocalNotifications.schedule({
      notifications: [
        {
          id: NATIVE_EXPIRED_ID,
          title: 'Time is up — Parky',
          body: `Allocated time ended for "${params.taskTitle}". Finish or add more time.`,
          channelId: EXPIRED_CHANNEL_ID,
          smallIcon: 'ic_stat_parky',
          iconColor: '#111111',
          actionTypeId: ACTION_TYPE_EXPIRED,
          schedule: {
            at: new Date(params.fireAtMs),
            allowWhileIdle: true,
          },
          extra: {
            type: 'expired',
            taskId: params.taskId,
            sessionId: params.sessionId,
          },
        },
      ],
    });
  } catch {
    // Best-effort scheduling
  }
}

export async function cancelNativeLiveTimer(): Promise<void> {
  if (!isNativeAndroidApp()) return;
  try {
    await LocalNotifications.cancel({ notifications: [{ id: NATIVE_LIVE_ID }] });
  } catch {
    // Ignore
  }
}

export async function cancelNativeFinishAlarm(): Promise<void> {
  if (!isNativeAndroidApp()) return;
  try {
    await LocalNotifications.cancel({ notifications: [{ id: NATIVE_EXPIRED_ID }] });
  } catch {
    // Ignore
  }
}

export async function showNativeExpiredAlertNow(params: {
  taskTitle: string;
  taskId: string;
  sessionId: string;
  vibrate: boolean;
}): Promise<void> {
  if (!isNativeAndroidApp()) return;
  await ensureNativeNotificationSetup();
  if (params.vibrate) {
    void triggerNativeHapticFeedback();
  }
  try {
    await LocalNotifications.cancel({ notifications: [{ id: NATIVE_LIVE_ID }] });
    await LocalNotifications.schedule({
      notifications: [
        {
          id: NATIVE_EXPIRED_ID,
          title: 'Time is up — Parky',
          body: `Allocated time ended for "${params.taskTitle}". Finish or add more time.`,
          channelId: EXPIRED_CHANNEL_ID,
          isExactNotification: false,
          smallIcon: 'ic_stat_parky',
          iconColor: '#111111',
          actionTypeId: ACTION_TYPE_EXPIRED,
          extra: {
            type: 'expired',
            taskId: params.taskId,
            sessionId: params.sessionId,
          },
        },
      ],
    });
  } catch {
    // Best-effort
  }
}

export function subscribeNativeNotificationActions(
  handler: (event: NativeActionEvent) => void
): () => void {
  if (!isNativeAndroidApp()) return () => {};
  let removed = false;
  let removeFn: (() => Promise<void>) | null = null;

  void LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
    const rawAction = event.actionId;
    const action: NativeNotificationAction =
      rawAction === 'pause' ||
      rawAction === 'resume' ||
      rawAction === 'extend5' ||
      rawAction === 'finish'
        ? rawAction
        : 'open';
    const extra = (event.notification?.extra ?? {}) as Record<string, unknown>;
    handler({
      action,
      taskId: typeof extra.taskId === 'string' ? extra.taskId : '',
      sessionId: typeof extra.sessionId === 'string' ? extra.sessionId : '',
    });
  }).then((handle) => {
    if (removed) {
      void handle.remove();
    } else {
      removeFn = () => handle.remove();
    }
  });

  return () => {
    removed = true;
    if (removeFn) {
      void removeFn();
    }
  };
}
