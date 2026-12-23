import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import { DailyGoalBar } from './DailyGoalBar';
import { HistoryCalendar } from './HistoryCalendar';
import { getDayRecord } from '../core/engine';
import {
  formatDuration,
  formatHumanDate,
  shiftLocalDateKey,
} from '../core/time';
import { AppState } from '../core/types';

interface StatisticsViewProps {
  state: AppState;
  selectedDateKey: string;
  todayKey: string;
  nowMs: number;
  onSelectDate: (dateKey: string) => void;
  onOpenCreate: () => void;
}

export function StatisticsView({
  state,
  selectedDateKey,
  todayKey,
  nowMs,
  onSelectDate,
  onOpenCreate,
}: StatisticsViewProps) {
  const record = getDayRecord(state, selectedDateKey, nowMs);
  const isToday = selectedDateKey === todayKey;

  return (
    <main className="anim-view-enter mx-auto max-w-5xl px-4 pb-24 pt-6 sm:px-6 md:pb-12 md:pt-8">
      <div className="mb-6 flex flex-col gap-4 border-b border-[var(--border)] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-[var(--text-muted)]">Daily record</p>
          <h1 className="mt-1 text-2xl font-bold tracking-[-0.025em] text-[var(--text-primary)] sm:text-3xl">
            Statistics
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSelectDate(shiftLocalDateKey(selectedDateKey, -1))}
            aria-label="Previous day"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-hover)]"
          >
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          </button>

          <span
            data-testid="stats-selected-date"
            className="min-w-[160px] text-center text-sm font-medium text-[var(--text-primary)] tabular-nums"
          >
            {formatHumanDate(selectedDateKey, todayKey)}
          </span>

          <button
            type="button"
            onClick={() => onSelectDate(shiftLocalDateKey(selectedDateKey, 1))}
            disabled={isToday}
            aria-label="Next day"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-hover)] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>

          {!isToday && (
            <button
              type="button"
              onClick={() => onSelectDate(todayKey)}
              className="min-h-[44px] rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-surface-hover)] whitespace-nowrap"
            >
              Today
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[336px_1fr] lg:items-start">
        <div className="lg:sticky lg:top-20">
          <HistoryCalendar
            state={state}
            selectedDateKey={selectedDateKey}
            todayKey={todayKey}
            nowMs={nowMs}
            onSelectDate={onSelectDate}
          />
        </div>

        <div key={selectedDateKey} className="anim-pop-in min-w-0">
          <div className="mb-5">
            <DailyGoalBar
              activeSeconds={record.activeFocusSeconds}
              goalSeconds={record.goalSeconds}
              compact
            />
          </div>

          {/* Key Metrics */}
          <section aria-label="Daily metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-5">
              <p className="text-xs font-medium text-[var(--text-muted)]">Tasks completed</p>
              <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[var(--text-primary)]">
                {record.completedTasksCount}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
                {record.plannedTasksCount > 0
                  ? `${record.completedTasksCount} of ${record.plannedTasksCount} planned`
                  : 'No tasks planned'}
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-5">
              <p className="text-xs font-medium text-[var(--text-muted)]">Active focus time</p>
              <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[var(--text-primary)]">
                {formatDuration(record.activeFocusSeconds)}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">
                Excludes paused intervals
              </p>
            </div>

            <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-5">
              <p className="text-xs font-medium text-[var(--text-muted)]">Daily completion rate</p>
              <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[var(--text-primary)]">
                {record.completionRate !== null ? `${record.completionRate}%` : '—'}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)] tabular-nums">
                {record.completionRate !== null
                  ? `${record.completedTasksCount} / ${record.plannedTasksCount} tasks`
                  : 'Requires at least 1 planned task'}
              </p>
            </div>
          </section>

          {/* Breakdown for selected date */}
          <section aria-labelledby="stats-breakdown-heading" className="mt-6">
            <h2
              id="stats-breakdown-heading"
              className="mb-3 text-sm font-semibold text-[var(--text-primary)]"
            >
              Planned vs. actual focus
            </h2>

            {record.tasks.length === 0 ? (
              <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] px-6 py-10 text-center">
                <p className="text-sm font-medium text-[var(--text-primary)]">
                  No tasks recorded for this day
                </p>
                <p className="mt-1 text-xs text-[var(--text-muted)]">
                  Tasks you plan and time limits you set appear here once work begins.
                </p>
                {isToday && (
                  <button
                    type="button"
                    onClick={onOpenCreate}
                    className="mt-4 inline-flex min-h-[44px] items-center rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)]"
                  >
                    Add task for today
                  </button>
                )}
              </div>
            ) : (
              <div className="overflow-x-auto rounded-xl border border-[var(--border)] bg-[var(--bg-surface)]">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-[var(--border)] bg-[var(--bg-surface-muted)] text-xs font-medium text-[var(--text-muted)]">
                    <tr>
                      <th className="px-4 py-3 sm:px-5">Task</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Allocated</th>
                      <th className="px-4 py-3 text-right sm:px-5">Active focus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {record.tasks.map((task) => {
                      const statusText =
                        task.status === 'completed'
                          ? 'Completed'
                          : task.status === 'carried_over'
                          ? 'Carried over'
                          : task.status === 'in_progress'
                          ? 'In progress'
                          : 'To do';

                      return (
                        <tr key={task.id} className="hover:bg-[var(--bg-surface-inset)]">
                          <td className="px-4 py-3.5 font-medium text-[var(--text-primary)] sm:px-5">
                            {task.title}
                          </td>
                          <td className="px-4 py-3.5 text-xs whitespace-nowrap">
                            {task.status === 'completed' ? (
                              <span className="inline-flex items-center gap-1 font-medium text-[var(--emerald-text)]">
                                <Check className="h-3.5 w-3.5 text-emerald-500" strokeWidth={2.75} aria-hidden="true" />
                                <span>Completed</span>
                              </span>
                            ) : (
                              <span className="text-[var(--text-muted)]">{statusText}</span>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-xs tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                            {formatDuration(task.allocatedSeconds)}
                            {task.extensionSeconds > 0 ? ` (+${formatDuration(task.extensionSeconds)})` : ''}
                          </td>
                          <td className="px-4 py-3.5 text-right font-mono text-xs font-medium tabular-nums text-[var(--text-primary)] whitespace-nowrap sm:px-5">
                            {task.activeSeconds > 0 ? formatDuration(task.activeSeconds) : '—'}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
