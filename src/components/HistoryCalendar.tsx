import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Flame } from 'lucide-react';
import { computeDailyGoalProgress, getDayRecord } from '../core/engine';
import {
  formatDuration,
  formatMonthYear,
  getMonthCalendarCells,
  getMonthKey,
  shiftMonthKey,
} from '../core/time';
import { AppState, GoalTier } from '../core/types';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const TIER_BAR_COLOR: Record<GoalTier, string> = {
  idle: 'bg-transparent',
  started: 'bg-slate-400',
  quarter: 'bg-blue-500',
  half: 'bg-amber-400',
  three_quarters: 'bg-teal-500',
  reached: 'bg-emerald-500',
  exceeded: 'bg-purple-600',
  unstoppable: 'bg-gradient-to-r from-amber-500 via-orange-500 to-red-600',
};

const TIER_CELL_TINT: Record<GoalTier, string> = {
  idle: '',
  started: 'cal-tint-started',
  quarter: 'cal-tint-quarter',
  half: 'cal-tint-half',
  three_quarters: 'cal-tint-three_quarters',
  reached: 'cal-tint-reached',
  exceeded: 'cal-tint-exceeded',
  unstoppable: 'cal-tint-unstoppable',
};

const LEGEND_ITEMS: Array<{ label: string; colorClass: string }> = [
  { label: '25%', colorClass: 'bg-blue-500' },
  { label: '50%', colorClass: 'bg-amber-400' },
  { label: '75%', colorClass: 'bg-teal-500' },
  { label: '100%', colorClass: 'bg-emerald-500' },
  { label: '150%', colorClass: 'bg-purple-600' },
  { label: '200%+', colorClass: 'bg-gradient-to-r from-amber-500 to-red-600' },
];

interface HistoryCalendarProps {
  state: AppState;
  selectedDateKey: string;
  todayKey: string;
  nowMs: number;
  onSelectDate: (dateKey: string) => void;
}

export function HistoryCalendar({
  state,
  selectedDateKey,
  todayKey,
  nowMs,
  onSelectDate,
}: HistoryCalendarProps) {
  const currentMonthKey = getMonthKey(todayKey);
  const [viewMonthKey, setViewMonthKey] = useState<string>(() =>
    getMonthKey(selectedDateKey)
  );

  // Follow selectedDateKey if user navigates across month boundaries via Prev/Next day or Today
  useEffect(() => {
    const targetMonth = getMonthKey(selectedDateKey);
    setViewMonthKey((prev) => (prev === targetMonth ? prev : targetMonth));
  }, [selectedDateKey]);

  const cells = getMonthCalendarCells(viewMonthKey);
  const isAtCurrentMonth = viewMonthKey >= currentMonthKey;

  let monthActiveDays = 0;
  let monthFocusSeconds = 0;
  const cellData = cells.map((cell) => {
    const isFuture = cell.dateKey > todayKey;
    if (isFuture) {
      return { cell, isFuture, tier: 'idle' as GoalTier, fillPercent: 0, plannedCount: 0, activeSeconds: 0 };
    }
    const record = getDayRecord(state, cell.dateKey, nowMs);
    const progress = computeDailyGoalProgress(record.activeFocusSeconds, record.goalSeconds);
    if (cell.inCurrentMonth && record.activeFocusSeconds > 0) {
      monthActiveDays += 1;
      monthFocusSeconds += record.activeFocusSeconds;
    }
    return {
      cell,
      isFuture,
      tier: progress.tier,
      fillPercent: progress.fillPercent,
      plannedCount: record.plannedTasksCount,
      activeSeconds: record.activeFocusSeconds,
    };
  });

  return (
    <section
      aria-label="History calendar"
      data-testid="history-calendar"
      className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-4 sm:p-5"
    >
      {/* Month header */}
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-[var(--text-primary)] tabular-nums">
            {formatMonthYear(viewMonthKey)}
          </h2>
          <p className="mt-0.5 text-[11px] text-[var(--text-muted)] tabular-nums">
            {monthActiveDays > 0
              ? `${monthActiveDays} active ${monthActiveDays === 1 ? 'day' : 'days'} · ${formatDuration(monthFocusSeconds)}`
              : 'No focus time recorded this month'}
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setViewMonthKey((m) => shiftMonthKey(m, -1))}
            aria-label="Previous month"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-hover)]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setViewMonthKey((m) => shiftMonthKey(m, 1))}
            disabled={isAtCurrentMonth}
            aria-label="Next month"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-hover)] disabled:cursor-not-allowed disabled:opacity-35"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Weekday headers */}
      <div className="mt-4 grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS.map((day) => (
          <span
            key={day}
            className="py-1 text-[10px] font-medium uppercase tracking-wide text-[var(--text-faint)]"
          >
            {day}
          </span>
        ))}
      </div>

      {/* Calendar days */}
      <div className="mt-1 grid grid-cols-7 gap-1" role="grid" aria-label={formatMonthYear(viewMonthKey)}>
        {cellData.map(({ cell, isFuture, tier, fillPercent, plannedCount, activeSeconds }) => {
          const isSelected = cell.dateKey === selectedDateKey;
          const isToday = cell.dateKey === todayKey;
          const isFire = tier === 'unstoppable';

          return (
            <button
              key={cell.dateKey}
              type="button"
              disabled={isFuture}
              onClick={() => onSelectDate(cell.dateKey)}
              aria-label={`${cell.dateKey}${activeSeconds > 0 ? `, ${formatDuration(activeSeconds)} focused` : ''}`}
              aria-pressed={isSelected}
              data-testid={`calendar-day-${cell.dateKey}`}
              data-calendar-tier={tier}
              className={`relative flex h-[48px] flex-col items-center justify-between rounded-lg border px-1 py-1.5 transition-colors ${
                !cell.inCurrentMonth ? 'opacity-40' : ''
              } ${
                isSelected
                  ? 'border-[var(--accent)] ring-1 ring-[var(--accent)] ' + (tier !== 'idle' ? TIER_CELL_TINT[tier] : 'bg-[var(--bg-surface-muted)]')
                  : isFuture
                  ? 'cursor-not-allowed border-transparent bg-transparent text-[var(--text-disabled)]'
                  : tier !== 'idle'
                  ? `border-transparent ${TIER_CELL_TINT[tier]} hover:border-[var(--border-strong)]`
                  : 'border-transparent hover:border-[var(--border)] hover:bg-[var(--bg-surface-inset)]'
              }`}
            >
              <span
                className={`flex h-4 items-center gap-0.5 text-xs leading-none tabular-nums ${
                  isSelected || isToday
                    ? 'font-bold text-[var(--text-primary)]'
                    : isFuture
                    ? 'text-[var(--text-disabled)]'
                    : 'font-medium text-[var(--text-primary)]'
                }`}
              >
                <span>{cell.dayNumber}</span>
                {isFire && (
                  <Flame className="h-2.5 w-2.5 shrink-0 fill-orange-500 text-orange-500" aria-hidden="true" />
                )}
              </span>

              {/* Mini tier progress bar */}
              {activeSeconds > 0 ? (
                <span className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--calendar-track)]">
                  <span
                    className={`block h-full rounded-full ${TIER_BAR_COLOR[tier]}`}
                    style={{ width: `${Math.max(18, fillPercent)}%` }}
                  />
                </span>
              ) : plannedCount > 0 && !isFuture ? (
                <span
                  aria-hidden="true"
                  className="h-1.5 w-1.5 rounded-full bg-[var(--border-strong)]"
                />
              ) : isToday ? (
                <span
                  aria-hidden="true"
                  className="h-1 w-4 rounded-full bg-[var(--calendar-mark)]"
                />
              ) : (
                <span className="h-1.5" aria-hidden="true" />
              )}
            </button>
          );
        })}
      </div>

      {/* Color legend */}
      <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t border-[var(--border-subtle)] pt-3">
        {LEGEND_ITEMS.map((item) => (
          <span
            key={item.label}
            className="inline-flex items-center gap-1 text-[10px] font-medium text-[var(--text-muted)] tabular-nums"
          >
            <span
              aria-hidden="true"
              className={`h-2 w-2 rounded-full ${item.colorClass}`}
            />
            <span>{item.label}</span>
          </span>
        ))}
      </div>
    </section>
  );
}
