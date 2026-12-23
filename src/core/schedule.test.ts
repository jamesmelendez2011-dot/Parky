import assert from 'node:assert/strict';
import test from 'node:test';
import {
  completeTask,
  computeDailyStatistics,
  createInitialState,
  createTask,
  getDayRecord,
  reconcileScheduledTasks,
  rolloverTasks,
  startOrResumeTask,
  updateTask,
} from './engine';
import {
  formatClockTime12h,
  formatScheduleRange,
  getScheduledDurationSeconds,
  getScheduledTaskProgress,
  isScheduledTask,
  join12hToHHMM,
  parseTimeToMinutes,
  splitHHMMTo12h,
} from './schedule';

function localMs(y: number, m: number, d: number, h: number, min: number = 0): number {
  return new Date(y, m - 1, d, h, min, 0, 0).getTime();
}

test('schedule time parsing and formatting helpers work cleanly', () => {
  assert.equal(parseTimeToMinutes('09:00'), 540);
  assert.equal(parseTimeToMinutes('17:30'), 1050);
  assert.equal(parseTimeToMinutes('25:00'), null);
  assert.equal(parseTimeToMinutes('9:00'), null);

  assert.equal(formatClockTime12h('00:00'), '12:00 AM');
  assert.equal(formatClockTime12h('09:00'), '9:00 AM');
  assert.equal(formatClockTime12h('12:00'), '12:00 PM');
  assert.equal(formatClockTime12h('17:00'), '5:00 PM');
  assert.equal(formatScheduleRange('09:00', '17:00'), '9:00 AM – 5:00 PM');

  assert.equal(getScheduledDurationSeconds('09:00', '17:00'), 8 * 3600);
  assert.equal(getScheduledDurationSeconds('08:00', '18:30'), 10.5 * 3600);
  assert.equal(getScheduledDurationSeconds('17:00', '09:00'), 0);
  assert.equal(getScheduledDurationSeconds('09:00', '09:00'), 0);

  assert.deepEqual(splitHHMMTo12h('00:00'), { hour12: 12, minute: 0, meridiem: 'AM' });
  assert.deepEqual(splitHHMMTo12h('00:30'), { hour12: 12, minute: 30, meridiem: 'AM' });
  assert.deepEqual(splitHHMMTo12h('09:05'), { hour12: 9, minute: 5, meridiem: 'AM' });
  assert.deepEqual(splitHHMMTo12h('12:00'), { hour12: 12, minute: 0, meridiem: 'PM' });
  assert.deepEqual(splitHHMMTo12h('17:45'), { hour12: 5, minute: 45, meridiem: 'PM' });
  assert.deepEqual(splitHHMMTo12h('23:59'), { hour12: 11, minute: 59, meridiem: 'PM' });

  assert.equal(join12hToHHMM(12, 0, 'AM'), '00:00');
  assert.equal(join12hToHHMM(12, 30, 'AM'), '00:30');
  assert.equal(join12hToHHMM(9, 5, 'AM'), '09:05');
  assert.equal(join12hToHHMM(12, 0, 'PM'), '12:00');
  assert.equal(join12hToHHMM(5, 45, 'PM'), '17:45');
  assert.equal(join12hToHHMM(11, 59, 'PM'), '23:59');
});

test('createTask validates scheduled hours and supports shifts longer than 8h', () => {
  const now = localMs(2026, 6, 15, 7, 30);
  const state = createInitialState(now);

  const badRange = createTask(
    state,
    {
      title: 'Work shift',
      allocatedSeconds: 0,
      mode: 'scheduled',
      scheduledStartTime: '17:00',
      scheduledEndTime: '09:00',
    },
    now
  );
  assert.equal(badRange.ok, false);
  assert.match(badRange.error ?? '', /after start time/i);

  const valid = createTask(
    state,
    {
      title: 'Work shift',
      allocatedSeconds: 0,
      mode: 'scheduled',
      scheduledStartTime: '08:00',
      scheduledEndTime: '18:00',
    },
    now
  );
  assert.equal(valid.ok, true);
  assert.ok(valid.data);
  assert.equal(isScheduledTask(valid.data), true);
  assert.equal(valid.data.allocatedSeconds, 10 * 3600);
  assert.equal(valid.data.status, 'todo');
});

test('scheduled task counts elapsed wall-clock time automatically and transitions todo -> in_progress -> completed', () => {
  const morning = localMs(2026, 6, 15, 8, 0);
  let state = createInitialState(morning);

  const created = createTask(
    state,
    {
      title: 'Work 9 to 5',
      allocatedSeconds: 0,
      mode: 'scheduled',
      scheduledStartTime: '09:00',
      scheduledEndTime: '17:00',
    },
    morning
  );
  assert.equal(created.ok, true);
  state = created.state;
  const taskId = created.data!.id;

  // Before 9 AM: 0s counted, status todo
  let stats = computeDailyStatistics(state, '2026-06-15', morning);
  assert.equal(stats.activeFocusSeconds, 0);
  assert.equal(state.tasks[0].status, 'todo');

  // Re-open at 12:00 PM (app was closed since 8:00 AM): 3h counted, in_progress
  const noon = localMs(2026, 6, 15, 12, 0);
  const recNoon = reconcileScheduledTasks(state, noon);
  assert.equal(recNoon.changed, true);
  state = recNoon.state;
  assert.equal(state.tasks.find((t) => t.id === taskId)?.status, 'in_progress');
  stats = computeDailyStatistics(state, '2026-06-15', noon);
  assert.equal(stats.activeFocusSeconds, 3 * 3600);

  // Also run a 25m timer task during the shift — no double-counting, sums cleanly
  const timerRes = createTask(
    state,
    { title: 'Deep report', allocatedSeconds: 25 * 60 },
    noon
  );
  assert.equal(timerRes.ok, true);
  state = timerRes.state;
  const startTimer = startOrResumeTask(state, timerRes.data!.id, noon);
  assert.equal(startTimer.ok, true);
  state = startTimer.state;

  // Attempting to start the scheduled task directly is cleanly rejected
  const startSched = startOrResumeTask(state, taskId, noon);
  assert.equal(startSched.ok, false);

  // 15 minutes later (12:15 PM): scheduled = 3h15m, timer = 15m, total = 3h30m
  const twelveFifteen = localMs(2026, 6, 15, 12, 15);
  stats = computeDailyStatistics(state, '2026-06-15', twelveFifteen);
  assert.equal(stats.activeFocusSeconds, 3 * 3600 + 15 * 60 + 15 * 60);

  // After 5 PM (6:30 PM): scheduled auto-completes at exactly 17:00 with full 8h
  const evening = localMs(2026, 6, 15, 18, 30);
  const recEvening = reconcileScheduledTasks(state, evening);
  assert.equal(recEvening.changed, true);
  state = recEvening.state;
  const finished = state.tasks.find((t) => t.id === taskId)!;
  assert.equal(finished.status, 'completed');
  assert.equal(
    new Date(finished.completedAt!).getTime(),
    localMs(2026, 6, 15, 17, 0)
  );
  const prog = getScheduledTaskProgress(finished, evening, '2026-06-15');
  assert.equal(prog?.elapsedSeconds, 8 * 3600);
  assert.equal(prog?.remainingSeconds, 0);
});

test('early manual completion caps scheduled credit at completedAt', () => {
  const elevenAm = localMs(2026, 6, 15, 11, 0);
  let state = createInitialState(elevenAm);

  const created = createTask(
    state,
    {
      title: 'Work 9 to 5',
      allocatedSeconds: 0,
      mode: 'scheduled',
      scheduledStartTime: '09:00',
      scheduledEndTime: '17:00',
    },
    elevenAm
  );
  assert.equal(created.ok, true);
  state = created.state;
  assert.equal(created.data!.status, 'in_progress');

  const doneRes = completeTask(state, created.data!.id, elevenAm);
  assert.equal(doneRes.ok, true);
  assert.equal(doneRes.data?.activeSeconds, 2 * 3600);
  state = doneRes.state;

  // Later at 4 PM, credit remains capped at 2h
  const fourPm = localMs(2026, 6, 15, 16, 0);
  const stats = computeDailyStatistics(state, '2026-06-15', fourPm);
  assert.equal(stats.activeFocusSeconds, 2 * 3600);
});

test('editing an active scheduled task forward resets it to upcoming todo', () => {
  const tenAm = localMs(2026, 6, 15, 10, 0);
  let state = createInitialState(tenAm);

  const created = createTask(
    state,
    {
      title: 'Work',
      allocatedSeconds: 0,
      mode: 'scheduled',
      scheduledStartTime: '09:00',
      scheduledEndTime: '17:00',
    },
    tenAm
  );
  state = created.state;
  assert.equal(state.tasks[0].status, 'in_progress');

  const updated = updateTask(
    state,
    created.data!.id,
    {
      title: 'Late shift',
      allocatedSeconds: 0,
      mode: 'scheduled',
      scheduledStartTime: '13:00',
      scheduledEndTime: '21:00',
    },
    tenAm
  );
  assert.equal(updated.ok, true);
  assert.equal(updated.data!.status, 'todo');
  assert.equal(updated.data!.allocatedSeconds, 8 * 3600);
});

test('rolloverTasks completes yesterday scheduled shift, preserves history, and spawns daily repeat', () => {
  const day1Morning = localMs(2026, 6, 15, 8, 0);
  let state = createInitialState(day1Morning);

  const created = createTask(
    state,
    {
      title: 'Work 9 to 5',
      allocatedSeconds: 0,
      mode: 'scheduled',
      scheduledStartTime: '09:00',
      scheduledEndTime: '17:00',
      repeatDaily: true,
    },
    day1Morning
  );
  assert.equal(created.ok, true);
  state = created.state;

  // User never reopens app until Day 2 at 10:30 AM
  const day2MidMorning = localMs(2026, 6, 16, 10, 30);
  const rolled = rolloverTasks(state, day2MidMorning);
  state = rolled.state;

  // Yesterday's instance was completed at 5 PM with full 8h preserved in dailyHistory
  const day1Record = getDayRecord(state, '2026-06-15', day2MidMorning);
  assert.equal(day1Record.completedTasksCount, 1);
  assert.equal(day1Record.activeFocusSeconds, 8 * 3600);

  // Today spawned a fresh repeating scheduled task that is already in_progress (1h30m elapsed)
  assert.equal(rolled.dailyCreatedCount, 1);
  assert.equal(rolled.rolledOverCount, 0);
  const todayTasks = state.tasks.filter((t) => t.scheduledDate === '2026-06-16');
  assert.equal(todayTasks.length, 1);
  assert.equal(isScheduledTask(todayTasks[0]), true);
  assert.equal(todayTasks[0].status, 'in_progress');
  assert.equal(todayTasks[0].scheduledStartTime, '09:00');
  assert.equal(todayTasks[0].scheduledEndTime, '17:00');

  const day2Stats = computeDailyStatistics(state, '2026-06-16', day2MidMorning);
  assert.equal(day2Stats.activeFocusSeconds, 90 * 60);
});
