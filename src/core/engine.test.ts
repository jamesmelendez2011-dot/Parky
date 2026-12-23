import test from 'node:test';
import assert from 'node:assert/strict';
import {
  completeTask,
  computeDailyGoalProgress,
  computeDailyStatistics,
  countAndroidChecklistDone,
  createInitialState,
  createTask,
  deleteTask,
  extendSession,
  getDayRecord,
  backfillDailyHistory,
  pauseSession,
  reconcileSessions,
  rolloverTasks,
  startOrResumeTask,
  updateAndroidChecklist,
  updateDailyGoal,
  updateNotificationSettings,
  updateStartCountdown,
  updateTask,
  updateTheme,
} from './engine';
import {
  formatClock,
  formatDuration,
  getActiveSeconds,
  getExtensionSeconds,
  getLocalDateKey,
  getMonthCalendarCells,
  getRemainingSeconds,
  getTotalAllowedSeconds,
  hmsToSeconds,
  splitSecondsToHms,
} from './time';

const BASE_MS = new Date(2026, 11, 18, 9, 0, 0, 0).getTime(); // Dec 18, 2026 09:00 local

test('createTask validates title and positive allocation', () => {
  const s0 = createInitialState(BASE_MS);
  const badTitle = createTask(s0, { title: '   ', allocatedSeconds: 600 }, BASE_MS);
  assert.equal(badTitle.ok, false);

  const badDuration = createTask(s0, { title: 'Write memo', allocatedSeconds: 0 }, BASE_MS);
  assert.equal(badDuration.ok, false);

  const good = createTask(
    s0,
    { title: 'Write memo', description: 'Keep concise', allocatedSeconds: 1500 },
    BASE_MS
  );
  assert.equal(good.ok, true);
  assert.equal(good.data?.status, 'todo');
  assert.equal(good.data?.allocatedSeconds, 1500);
  assert.equal(good.data?.scheduledDate, '2026-12-18');
});

test('timestamp-based timer excludes paused duration and resumes accurately', () => {
  let state = createInitialState(BASE_MS);
  const t1 = createTask(state, { title: 'Task A', allocatedSeconds: 1200 }, BASE_MS);
  state = t1.state;
  const taskId = t1.data!.id;

  // Start at 09:00:00
  const started = startOrResumeTask(state, taskId, BASE_MS);
  state = started.state;
  const sessionId = started.data!.session.id;

  // Check at 09:05:00 (300s elapsed)
  const tPlus5m = BASE_MS + 300 * 1000;
  let session = state.sessions.find((s) => s.id === sessionId)!;
  assert.equal(getActiveSeconds(session, tPlus5m), 300);
  assert.equal(getRemainingSeconds(session, tPlus5m), 900);

  // Pause at 09:05:00
  state = pauseSession(state, sessionId, tPlus5m).state;
  session = state.sessions.find((s) => s.id === sessionId)!;
  assert.equal(session.status, 'paused');
  assert.equal(state.activeSessionId, null);

  // Wait 10 minutes paused (until 09:15:00) -> paused time must NOT count
  const tPlus15m = BASE_MS + 900 * 1000;
  assert.equal(getActiveSeconds(session, tPlus15m), 300);
  assert.equal(getRemainingSeconds(session, tPlus15m), 900);

  // Resume at 09:15:00 and check at 09:17:00 (+120s)
  state = startOrResumeTask(state, taskId, tPlus15m).state;
  const tPlus17m = tPlus15m + 120 * 1000;
  session = state.sessions.find((s) => s.id === sessionId)!;
  assert.equal(session.status, 'running');
  assert.equal(getActiveSeconds(session, tPlus17m), 420);
  assert.equal(getRemainingSeconds(session, tPlus17m), 780);
});

test('starting a second task automatically pauses the first running timer', () => {
  let state = createInitialState(BASE_MS);
  const resA = createTask(state, { title: 'Task A', allocatedSeconds: 1500 }, BASE_MS);
  state = resA.state;
  const resB = createTask(state, { title: 'Task B', allocatedSeconds: 900 }, BASE_MS);
  state = resB.state;

  const taskAId = resA.data!.id;
  const taskBId = resB.data!.id;

  // Start A at 09:00
  state = startOrResumeTask(state, taskAId, BASE_MS).state;
  // Start B at 09:04 (240s later)
  const startBMs = BASE_MS + 240 * 1000;
  const startB = startOrResumeTask(state, taskBId, startBMs);
  state = startB.state;

  assert.equal(startB.data?.pausedOtherTaskTitle, 'Task A');
  const runningSessions = state.sessions.filter((s) => s.status === 'running');
  assert.equal(runningSessions.length, 1);
  assert.equal(runningSessions[0].taskId, taskBId);

  const sessionA = state.sessions.find((s) => s.taskId === taskAId)!;
  assert.equal(sessionA.status, 'paused');
  assert.equal(sessionA.accumulatedActiveSeconds, 240);
});

test('reopening after expiration detects expired state and preserves original allocation on extend', () => {
  let state = createInitialState(BASE_MS);
  const res = createTask(state, { title: 'Short task', allocatedSeconds: 600 }, BASE_MS);
  state = res.state;
  const taskId = res.data!.id;

  state = startOrResumeTask(state, taskId, BASE_MS).state;
  const sessionId = state.activeSessionId!;

  // Reopen 20 minutes later (1200s > 600s)
  const reopenMs = BASE_MS + 1200 * 1000;
  const reconciled = reconcileSessions(state, reopenMs);
  state = reconciled.state;

  assert.equal(reconciled.newlyExpiredSessions.length, 1);
  let session = state.sessions.find((s) => s.id === sessionId)!;
  assert.equal(session.status, 'expired');
  assert.equal(session.accumulatedActiveSeconds, 600);
  assert.equal(getRemainingSeconds(session, reopenMs), 0);
  assert.equal(state.activeSessionId, null);

  // Extend by 300s at reopenMs
  state = extendSession(state, sessionId, 300, reopenMs).state;
  session = state.sessions.find((s) => s.id === sessionId)!;
  assert.equal(session.status, 'running');
  assert.equal(session.originalAllocatedSeconds, 600);
  assert.equal(getExtensionSeconds(session), 300);
  assert.equal(getTotalAllowedSeconds(session), 900);
  assert.equal(getRemainingSeconds(session, reopenMs + 60 * 1000), 240);

  // Complete task 60s into extension
  const completion = completeTask(state, taskId, reopenMs + 60 * 1000);
  state = completion.state;
  assert.equal(completion.ok, true);
  assert.equal(completion.data?.originalAllocatedSeconds, 600);
  assert.equal(completion.data?.extensionSeconds, 300);
  assert.equal(completion.data?.activeSeconds, 660);
  assert.equal(state.tasks.find((t) => t.id === taskId)?.status, 'completed');
});

test('editing task allocation does not mutate existing session allocation', () => {
  let state = createInitialState(BASE_MS);
  const res = createTask(state, { title: 'Focus work', allocatedSeconds: 1500 }, BASE_MS);
  state = res.state;
  const taskId = res.data!.id;
  state = startOrResumeTask(state, taskId, BASE_MS).state;
  const sessionId = state.activeSessionId!;

  state = updateTask(
    state,
    taskId,
    { title: 'Focus work', allocatedSeconds: 3000 },
    BASE_MS + 10_000
  ).state;

  const session = state.sessions.find((s) => s.id === sessionId)!;
  assert.equal(session.originalAllocatedSeconds, 1500);
  assert.equal(state.tasks.find((t) => t.id === taskId)?.allocatedSeconds, 3000);
});

test('daily rollover moves unfinished tasks, pauses overnight session, and is idempotent', () => {
  const day1Ms = new Date(2026, 11, 17, 23, 50, 0, 0).getTime(); // Dec 17 23:50
  let state = createInitialState(day1Ms);

  const todoRes = createTask(state, { title: 'Unfinished todo', allocatedSeconds: 900 }, day1Ms);
  state = todoRes.state;
  const runningRes = createTask(
    state,
    { title: 'Overnight running', allocatedSeconds: 1800 },
    day1Ms
  );
  state = runningRes.state;
  const doneRes = createTask(state, { title: 'Done yesterday', allocatedSeconds: 600 }, day1Ms);
  state = doneRes.state;

  // Complete doneRes on day 1
  state = startOrResumeTask(state, doneRes.data!.id, day1Ms).state;
  state = completeTask(state, doneRes.data!.id, day1Ms + 180 * 1000).state;

  // Start runningRes at 23:50 on day 1 (30m limit -> 10m left of day 1)
  state = startOrResumeTask(state, runningRes.data!.id, day1Ms).state;

  // User opens app on Dec 18 at 08:30
  const day2Ms = new Date(2026, 11, 18, 8, 30, 0, 0).getTime();
  const r1 = rolloverTasks(state, day2Ms);
  state = r1.state;

  assert.equal(r1.rolledOverCount, 2);

  const rolledTodo = state.tasks.find((t) => t.id === todoRes.data!.id)!;
  assert.equal(rolledTodo.scheduledDate, '2026-12-18');
  assert.equal(rolledTodo.carriedOverFrom, '2026-12-17');
  assert.equal(rolledTodo.status, 'todo');
  assert.equal(getLocalDateKey(rolledTodo.createdAt), '2026-12-17');

  const rolledRunning = state.tasks.find((t) => t.id === runningRes.data!.id)!;
  assert.equal(rolledRunning.scheduledDate, '2026-12-18');
  assert.equal(rolledRunning.status, 'todo');
  assert.equal(state.activeSessionId, null);

  const overnightSession = state.sessions.find((s) => s.taskId === runningRes.data!.id)!;
  assert.equal(overnightSession.status, 'paused');
  // 23:50:00 to 23:59:59.999 is 599 seconds (not 8+ hours!)
  assert.equal(overnightSession.accumulatedActiveSeconds, 599);

  // Completed task stays on Dec 17
  const completedTask = state.tasks.find((t) => t.id === doneRes.data!.id)!;
  assert.equal(completedTask.scheduledDate, '2026-12-17');
  assert.equal(completedTask.status, 'completed');

  // Idempotency check
  const r2 = rolloverTasks(state, day2Ms + 60_000);
  assert.equal(r2.rolledOverCount, 0);
  assert.equal(r2.state.tasks.length, 3);

  // Statistics check for Dec 17 and Dec 18
  const statsDay1 = computeDailyStatistics(state, '2026-12-17', day2Ms);
  assert.equal(statsDay1.plannedTasksCount, 3);
  assert.equal(statsDay1.completedTasksCount, 1);
  assert.equal(statsDay1.completionRate, 33);
  assert.equal(statsDay1.activeFocusSeconds, 180 + 599);

  const statsDay2 = computeDailyStatistics(state, '2026-12-18', day2Ms);
  assert.equal(statsDay2.plannedTasksCount, 2);
  assert.equal(statsDay2.completedTasksCount, 0);
  assert.equal(statsDay2.completionRate, 0);
  assert.equal(statsDay2.activeFocusSeconds, 0);

  // Empty date statistics check
  const statsEmpty = computeDailyStatistics(state, '2026-12-10', day2Ms);
  assert.equal(statsEmpty.plannedTasksCount, 0);
  assert.equal(statsEmpty.completionRate, null);
});

test('deleting a task preserves other tasks and clears active session if needed', () => {
  let state = createInitialState(BASE_MS);
  const t1 = createTask(state, { title: 'Task 1', allocatedSeconds: 600 }, BASE_MS);
  state = t1.state;
  const t2 = createTask(state, { title: 'Task 2', allocatedSeconds: 600 }, BASE_MS);
  state = t2.state;

  state = startOrResumeTask(state, t1.data!.id, BASE_MS).state;
  assert.ok(state.activeSessionId);

  state = deleteTask(state, t1.data!.id, BASE_MS + 30_000).state;
  assert.equal(state.tasks.length, 1);
  assert.equal(state.tasks[0].id, t2.data!.id);
  assert.equal(state.activeSessionId, null);
});

test('time formatters render tabular clocks and durations cleanly', () => {
  assert.equal(formatClock(0), '00:00');
  assert.equal(formatClock(125), '02:05');
  assert.equal(formatClock(3661), '1:01:01');
  assert.equal(formatDuration(1500), '25m');
  assert.equal(formatDuration(5400), '1h 30m');
  assert.equal(formatDuration(185), '3m 5s');
  assert.equal(formatDuration(3665), '1h 1m 5s');
});

test('H/M/S conversion and start countdown setting persist cleanly', () => {
  const secs = hmsToSeconds(1, 23, 45);
  assert.equal(secs, 5025);
  assert.deepEqual(splitSecondsToHms(secs), { hours: 1, minutes: 23, seconds: 45 });

  const state0 = createInitialState(BASE_MS);
  assert.equal(state0.settings.startCountdownSeconds, 3);
  const state5 = updateStartCountdown(state0, 5);
  assert.equal(state5.settings.startCountdownSeconds, 5);
  assert.equal(state0.settings.startCountdownSeconds, 3);
});

test('repeatDaily spawns fresh task after completion, avoids duplicates, and respects disable/delete', () => {
  const day1Ms = new Date(2026, 11, 18, 9, 0, 0, 0).getTime(); // Dec 18
  let state = createInitialState(day1Ms);

  // Create two daily tasks: one we complete on Day 1, one we leave unfinished
  const doneDaily = createTask(
    state,
    { title: 'Morning walk', allocatedSeconds: 900, repeatDaily: true },
    day1Ms
  );
  state = doneDaily.state;
  assert.equal(doneDaily.data?.repeatDaily, true);
  assert.ok(doneDaily.data?.recurrenceGroupId);

  const openDaily = createTask(
    state,
    { title: 'Journal', allocatedSeconds: 600, repeatDaily: true },
    day1Ms
  );
  state = openDaily.state;

  // Complete Morning walk on Day 1
  state = startOrResumeTask(state, doneDaily.data!.id, day1Ms).state;
  state = completeTask(state, doneDaily.data!.id, day1Ms + 300 * 1000).state;

  // Day 2 rollover (Dec 19)
  const day2Ms = new Date(2026, 11, 19, 8, 0, 0, 0).getTime();
  const r2 = rolloverTasks(state, day2Ms);
  state = r2.state;

  // Completed daily task spawns 1 fresh copy; unfinished daily task rolls over without duplicating
  assert.equal(r2.dailyCreatedCount, 1);
  assert.equal(r2.rolledOverCount, 1);

  const day2MorningWalks = state.tasks.filter(
    (t) => t.title === 'Morning walk' && t.scheduledDate === '2026-12-19'
  );
  assert.equal(day2MorningWalks.length, 1);
  assert.equal(day2MorningWalks[0].status, 'todo');
  assert.equal(day2MorningWalks[0].repeatDaily, true);
  assert.equal(day2MorningWalks[0].recurrenceGroupId, doneDaily.data!.recurrenceGroupId);
  assert.equal(day2MorningWalks[0].carriedOverFrom, undefined);

  // Day 1 completed Morning walk remains untouched in history
  const day1MorningWalk = state.tasks.find((t) => t.id === doneDaily.data!.id)!;
  assert.equal(day1MorningWalk.status, 'completed');
  assert.equal(day1MorningWalk.scheduledDate, '2026-12-18');

  // Unfinished Journal was rolled over with no duplicate
  const day2Journals = state.tasks.filter(
    (t) => t.title === 'Journal' && t.scheduledDate === '2026-12-19'
  );
  assert.equal(day2Journals.length, 1);

  // Idempotent on second rollover call on same day
  const r2Repeat = rolloverTasks(state, day2Ms + 60_000);
  assert.equal(r2Repeat.dailyCreatedCount, 0);
  assert.equal(r2Repeat.rolledOverCount, 0);

  // Turn repeatDaily OFF on Day 2 Journal -> does NOT spawn on Day 3
  state = updateTask(
    state,
    day2Journals[0].id,
    { title: 'Journal', allocatedSeconds: 600, repeatDaily: false },
    day2Ms + 120_000
  ).state;
  state = completeTask(state, day2Journals[0].id, day2Ms + 180_000).state;

  // Delete Day 2 Morning walk -> does NOT resurrect on Day 3, Day 1 history preserved
  state = deleteTask(state, day2MorningWalks[0].id, day2Ms + 240_000).state;

  const day3Ms = new Date(2026, 11, 20, 8, 0, 0, 0).getTime();
  const r3 = rolloverTasks(state, day3Ms);
  assert.equal(r3.dailyCreatedCount, 0);
  assert.equal(r3.rolledOverCount, 0);
  assert.equal(
    r3.state.tasks.some((t) => t.scheduledDate === '2026-12-20'),
    false
  );
  assert.equal(
    r3.state.tasks.find((t) => t.id === doneDaily.data!.id)?.status,
    'completed'
  );
});

test('daily goal setting clamps properly and computes all progress color tiers', () => {
  const s0 = createInitialState(BASE_MS);
  assert.equal(s0.settings.dailyGoalSeconds, 2 * 3600);

  const sLow = updateDailyGoal(s0, 10);
  assert.equal(sLow.settings.dailyGoalSeconds, 60);
  assert.equal(s0.settings.dailyGoalSeconds, 2 * 3600); // immutable

  const sHigh = updateDailyGoal(s0, 24 * 3600);
  assert.equal(sHigh.settings.dailyGoalSeconds, 16 * 3600);

  const sCustom = updateDailyGoal(s0, 2 * 3600);
  const goal = sCustom.settings.dailyGoalSeconds; // 7200s (2h)

  assert.equal(computeDailyGoalProgress(0, goal).tier, 'idle');
  assert.equal(computeDailyGoalProgress(900, goal).tier, 'started'); // 12.5%
  assert.equal(computeDailyGoalProgress(1800, goal).tier, 'quarter'); // 25%
  assert.equal(computeDailyGoalProgress(3600, goal).tier, 'half'); // 50%
  assert.equal(computeDailyGoalProgress(5400, goal).tier, 'three_quarters'); // 75%
  assert.equal(computeDailyGoalProgress(7200, goal).tier, 'reached'); // 100%
  assert.equal(computeDailyGoalProgress(7200, goal).fillPercent, 100);
  assert.equal(computeDailyGoalProgress(10800, goal).tier, 'exceeded'); // 150%
  assert.equal(computeDailyGoalProgress(14400, goal).tier, 'unstoppable'); // 200%
  assert.equal(computeDailyGoalProgress(14400, goal).percent, 200);
  assert.equal(computeDailyGoalProgress(18000, goal).tier, 'unstoppable'); // 250%
});

test('past-day dailyHistory snapshots remain immutable when goal changes or rolled-over tasks are edited/deleted', () => {
  const day1Ms = new Date(2026, 11, 17, 10, 0, 0, 0).getTime();
  let state = createInitialState(day1Ms);
  // Day 1 goal: 2 hours
  state = updateDailyGoal(state, 2 * 3600, day1Ms);

  const doneTask = createTask(state, { title: 'Write spec', allocatedSeconds: 3600 }, day1Ms);
  state = doneTask.state;
  const openTask = createTask(state, { title: 'Review PRs', allocatedSeconds: 1800 }, day1Ms);
  state = openTask.state;

  // Complete "Write spec" with 50m active focus
  state = startOrResumeTask(state, doneTask.data!.id, day1Ms).state;
  state = completeTask(state, doneTask.data!.id, day1Ms + 3000 * 1000).state;

  // Work 10m on "Review PRs" then pause it
  state = startOrResumeTask(state, openTask.data!.id, day1Ms + 4000 * 1000).state;
  const openSessId = state.activeSessionId!;
  state = pauseSession(state, openSessId, day1Ms + 4600 * 1000).state;

  // Roll over to Day 2
  const day2Ms = new Date(2026, 11, 18, 9, 0, 0, 0).getTime();
  state = rolloverTasks(state, day2Ms).state;

  // Change Day 2 goal to 4 hours, rename & delete rolled-over task on Day 2
  state = updateDailyGoal(state, 4 * 3600, day2Ms);
  state = updateTask(
    state,
    openTask.data!.id,
    { title: 'Renamed today', allocatedSeconds: 900 },
    day2Ms + 10_000
  ).state;
  state = deleteTask(state, openTask.data!.id, day2Ms + 20_000).state;

  // Day 1 snapshot MUST remain frozen with its 2h goal, 2 planned tasks, 1 completed, 60m focus, original title
  const day1Record = getDayRecord(state, '2026-12-17', day2Ms + 30_000);
  assert.equal(day1Record.goalSeconds, 2 * 3600);
  assert.equal(day1Record.plannedTasksCount, 2);
  assert.equal(day1Record.completedTasksCount, 1);
  assert.equal(day1Record.completionRate, 50);
  assert.equal(day1Record.activeFocusSeconds, 3600);
  assert.equal(day1Record.tasks.some((t) => t.title === 'Write spec' && t.status === 'completed'), true);
  assert.equal(day1Record.tasks.some((t) => t.title === 'Review PRs' && t.status === 'carried_over'), true);

  // Day 2 uses its own 4h goal and has 0 tasks after deleting the rolled-over task
  const day2Record = getDayRecord(state, '2026-12-18', day2Ms + 30_000);
  assert.equal(day2Record.goalSeconds, 4 * 3600);
  assert.equal(day2Record.plannedTasksCount, 0);

  // backfillDailyHistory handles legacy state with missing dailyHistory
  const legacyState = { ...state, dailyHistory: {} };
  const backfilled = backfillDailyHistory(legacyState, day2Ms + 30_000);
  assert.ok(backfilled.dailyHistory['2026-12-17']);
  assert.equal(backfilled.dailyHistory['2026-12-17'].completedTasksCount, 1);
});

test('getMonthCalendarCells generates full 7-column weeks for month grid', () => {
  const cells = getMonthCalendarCells('2026-12');
  assert.equal(cells.length % 7, 0);
  const inDec = cells.filter((c) => c.inCurrentMonth);
  assert.equal(inDec.length, 31);
  assert.equal(inDec[0].dateKey, '2026-12-01');
  assert.equal(inDec[30].dateKey, '2026-12-31');
});

test('notification settings default to enabled and update independently', () => {
  let state = createInitialState(BASE_MS);
  assert.equal(state.settings.liveTimerNotification, true);
  assert.equal(state.settings.soundAndVibration, true);

  state = updateNotificationSettings(state, { liveTimerNotification: false });
  assert.equal(state.settings.liveTimerNotification, false);
  assert.equal(state.settings.soundAndVibration, true);

  state = updateNotificationSettings(state, { soundAndVibration: false });
  assert.equal(state.settings.liveTimerNotification, false);
  assert.equal(state.settings.soundAndVibration, false);

  state = updateNotificationSettings(state, { liveTimerNotification: true });
  assert.equal(state.settings.liveTimerNotification, true);
  assert.equal(state.settings.soundAndVibration, false);
});

test('android setup checklist persists updates independently and counts progress', () => {
  let state = createInitialState(BASE_MS);
  assert.deepEqual(countAndroidChecklistDone(state.settings.androidChecklist), {
    done: 0,
    total: 4,
  });

  state = updateAndroidChecklist(state, { notificationsAllowed: true });
  assert.equal(state.settings.androidChecklist.notificationsAllowed, true);
  assert.equal(state.settings.androidChecklist.batteryUnrestricted, false);
  assert.deepEqual(countAndroidChecklistDone(state.settings.androidChecklist), {
    done: 1,
    total: 4,
  });

  state = updateAndroidChecklist(state, {
    batteryUnrestricted: true,
    soundAndVibrationChecked: true,
    homeScreenPlaced: true,
  });
  assert.deepEqual(countAndroidChecklistDone(state.settings.androidChecklist), {
    done: 4,
    total: 4,
  });
});

test('theme defaults to white and updates immutably across white, gray, and black', () => {
  const s0 = createInitialState(BASE_MS);
  assert.equal(s0.settings.theme, 'white');

  const sGray = updateTheme(s0, 'gray');
  assert.equal(sGray.settings.theme, 'gray');
  assert.equal(s0.settings.theme, 'white');

  const sBlack = updateTheme(sGray, 'black');
  assert.equal(sBlack.settings.theme, 'black');
  assert.equal(sGray.settings.theme, 'gray');

  const sWhite = updateTheme(sBlack, 'white');
  assert.equal(sWhite.settings.theme, 'white');
});
