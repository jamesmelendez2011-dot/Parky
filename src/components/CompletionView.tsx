import { Check } from 'lucide-react';
import { formatClock, formatDuration } from '../core/time';

export interface CompletionSummaryData {
  taskTitle: string;
  originalAllocatedSeconds: number;
  extensionSeconds: number;
  activeSeconds: number;
}

interface CompletionViewProps {
  summary: CompletionSummaryData;
  isExiting?: boolean;
  onReturnToMyDay: () => void;
}

export function CompletionView({ summary, isExiting = false, onReturnToMyDay }: CompletionViewProps) {
  return (
    <div
      data-testid="completion-screen"
      className={`fixed inset-0 z-40 flex items-center justify-center bg-[var(--bg-app)] px-5 py-8 ${
        isExiting ? 'anim-overlay-out' : 'anim-overlay-in'
      }`}
    >
      <div className="anim-pop-in w-full max-w-md rounded-2xl border border-[var(--emerald-border)] bg-[var(--bg-surface)] p-6 shadow-sm sm:p-8">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-white ring-8 ring-emerald-500/15">
          <Check className="h-6 w-6" strokeWidth={2.75} aria-hidden="true" />
        </div>

        <p className="mt-5 text-xs font-semibold text-[var(--emerald-text)]">Task completed</p>
        <h1 className="mt-1 text-xl font-bold tracking-[-0.02em] leading-snug text-[var(--text-primary)] break-words">
          {summary.taskTitle}
        </h1>

        <dl className="mt-6 space-y-3 border-y border-[var(--border)] py-5 text-sm">
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-[var(--text-muted)]">Original allocation</dt>
            <dd className="font-mono font-medium tabular-nums text-[var(--text-primary)]">
              {formatDuration(summary.originalAllocatedSeconds)}
            </dd>
          </div>
          {summary.extensionSeconds > 0 && (
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-[var(--text-muted)]">Extensions added</dt>
              <dd className="font-mono font-medium tabular-nums text-[var(--text-primary)]">
                +{formatDuration(summary.extensionSeconds)}
              </dd>
            </div>
          )}
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-[var(--text-muted)]">Actual active focus</dt>
            <dd className="font-mono font-semibold tabular-nums text-[var(--text-primary)]">
              {summary.activeSeconds > 0 ? formatClock(summary.activeSeconds) : '0m'}
            </dd>
          </div>
        </dl>

        <button
          type="button"
          onClick={onReturnToMyDay}
          className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[var(--accent)] px-5 py-3 text-sm font-medium text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap"
        >
          Return to My Day
        </button>
      </div>
    </div>
  );
}
