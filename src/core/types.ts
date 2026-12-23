export type TaskStatus = 'todo' | 'in_progress' | 'completed';

export type SessionStatus = 'running' | 'paused' | 'expired' | 'completed' | 'cancelled';

export type SessionEventType =
  | 'started'
  | 'paused'
  | 'resumed'
  | 'expired'
  | 'extended'
  | 'completed'
  | 'cancelled';

export interface SessionExtension {
  id: string;
  seconds: number;
  addedAt: string;
}

export type TaskMode = 'timer' | 'scheduled';

export interface Task {
  id: string;
  title: string;
  description?: string;
  allocatedSeconds: number;
  status: TaskStatus;
  createdAt: string;
  scheduledDate: string; // YYYY-MM-DD in user's local calendar
  plannedDates: string[]; // All local dates on which this task was planned
  completedAt?: string;
  carriedOverFrom?: string; // Previous local YYYY-MM-DD if rolled over
  repeatDaily?: boolean; // Automatically appears every day when enabled
  recurrenceGroupId?: string; // Links daily instances of the same repeating task
  mode?: TaskMode; // undefined treated as 'timer' for backwards compatibility
  scheduledStartTime?: string; // Local 24h "HH:MM", e.g. "09:00"
  scheduledEndTime?: string; // Local 24h "HH:MM", e.g. "17:00"
  updatedAt: string;
}

export interface FocusSession {
  id: string;
  taskId: string;
  originalAllocatedSeconds: number;
  extensions: SessionExtension[];
  startedAt: string;
  endedAt?: string;
  expiredAt?: string;
  status: SessionStatus;
  accumulatedActiveSeconds: number;
  lastResumedAt?: string;
  createdAt: string;
}

export interface SessionEvent {
  id: string;
  sessionId: string;
  taskId: string;
  eventType: SessionEventType;
  occurredAt: string;
  durationSeconds?: number;
  metadata?: Record<string, string | number | boolean>;
}

export type StartCountdownSeconds = 3 | 5;

export type GoalTier =
  | 'idle'
  | 'started'
  | 'quarter'
  | 'half'
  | 'three_quarters'
  | 'reached'
  | 'exceeded'
  | 'unstoppable';

export interface DailyGoalProgress {
  activeSeconds: number;
  goalSeconds: number;
  percent: number;
  fillPercent: number;
  tier: GoalTier;
  statusLabel: string;
}

export interface AndroidSetupChecklist {
  notificationsAllowed: boolean;
  batteryUnrestricted: boolean;
  soundAndVibrationChecked: boolean;
  homeScreenPlaced: boolean;
}

export type AppTheme = 'white' | 'gray' | 'black';

export interface UserSettings {
  startCountdownSeconds: StartCountdownSeconds;
  dailyGoalSeconds: number;
  liveTimerNotification: boolean;
  soundAndVibration: boolean;
  theme?: AppTheme;
  androidChecklist: AndroidSetupChecklist;
}

export interface DailyHistoryTaskSnapshot {
  id: string;
  title: string;
  allocatedSeconds: number;
  extensionSeconds: number;
  activeSeconds: number;
  status: 'completed' | 'in_progress' | 'todo' | 'carried_over';
}

export interface DailyHistoryRecord {
  dateKey: string;
  goalSeconds: number;
  activeFocusSeconds: number;
  plannedTasksCount: number;
  completedTasksCount: number;
  completionRate: number | null;
  tasks: DailyHistoryTaskSnapshot[];
  updatedAt: string;
}

export interface AppState {
  version: 1;
  tasks: Task[];
  sessions: FocusSession[];
  events: SessionEvent[];
  activeSessionId: string | null;
  lastOpenedDate: string;
  notificationAsked: boolean;
  settings: UserSettings;
  dailyHistory: Record<string, DailyHistoryRecord>;
}

export interface DailyStatistics {
  dateKey: string;
  plannedTasksCount: number;
  completedTasksCount: number;
  activeFocusSeconds: number;
  completionRate: number | null; // null when plannedTasksCount === 0
  completedTasks: Task[];
  plannedTasks: Task[];
}

export interface ActionResult<T = void> {
  ok: boolean;
  state: AppState;
  error?: string;
  data?: T;
}
