import { Check, Flame, SlidersHorizontal, Sparkles } from 'lucide-react';
import { computeDailyGoalProgress } from '../core/engine';
import { formatDuration } from '../core/time';
import { GoalTier } from '../core/types';

const MILESTONES = [25, 50, 75, 100];

const TIER_STYLES: Record<
  GoalTier,
  {
    cardClass: string;
    fillClass: string;
    percentClass: string;
    statusClass: string;
    badgeClass?: string;
  }
> = {
  idle: {
    cardClass: 'goal-card-idle',
    fillClass: 'bg-[var(--border-strong)]',
    percentClass: 'goal-text-idle',
    statusClass: 'goal-status-idle',
  },
  // Below 25%: strictly NO animation
  started: {
    cardClass: 'goal-card-started',
    fillClass: 'bg-gradient-to-r from-slate-400 to-slate-600',
    percentClass: 'goal-text-started',
    statusClass: 'goal-status-started',
  },
  // 25%–49%: Blue ocean beach waves
  quarter: {
    cardClass: 'goal-card-quarter',
    fillClass: 'bg-gradient-to-r from-sky-500 to-blue-600',
    percentClass: 'goal-text-quarter',
    statusClass: 'goal-status-quarter',
  },
  // 50%–74%: Amber warm sunbeam golden tide
  half: {
    cardClass: 'goal-card-half',
    fillClass: 'goal-sunbeam-tide',
    percentClass: 'goal-text-half',
    statusClass: 'goal-status-half',
  },
  // 75%–99%: Cyan-teal flowing diagonal stripes
  three_quarters: {
    cardClass: 'goal-card-three_quarters',
    fillClass: 'goal-stripes-flow',
    percentClass: 'goal-text-three_quarters',
    statusClass: 'goal-status-three_quarters',
  },
  // 100%–149%: Emerald luminous sheen sweep + soft green aura pulse
  reached: {
    cardClass: 'goal-card-reached goal-glow-green',
    fillClass: 'bg-gradient-to-r from-emerald-500 to-green-600 goal-sheen-emerald',
    percentClass: 'goal-text-reached',
    statusClass: 'goal-status-reached',
    badgeClass: 'bg-emerald-600 text-white',
  },
  // 150%–199%: Aurora prism flow + twinkling starlight sparkles + violet glow
  exceeded: {
    cardClass: 'goal-card-exceeded goal-glow-violet',
    fillClass:
      'bg-gradient-to-r from-indigo-500 via-purple-600 to-fuchsia-500 goal-prism-flow',
    percentClass: 'goal-text-exceeded',
    statusClass: 'goal-status-exceeded',
    badgeClass: 'bg-gradient-to-br from-indigo-500 to-fuchsia-600 text-white',
  },
  // 200%+: One big continuous flame across the whole bar + ember flow + rising sparks
  unstoppable: {
    cardClass: 'goal-card-unstoppable',
    fillClass:
      'bg-gradient-to-r from-amber-400 via-orange-500 to-red-600 goal-ember-flow',
    percentClass: 'goal-text-unstoppable',
    statusClass: 'goal-status-unstoppable',
    badgeClass: 'bg-gradient-to-br from-amber-500 to-red-600 text-white',
  },
};

const MILESTONE_ACTIVE_TEXT: Record<number, string> = {
  25: 'font-semibold goal-text-quarter',
  50: 'font-semibold goal-text-half',
  75: 'font-semibold goal-text-three_quarters',
};

/** Layered animated ocean waves lapping inside the 25%–49% blue bar */
function OceanWaveLayer() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Back slower crest */}
      <svg
        className="goal-wave-back absolute bottom-0 left-0 h-full w-[200%]"
        viewBox="0 0 200 16"
        preserveAspectRatio="none"
      >
        <path
          d="M0 9 Q12.5 2 25 9 T50 9 T75 9 T100 9 T125 9 T150 9 T175 9 T200 9 L200 16 L0 16 Z"
          fill="rgba(255,255,255,0.22)"
        />
      </svg>
      {/* Front faster wave with subtle foam lip */}
      <svg
        className="goal-wave-front absolute bottom-0 left-0 h-full w-[200%]"
        viewBox="0 0 200 16"
        preserveAspectRatio="none"
      >
        <path
          d="M0 10 Q12.5 3 25 10 T50 10 T75 10 T100 10 T125 10 T150 10 T175 10 T200 10 L200 16 L0 16 Z"
          fill="rgba(186,230,253,0.42)"
        />
        <path
          d="M0 10 Q12.5 3 25 10 T50 10 T75 10 T100 10 T125 10 T150 10 T175 10 T200 10"
          fill="none"
          stroke="rgba(255,255,255,0.72)"
          strokeWidth="1.2"
        />
      </svg>
    </div>
  );
}

/** Twinkling tiny starlight sparkles inside the 150%–199% aurora bar */
function PrismSparkleLayer() {
  const stars = [
    { left: '14%', top: '30%', delay: '0s', size: 'h-1.5 w-1.5' },
    { left: '34%', top: '65%', delay: '0.45s', size: 'h-1 w-1' },
    { left: '54%', top: '28%', delay: '0.9s', size: 'h-1.5 w-1.5' },
    { left: '72%', top: '62%', delay: '0.25s', size: 'h-1.5 w-1.5' },
    { left: '89%', top: '32%', delay: '0.7s', size: 'h-1 w-1' },
  ];

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {stars.map((s, idx) => (
        <span
          key={idx}
          className={`goal-twinkle absolute rounded-full bg-white shadow-[0_0_4px_rgba(255,255,255,0.95)] ${s.size}`}
          style={{
            left: s.left,
            top: s.top,
            animationDelay: s.delay,
          }}
        />
      ))}
    </div>
  );
}

/** ONE big continuous expansive flame sheet spanning the entire width of the 200%+ bar */
function FullBarFlameSheet() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-[6px] z-20 h-[36px] overflow-visible"
    >
      {/* Back deep crimson continuous blaze */}
      <svg
        className="goal-flame-back absolute inset-x-0 bottom-0 h-[36px] w-full overflow-visible"
        viewBox="0 0 400 40"
        preserveAspectRatio="none"
        style={{ filter: 'drop-shadow(0 -3px 7px rgba(239,68,68,0.65))' }}
      >
        <defs>
          <linearGradient id="parky-flame-back" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#dc2626" stopOpacity="1" />
            <stop offset="52%" stopColor="#ea580c" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#f97316" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0 40 C6 22 14 28 20 14 C27 2 36 22 44 9 C52 22 60 5 70 15 C80 1 90 22 100 8 C110 21 119 3 130 13 C140 25 150 5 160 12 C170 1 180 21 190 7 C200 23 210 4 220 14 C230 2 240 22 250 9 C260 24 270 5 280 12 C290 1 300 21 310 8 C320 23 330 3 340 13 C350 23 360 6 370 14 C380 3 392 22 400 40 Z"
          fill="url(#parky-flame-back)"
        />
      </svg>

      {/* Mid vibrant orange continuous wave of fire */}
      <svg
        className="goal-flame-mid absolute inset-x-0 bottom-0 h-[28px] w-full overflow-visible"
        viewBox="0 0 400 32"
        preserveAspectRatio="none"
        style={{ filter: 'drop-shadow(0 -1px 5px rgba(249,115,22,0.75))' }}
      >
        <defs>
          <linearGradient id="parky-flame-mid" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#f97316" stopOpacity="1" />
            <stop offset="60%" stopColor="#fb923c" stopOpacity="0.96" />
            <stop offset="100%" stopColor="#fde047" stopOpacity="0.12" />
          </linearGradient>
        </defs>
        <path
          d="M0 32 C10 15 18 24 28 10 C38 2 48 21 58 8 C68 22 78 5 90 13 C102 2 112 20 124 9 C136 22 146 6 158 11 C170 2 182 20 194 7 C206 21 218 4 230 12 C242 22 254 5 266 9 C278 20 290 3 302 11 C314 22 326 6 338 10 C350 2 362 19 374 9 C384 19 394 17 400 32 Z"
          fill="url(#parky-flame-mid)"
        />
      </svg>

      {/* Hot inner bright yellow-white core */}
      <svg
        className="goal-flame-core absolute inset-x-0 bottom-0 h-[16px] w-full overflow-visible"
        viewBox="0 0 400 20"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="parky-flame-core" x1="0" y1="1" x2="0" y2="0">
            <stop offset="0%" stopColor="#fef08a" stopOpacity="0.98" />
            <stop offset="65%" stopColor="#facc15" stopOpacity="0.72" />
            <stop offset="100%" stopColor="#fb923c" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path
          d="M0 20 C14 9 24 15 38 7 C52 2 66 14 80 6 C94 15 108 3 122 8 C136 15 150 4 166 7 C182 15 196 3 212 8 C228 15 242 4 258 7 C274 15 288 3 304 8 C320 15 334 5 350 7 C366 14 382 6 400 20 Z"
          fill="url(#parky-flame-core)"
        />
      </svg>

      {/* Subtle drifting sparks rising from the unified blaze */}
      {[10, 26, 44, 61, 78, 92].map((pct, idx) => (
        <span
          key={pct}
          className="goal-spark absolute bottom-[14px] h-1.5 w-1.5 rounded-full bg-amber-300 shadow-[0_0_5px_rgba(251,191,36,0.95)]"
          style={{
            left: `${pct}%`,
            animationDelay: `${idx * 0.24}s`,
          }}
        />
      ))}
    </div>
  );
}

interface DailyGoalBarProps {
  activeSeconds: number;
  goalSeconds: number;
  onEditGoal?: () => void;
  compact?: boolean;
}

export function DailyGoalBar({
  activeSeconds,
  goalSeconds,
  onEditGoal,
  compact = false,
}: DailyGoalBarProps) {
  const progress = computeDailyGoalProgress(activeSeconds, goalSeconds);
  const style = TIER_STYLES[progress.tier];
  const isUnstoppable = progress.tier === 'unstoppable';
  const isExceeded = progress.tier === 'exceeded';
  const isQuarter = progress.tier === 'quarter';
  const isReachedOrMore = progress.percent >= 100;

  return (
    <section
      aria-label="Daily focus goal"
      data-testid="daily-goal-bar"
      data-goal-tier={progress.tier}
      data-goal-percent={progress.percent}
      className={`rounded-xl border transition-colors duration-300 ${style.cardClass} ${
        compact ? 'p-4' : 'mb-6 p-4 sm:px-5'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          {isUnstoppable ? (
            <span
              className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full shadow-sm ${style.badgeClass ?? ''}`}
            >
              <Flame className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            </span>
          ) : isExceeded ? (
            <span
              className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full shadow-sm ${style.badgeClass ?? ''}`}
            >
              <Sparkles className="h-3 w-3" aria-hidden="true" />
            </span>
          ) : isReachedOrMore ? (
            <span
              className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${style.badgeClass ?? 'bg-emerald-600 text-white'}`}
            >
              <Check className="h-3 w-3" strokeWidth={3} aria-hidden="true" />
            </span>
          ) : null}
          <h2 className="text-sm font-semibold text-[var(--text-primary)] whitespace-nowrap">
            Daily goal
          </h2>
          <span
            className={`hidden sm:inline text-xs font-medium whitespace-nowrap ${style.statusClass}`}
          >
            {progress.statusLabel}
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <p className="hidden sm:block font-mono text-xs tabular-nums text-[var(--text-secondary)]">
            <span className="font-semibold text-[var(--text-primary)]">
              {formatDuration(progress.activeSeconds)}
            </span>
            <span aria-hidden="true"> / </span>
            <span>{formatDuration(progress.goalSeconds)}</span>
          </p>
          <span
            data-testid="daily-goal-percent"
            className={`font-mono text-xs font-bold tabular-nums ${style.percentClass}`}
          >
            {progress.percent}%
          </span>
          {onEditGoal && (
            <button
              type="button"
              onClick={onEditGoal}
              aria-label="Edit daily focus goal"
              className="inline-flex min-h-[30px] items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)] whitespace-nowrap"
            >
              <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
              <span>Goal</span>
            </button>
          )}
        </div>
      </div>

      {/* Compact mobile-only status & time readout row */}
      <div className="mt-1 flex items-baseline justify-between gap-2 sm:hidden">
        <span className={`text-xs font-medium ${style.statusClass}`}>
          {progress.statusLabel}
        </span>
        <p className="font-mono text-xs tabular-nums text-[var(--text-secondary)]">
          <span className="font-semibold text-[var(--text-primary)]">
            {formatDuration(progress.activeSeconds)}
          </span>
          <span aria-hidden="true"> / </span>
          <span>{formatDuration(progress.goalSeconds)}</span>
        </p>
      </div>

      {/* Progress track + milestones + unified flame sheet at 200%+ */}
      <div className={isUnstoppable ? 'mt-9' : 'mt-3.5'}>
        <div className="relative">
          {isUnstoppable && <FullBarFlameSheet />}

          <div
            role="progressbar"
            aria-valuenow={progress.percent}
            aria-valuemin={0}
            aria-valuemax={200}
            aria-label={`Daily focus goal progress: ${progress.percent}%`}
            className={`relative z-10 h-3.5 w-full overflow-hidden rounded-full ${
              isUnstoppable ? 'goal-track-unstoppable' : 'bg-[var(--track-bg)]'
            }`}
          >
            {/* Filled progress bar */}
            <div
              className={`relative h-full overflow-hidden rounded-full transition-[width] duration-500 ease-out ${style.fillClass}`}
              style={{ width: `${progress.fillPercent}%` }}
            >
              {isQuarter && <OceanWaveLayer />}
              {isExceeded && <PrismSparkleLayer />}
            </div>

            {/* Subtle milestone tick marks inside the track */}
            {MILESTONES.slice(0, 3).map((mark) => (
              <span
                key={mark}
                aria-hidden="true"
                className={`pointer-events-none absolute top-0 h-full w-[1.5px] ${
                  progress.percent >= mark ? 'bg-white/60' : 'bg-[var(--calendar-track)]'
                }`}
                style={{ left: `${mark}%` }}
              />
            ))}
          </div>
        </div>

        {/* Percentage milestone labels centered under their exact tick marks */}
        <div className="relative mt-1.5 h-4 text-[10px] font-mono tabular-nums">
          <span className="absolute left-0 top-0 text-[var(--text-muted)]">0%</span>
          {MILESTONES.slice(0, 3).map((mark) => {
            const reached = progress.percent >= mark;
            return (
              <span
                key={mark}
                style={{ left: `${mark}%` }}
                className={`absolute top-0 -translate-x-1/2 ${
                  reached
                    ? MILESTONE_ACTIVE_TEXT[mark] ?? 'font-semibold text-[var(--text-primary)]'
                    : 'text-[var(--text-faint)]'
                }`}
              >
                {mark}%
              </span>
            );
          })}
          <span
            className={`absolute right-0 top-0 ${
              isUnstoppable
                ? 'inline-flex items-center gap-0.5 font-bold goal-text-unstoppable'
                : isExceeded
                ? 'font-bold goal-text-exceeded'
                : isReachedOrMore
                ? 'font-bold goal-text-reached'
                : 'text-[var(--text-muted)]'
            }`}
          >
            {isUnstoppable ? (
              <>
                <Flame
                  className="h-3 w-3 fill-orange-500 text-orange-500"
                  aria-hidden="true"
                />
                <span>200%+</span>
              </>
            ) : isExceeded ? (
              '150%+'
            ) : (
              '100%'
            )}
          </span>
        </div>
      </div>
    </section>
  );
}
