# Parky MVP — Technical Documentation

## Technology Stack
- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide icons.
- **Persistence**: Client-side `localStorage` (`parky.appState.v1`) with cross-tab `storage` event synchronization and `sessionStorage` for restoring an open Focus Mode view across refreshes.
- **Testing**: Node built-in test runner (`node:test`) executed via `tsx` for pure engine and timer math verification, plus headless Chromium end-to-end verification via Playwright.

## Data Model & Relationships
- **Task**: `id`, `title`, optional `description`, `allocatedSeconds`, `status` (`todo` | `in_progress` | `completed`), `createdAt`, `scheduledDate` (local `YYYY-MM-DD`), `plannedDates`, `completedAt`, `carriedOverFrom`, `updatedAt`.
- **FocusSession**: `id`, `taskId`, `originalAllocatedSeconds`, `extensions` (`Array<{ id, seconds, addedAt }>`), `startedAt`, `endedAt`, `expiredAt`, `status` (`running` | `paused` | `expired` | `completed` | `cancelled`), `accumulatedActiveSeconds`, `lastResumedAt`, `createdAt`.
- **SessionEvent**: Audit trail (`started`, `paused`, `resumed`, `expired`, `extended`, `completed`, `cancelled`) linked to `sessionId` and `taskId`.
- **Daily Statistics**: Derived dynamically from underlying `Task` and `FocusSession` records per local calendar date (`YYYY-MM-DD`), never stored as an independent source of truth.

## Timer Calculation Method
- Timers derive remaining and active time from saved timestamps (`lastResumedAt`, `accumulatedActiveSeconds`, and `extensions`) rather than browser countdown ticks.
- Active seconds = `min(totalAllowedSeconds, accumulatedActiveSeconds + floor((now - lastResumedAt) / 1000))` when `running`, or `accumulatedActiveSeconds` when `paused`/`expired`.
- Paused intervals clear `lastResumedAt` so paused time is excluded from active focus time.
- Starting or resuming any task automatically pauses any other running session first to enforce a single active timer.
- Reconciling on mount, interval tick, `visibilitychange`, and `focus` detects expirations that occurred while the tab was hidden or the browser was closed.

## Daily Rollover Method
- Uses the browser's local calendar date (`YYYY-MM-DD`).
- Unfinished tasks with `scheduledDate < todayKey` are moved to `todayKey` with `status = 'todo'`, preserving original `createdAt`, recording `carriedOverFrom`, and updating `plannedDates`.
- Any running session from a prior day is reconciled up to `23:59:59.999` of its local start date and paused automatically so overnight idle time is never counted as active focus.
- Rollover is idempotent across repeated opens.

## Limitations & Fallbacks
- **Local Persistence**: Without user accounts, tasks and session history are stored in the current browser's `localStorage` and do not sync across different devices or private browsing sessions.
- **Browser Notifications**: Rely on the Web `Notification` API; if unsupported or denied, Parky never re-prompts and always presents the in-app Expiration screen immediately.
- **Voice Input**: Uses Web Speech API (`SpeechRecognition` / `webkitSpeechRecognition`) when available and always keeps manual typing available as the primary fallback; transcriptions populate the editable title input and are never saved automatically.

## Testing Performed
- Unit tests (`src/core/engine.test.ts`): Validation, timestamp-based pause/resume math, single-timer enforcement, offline expiration detection, separate extension tracking, non-mutating task edits, idempotent midnight rollover, task deletion, and daily statistics math.
- Browser E2E checks: Empty state, task creation & validation, voice fallback, page reload persistence, Focus Mode countdown, task switching, Expiration & `+5m` extension flow, Completion summary, Task Details & confirmed deletion, Statistics breakdown, and mobile (`390x844`) responsiveness.
