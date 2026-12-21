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
      className={`fixed inset-0 z-40 flex items-center justify-center bg-white px-5 py-8 ${
        isExiting ? 'anim-overlay-out' : 'anim-overlay-in'
      }`}
    >
      <div className="anim-pop-in w-full max-w-md rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-600 text-white ring-8 ring-emerald-50">
          <Check className="h-6 w-6" strokeWidth={2.75} aria-hidden="true" />
        </div>

        <p className="mt-5 text-xs font-semibold text-emerald-700">Task completed</p>
        <h1 className="mt-1 text-xl font-bold tracking-[-0.02em] leading-snug text-[#111111] break-words">
          {summary.taskTitle}
        </h1>

        <dl className="mt-6 space-y-3 border-y border-[#E5E5E5] py-5 text-sm">
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-[#707070]">Original allocation</dt>
            <dd className="font-mono font-medium tabular-nums text-[#111111]">
              {formatDuration(summary.originalAllocatedSeconds)}
            </dd>
          </div>
          {summary.extensionSeconds > 0 && (
            <div className="flex items-baseline justify-between gap-4">
              <dt className="text-[#707070]">Extensions added</dt>
              <dd className="font-mono font-medium tabular-nums text-[#111111]">
                +{formatDuration(summary.extensionSeconds)}
              </dd>
            </div>
          )}
          <div className="flex items-baseline justify-between gap-4">
            <dt className="text-[#707070]">Actual active focus</dt>
            <dd className="font-mono font-semibold tabular-nums text-[#111111]">
              {summary.activeSeconds > 0 ? formatClock(summary.activeSeconds) : '0m'}
            </dd>
          </div>
        </dl>

        <button
          type="button"
          onClick={onReturnToMyDay}
          className="mt-6 inline-flex min-h-[48px] w-full items-center justify-center rounded-xl bg-[#111111] px-5 py-3 text-sm font-medium text-white transition-colors hover:bg-[#2A2A2A] whitespace-nowrap"
        >
          Return to My Day
        </button>
      </div>
    </div>
  );
}
