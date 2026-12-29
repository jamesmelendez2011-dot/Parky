import { useEffect, useState } from 'react';
import { CalendarClock, Pause, Play, Plus, RotateCcw } from 'lucide-react';
import { formatClock } from '../../core/time';
import { DailyGoalBar } from '../DailyGoalBar';

const DEMO_DURATION_SECONDS = 25 * 60;

const GOAL_PREVIEW_PRESETS = [
  { label: '35%', seconds: Math.round(4 * 3600 * 0.35), caption: 'Waves' },
  { label: '62%', seconds: Math.round(4 * 3600 * 0.62), caption: 'Sunbeam' },
  { label: '85%', seconds: Math.round(4 * 3600 * 0.85), caption: 'Stripes' },
  { label: '100%', seconds: 4 * 3600, caption: 'Goal' },
  { label: '165%', seconds: Math.round(4 * 3600 * 1.65), caption: 'Aurora' },
  { label: '215%', seconds: Math.round(4 * 3600 * 2.15), caption: 'Blaze' },
];

export function HeroFocusPreview() {
  const [remainingSeconds, setRemainingSeconds] = useState(DEMO_DURATION_SECONDS);
  const [totalSeconds, setTotalSeconds] = useState(DEMO_DURATION_SECONDS);
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          setRunning(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  const progressPercent = Math.min(
    100,
    Math.max(0, ((totalSeconds - remainingSeconds) / totalSeconds) * 100)
  );

  const handleExtend = () => {
    setRemainingSeconds((prev) => prev + 300);
    setTotalSeconds((prev) => prev + 300);
  };

  const handleReset = () => {
    setRunning(false);
    setTotalSeconds(DEMO_DURATION_SECONDS);
    setRemainingSeconds(DEMO_DURATION_SECONDS);
  };

  return (
    <div
      className="flex h-full flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-6 sm:p-7"
      aria-label="Interactive Parky focus session preview"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[var(--text-muted)]">
            Live preview · Focus mode
          </p>
          <h2 className="mt-1.5 text-lg font-semibold tracking-tight text-[var(--text-primary)]">
            Write quarterly product memo
          </h2>
        </div>
        <button
          type="button"
          onClick={handleReset}
          aria-label="Reset preview timer"
          className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-surface-muted)] text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
        >
          <RotateCcw className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="my-8 text-center">
        <p className="font-mono text-5xl sm:text-6xl font-semibold tracking-tight tabular-nums text-[var(--text-primary)]">
          {formatClock(remainingSeconds)}
        </p>
        <p className="mt-2.5 text-xs text-[var(--text-muted)] tabular-nums">
          {running ? 'Counting down' : remainingSeconds === 0 ? 'Time limit reached' : 'Paused'}
          <span aria-hidden="true"> · </span>
          {Math.round(totalSeconds / 60)} min limit
        </p>
        <div
          className="mx-auto mt-6 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-[var(--track-bg)]"
          aria-hidden="true"
        >
          <div
            className="h-full rounded-full bg-[var(--progress-fill)] transition-[width] duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>
      </div>

      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => setRunning((prev) => !prev)}
          className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-medium text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap"
        >
          {running ? (
            <>
              <Pause className="h-4 w-4" aria-hidden="true" />
              <span>Pause</span>
            </>
          ) : (
            <>
              <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              <span>{remainingSeconds < totalSeconds ? 'Resume' : 'Try timer'}</span>
            </>
          )}
        </button>
        <button
          type="button"
          onClick={handleExtend}
          aria-label="Add 5 minutes to preview timer"
          className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface-muted)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-surface-hover)] whitespace-nowrap shrink-0 tabular-nums"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>5 min</span>
        </button>
      </div>
    </div>
  );
}

export function ScheduleBlockPreview() {
  return (
    <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface-inset)] p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2 text-xs text-[var(--text-muted)]">
          <CalendarClock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span className="truncate font-mono tabular-nums">09:00 AM – 05:00 PM</span>
        </div>
        <span className="text-xs font-medium text-[var(--text-secondary)] tabular-nums whitespace-nowrap">
          62%
        </span>
      </div>
      <p className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
        Deep work & client shift
      </p>
      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[var(--track-bg)]">
        <div className="h-full w-[62%] rounded-full bg-[var(--progress-fill)]" />
      </div>
      <div className="mt-2 flex items-center justify-between text-xs text-[var(--text-muted)] font-mono tabular-nums">
        <span>5h 00m elapsed</span>
        <span>3h 00m left</span>
      </div>
    </div>
  );
}

export function GoalBarInteractivePreview() {
  const goalSeconds = 4 * 3600;
  const [selectedIndex, setSelectedIndex] = useState(3);
  const activePreset = GOAL_PREVIEW_PRESETS[selectedIndex];

  return (
    <div className="space-y-4">
      <DailyGoalBar
        activeSeconds={activePreset.seconds}
        goalSeconds={goalSeconds}
        compact
      />
      <div
        role="group"
        aria-label="Preview daily goal progress tiers"
        className="flex flex-wrap items-center gap-1.5 rounded-lg bg-[var(--bg-surface-muted)] p-1"
      >
        {GOAL_PREVIEW_PRESETS.map((preset, idx) => {
          const active = idx === selectedIndex;
          return (
            <button
              key={preset.label}
              type="button"
              onClick={() => setSelectedIndex(idx)}
              aria-pressed={active}
              className={`min-h-[36px] flex-1 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap tabular-nums ${
                active
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {preset.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
