import { FormEvent, useMemo, useState } from 'react';
import { ArrowRight, Check } from 'lucide-react';
import { AppTheme } from '../../core/types';
import {
  PLAN_INTENT_LABELS,
  PlanIntent,
  WAITLIST_CAPACITY,
  WAITLIST_NOTE_MAX_LENGTH,
  WaitlistEntry,
  addWaitlistEntry,
  computeWaitlistSummary,
} from '../../core/waitlist';
import { ThemeBrandLogo } from '../ThemeBrandLogo';
import {
  GoalBarInteractivePreview,
  HeroFocusPreview,
  ScheduleBlockPreview,
} from './WaitlistPreviewCard';

interface WaitlistPageProps {
  entries: WaitlistEntry[];
  onEntriesChange: (entries: WaitlistEntry[]) => void;
  theme: AppTheme;
  onThemeChange: (theme: AppTheme) => void;
  onNavigate: (path: string) => void;
}

const PLAN_OPTIONS: { value: PlanIntent; label: string; detail: string }[] = [
  { value: 'monthly_5', label: '$5 / month', detail: 'Flexible early plan' },
  { value: 'lifetime_39', label: '$39 one-time', detail: 'Founding lifetime key' },
  { value: 'free', label: 'Prefer free', detail: 'Notify me at launch' },
];

const THEME_OPTIONS: { value: AppTheme; label: string }[] = [
  { value: 'white', label: 'White' },
  { value: 'gray', label: 'Gray' },
  { value: 'black', label: 'Black' },
];

const FAQ_ITEMS = [
  {
    q: 'Does claiming a spot charge me anything today?',
    a: 'No. Entering your email only reserves one of the 50 founding spots and helps gauge which pricing option people actually want. Nothing is charged today.',
  },
  {
    q: 'Why only 50 founding spots?',
    a: 'Keeping the first group small lets me gather direct feedback from real daily users, fix rough edges quickly, and validate whether Parky solves a problem worth paying for.',
  },
  {
    q: 'Is the app already built?',
    a: 'Yes. Every preview on this page is rendered from the real Parky interface—including fixed time limits, scheduled blocks, White/Gray/Black themes, and animated daily goal tiers.',
  },
];

export function WaitlistPage({
  entries,
  onEntriesChange,
  theme,
  onThemeChange,
  onNavigate,
}: WaitlistPageProps) {
  const [email, setEmail] = useState('');
  const [planIntent, setPlanIntent] = useState<PlanIntent>('lifetime_39');
  const [note, setNote] = useState('');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [claimedEntry, setClaimedEntry] = useState<WaitlistEntry | null>(null);

  const summary = useMemo(
    () => computeWaitlistSummary(entries, WAITLIST_CAPACITY),
    [entries]
  );

  const filledPercent = Math.min(
    100,
    Math.round((summary.total / summary.capacity) * 100)
  );

  const scrollToSignup = () => {
    const el = document.getElementById('signup');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    window.setTimeout(() => {
      document.getElementById('waitlist-email')?.focus({ preventScroll: true });
    }, 350);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    const result = addWaitlistEntry(entries, {
      email,
      planIntent,
      note,
    });

    if (!result.ok) {
      setErrorMessage(result.message);
      return;
    }

    onEntriesChange(result.entries);
    setClaimedEntry(result.entry);
    setEmail('');
    setNote('');
  };

  return (
    <div className="min-h-screen bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* Three-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg-nav)] backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6 h-16">
          <a
            href="/waitlist"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="inline-flex items-center whitespace-nowrap shrink-0"
            aria-label="Parky Founding 50"
          >
            <ThemeBrandLogo variant="horizontal" />
          </a>

          <nav
            aria-label="Waitlist sections"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-[var(--text-secondary)]"
          >
            <a
              href="#how-it-works"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[var(--text-primary)] hover:underline underline-offset-4"
            >
              How It Works
            </a>
            <a
              href="#preview"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[var(--text-primary)] hover:underline underline-offset-4"
            >
              Preview
            </a>
            <a
              href="#offer"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[var(--text-primary)] hover:underline underline-offset-4"
            >
              Offer
            </a>
            <a
              href="#faq"
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[var(--text-primary)] hover:underline underline-offset-4"
            >
              FAQ
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={scrollToSignup}
              className="min-h-[40px] rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap shrink-0"
            >
              Claim a Spot
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 sm:px-6">
        {/* Hero */}
        <section className="py-12 sm:py-20 lg:py-24">
          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="flex flex-col justify-center lg:col-span-7">
              <p className="text-xs sm:text-sm font-medium text-[var(--text-muted)] tabular-nums">
                <span>Founding 50</span>
                <span aria-hidden="true"> · </span>
                <span>
                  {summary.isFull
                    ? 'All spots claimed'
                    : `${summary.remaining} of ${summary.capacity} spots left`}
                </span>
                <span aria-hidden="true"> · </span>
                <span>$0 today</span>
              </p>

              <h1
                className="mt-4 max-w-2xl font-semibold tracking-tight text-[var(--text-primary)] leading-[1.08]"
                style={{
                  fontSize: 'clamp(2.25rem, 4.4vw, 3.75rem)',
                  textWrap: 'balance',
                }}
              >
                Finish important work in the time you actually set.
              </h1>

              <p className="mt-5 max-w-xl text-base leading-relaxed text-[var(--text-secondary)]">
                Parky is a quiet focus timer built around Parkinson&rsquo;s Law:
                give every task a clear time limit, focus on one thing at a time,
                or schedule a full work block that tracks automatically.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={scrollToSignup}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-6 py-2.5 text-sm font-medium text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap"
                >
                  <span>
                    {summary.isFull ? 'View waitlist status' : 'Claim your founding spot'}
                  </span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <a
                  href="#preview"
                  className="inline-flex min-h-[44px] items-center text-sm font-medium text-[var(--text-secondary)] underline underline-offset-4 transition-colors hover:text-[var(--text-primary)] whitespace-nowrap"
                >
                  Explore real preview
                </a>
              </div>
            </div>

            <div className="lg:col-span-5">
              <HeroFocusPreview />
            </div>
          </div>

          {/* Full-width compact metrics row below hero split */}
          <div className="mt-14 grid grid-cols-2 gap-6 border-t border-[var(--border)] pt-8 sm:grid-cols-4">
            <div>
              <p className="font-mono text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
                {summary.remaining}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">Spots remaining</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
                {summary.capacity}
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">Founding cap</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
                3
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">App color themes</p>
            </div>
            <div>
              <p className="font-mono text-2xl font-semibold tabular-nums text-[var(--text-primary)]">
                $0
              </p>
              <p className="mt-1 text-xs text-[var(--text-muted)]">Due to reserve</p>
            </div>
          </div>
        </section>

        {/* Capabilities Bento Grid */}
        <section
          id="how-it-works"
          className="scroll-mt-20 border-t border-[var(--border)] py-16 sm:py-20"
        >
          <div className="max-w-xl">
            <h2
              className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)]"
              style={{ textWrap: 'balance' }}
            >
              Designed for focus, not endless task lists.
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
              Every block below uses the exact components running inside Parky—no
              mockup screenshots or separate marketing theme.
            </p>
          </div>

          <div
            id="preview"
            className="mt-10 grid scroll-mt-24 grid-cols-1 gap-6 lg:grid-cols-3"
          >
            <article className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-6 sm:p-7 lg:col-span-2">
              <p className="text-xs font-medium text-[var(--text-muted)]">
                01. Daily Focus Goal Tiers
              </p>
              <h3 className="mt-2 text-xl font-semibold tracking-tight text-[var(--text-primary)]">
                Real visual momentum as your day adds up
              </h3>
              <p className="mt-2 max-w-xl text-sm leading-relaxed text-[var(--text-secondary)]">
                Tap a percentage below to see the exact live Daily Goal Bar inside
                Parky progress from calm waves at 25% to full flame beyond 200%.
              </p>
              <div className="mt-6">
                <GoalBarInteractivePreview />
              </div>
            </article>

            <article className="flex flex-col justify-between rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-6 sm:p-7">
              <div>
                <p className="text-xs font-medium text-[var(--text-muted)]">
                  02. Scheduled Work Blocks
                </p>
                <h3 className="mt-2 text-xl font-semibold tracking-tight text-[var(--text-primary)]">
                  Set start and end hours once
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                  Log a 9-to-5 shift or study block with Parky&rsquo;s wheel picker.
                  Time counts automatically whether the app is open or closed.
                </p>
              </div>
              <div className="mt-6">
                <ScheduleBlockPreview />
              </div>
            </article>

            <article className="rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-6 sm:p-7 lg:col-span-3">
              <div className="grid grid-cols-1 gap-8 md:grid-cols-3 md:items-center">
                <div className="md:col-span-2">
                  <p className="text-xs font-medium text-[var(--text-muted)]">
                    03. Intentional Restraint
                  </p>
                  <h3 className="mt-2 text-xl font-semibold tracking-tight text-[var(--text-primary)]">
                    One active task, three distraction-free themes
                  </h3>
                  <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
                    Switch cleanly between White, Gray, and Black in Settings with
                    matching typography and logo contrast. Quiet notifications keep
                    your timer visible without constant vibration spam.
                  </p>
                </div>
                <div className="flex items-center md:justify-end">
                  <div
                    role="group"
                    aria-label="Preview theme mode"
                    className="inline-flex items-center gap-1 rounded-lg bg-[var(--bg-surface-muted)] p-1"
                  >
                    {THEME_OPTIONS.map((opt) => {
                      const active = theme === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => onThemeChange(opt.value)}
                          aria-pressed={active}
                          className={`min-h-[38px] rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                              : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </article>
          </div>
        </section>

        {/* Founding Offer */}
        <section
          id="offer"
          className="scroll-mt-20 border-t border-[var(--border)] py-16 sm:py-20"
        >
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <h2
                className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)]"
                style={{ textWrap: 'balance' }}
              >
                What the first 50 members get.
              </h2>
              <p className="mt-3 text-base leading-relaxed text-[var(--text-secondary)]">
                No payment is collected today. I am validating demand and pricing
                with a small group before opening public access.
              </p>
            </div>
            <div className="divide-y divide-[var(--border)] border-y border-[var(--border)] lg:col-span-7">
              <div className="py-5">
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  Early web & Android access
                </h3>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  Receive the invite link before public release along with setup tips
                  for live timer notifications.
                </p>
              </div>
              <div className="py-5">
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  Locked-in founding pricing
                </h3>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  Tell me whether $5/month or a $39 one-time founding pass fits best.
                  First-wave members keep early pricing when billing launches.
                </p>
              </div>
              <div className="py-5">
                <h3 className="text-base font-semibold text-[var(--text-primary)]">
                  Direct input on what gets built next
                </h3>
                <p className="mt-1 text-sm text-[var(--text-secondary)]">
                  Share the one habit or task you procrastinate on most so future
                  updates stay focused on what helps real users finish work.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Sign-Up Form */}
        <section
          id="signup"
          className="scroll-mt-20 border-t border-[var(--border)] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-xl">
            <div className="text-center">
              <p className="text-xs font-medium text-[var(--text-muted)] tabular-nums">
                {summary.total} / {summary.capacity} spots claimed
              </p>
              <h2
                className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)]"
                style={{ textWrap: 'balance' }}
              >
                {summary.isFull
                  ? 'All 50 founding spots are claimed.'
                  : 'Reserve your founding spot.'}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                {summary.isFull
                  ? 'Thank you for the response. The first cohort is now full.'
                  : 'Leave your email and pick the plan you would realistically pay for. Takes under 20 seconds.'}
              </p>
            </div>

            <div className="mt-6 h-1.5 w-full overflow-hidden rounded-full bg-[var(--track-bg)]">
              <div
                className="h-full rounded-full bg-[var(--progress-fill)] transition-[width] duration-300"
                style={{ width: `${filledPercent}%` }}
              />
            </div>

            <div className="mt-8 rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-6 sm:p-8">
              {claimedEntry ? (
                <div className="text-center" role="status" aria-live="polite">
                  <div className="mx-auto inline-flex h-11 w-11 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)]">
                    <Check className="h-5 w-5" strokeWidth={2.5} aria-hidden="true" />
                  </div>
                  <h3 className="mt-4 text-xl font-semibold text-[var(--text-primary)] tabular-nums">
                    You&rsquo;re founding spot #{claimedEntry.spotNumber} of{' '}
                    {summary.capacity}
                  </h3>
                  <p className="mt-2 text-sm text-[var(--text-secondary)]">
                    Saved for <span className="font-medium text-[var(--text-primary)]">{claimedEntry.email}</span>
                    <span aria-hidden="true"> · </span>
                    <span>{PLAN_INTENT_LABELS[claimedEntry.planIntent]}</span>
                  </p>
                  <p className="mt-3 text-xs text-[var(--text-muted)]">
                    No charge today. You can view your saved entry in the Owner List
                    below.
                  </p>
                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    {!summary.isFull && (
                      <button
                        type="button"
                        onClick={() => setClaimedEntry(null)}
                        className="min-h-[42px] rounded-lg border border-[var(--border)] bg-[var(--bg-surface-muted)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] whitespace-nowrap"
                      >
                        Add another email
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onNavigate('/waitlist/admin')}
                      className="min-h-[42px] rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap"
                    >
                      Open owner list
                    </button>
                  </div>
                </div>
              ) : summary.isFull ? (
                <div className="text-center py-4">
                  <p className="text-sm text-[var(--text-secondary)]">
                    All {summary.capacity} founding spots are currently filled. You
                    can review the collected sign-ups inside the owner list.
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('/waitlist/admin')}
                    className="mt-5 min-h-[42px] rounded-lg bg-[var(--accent)] px-5 py-2 text-sm font-medium text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap"
                  >
                    Open owner list
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmit} noValidate className="space-y-6">
                  <div>
                    <label
                      htmlFor="waitlist-email"
                      className="block text-sm font-medium text-[var(--text-primary)]"
                    >
                      Email address
                    </label>
                    <input
                      id="waitlist-email"
                      type="email"
                      autoComplete="email"
                      required
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="you@example.com"
                      aria-invalid={Boolean(errorMessage)}
                      aria-describedby={errorMessage ? 'waitlist-error' : undefined}
                      className="mt-2 block min-h-[44px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface-inset)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-faint)] transition-colors focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>

                  <div>
                    <span className="block text-sm font-medium text-[var(--text-primary)]">
                      Would you pay for Parky once launched?
                    </span>
                    <div
                      role="radiogroup"
                      aria-label="Preferred launch pricing"
                      className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3"
                    >
                      {PLAN_OPTIONS.map((option) => {
                        const selected = planIntent === option.value;
                        return (
                          <button
                            key={option.value}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            onClick={() => setPlanIntent(option.value)}
                            className={`flex min-h-[56px] flex-col items-start justify-center rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                              selected
                                ? 'border-[var(--accent)] bg-[var(--bg-surface-muted)] text-[var(--text-primary)]'
                                : 'border-[var(--border)] bg-[var(--bg-surface-inset)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                            }`}
                          >
                            <span className="text-sm font-semibold tabular-nums whitespace-nowrap">
                              {option.label}
                            </span>
                            <span className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                              {option.detail}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <label
                        htmlFor="waitlist-note"
                        className="block text-sm font-medium text-[var(--text-primary)]"
                      >
                        What task do you put off most?{' '}
                        <span className="font-normal text-[var(--text-muted)]">
                          (Optional)
                        </span>
                      </label>
                      <span className="text-[11px] font-mono tabular-nums text-[var(--text-faint)]">
                        {note.length}/{WAITLIST_NOTE_MAX_LENGTH}
                      </span>
                    </div>
                    <textarea
                      id="waitlist-note"
                      rows={3}
                      maxLength={WAITLIST_NOTE_MAX_LENGTH}
                      value={note}
                      onChange={(e) => {
                        setNote(e.target.value);
                        if (errorMessage) setErrorMessage(null);
                      }}
                      placeholder="Example: writing proposals, studying, finishing weekly reports..."
                      className="mt-2 block w-full resize-none rounded-lg border border-[var(--border)] bg-[var(--bg-surface-inset)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-faint)] transition-colors focus:border-[var(--accent)] focus:outline-none"
                    />
                  </div>

                  {errorMessage && (
                    <p
                      id="waitlist-error"
                      role="alert"
                      className="rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-3.5 py-2.5 text-sm text-[var(--danger-text)]"
                    >
                      {errorMessage}
                    </p>
                  )}

                  <button
                    type="submit"
                    className="inline-flex min-h-[46px] w-full items-center justify-center rounded-lg bg-[var(--accent)] px-6 py-2.5 text-sm font-medium text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap"
                  >
                    Reserve Spot #{summary.total + 1} of {summary.capacity}
                  </button>

                  <p className="text-center text-xs text-[var(--text-muted)]">
                    No spam and no card required. Entries are currently saved in this
                    browser only until a cloud database is connected.
                  </p>
                </form>
              )}
            </div>
          </div>
        </section>

        {/* FAQ */}
        <section
          id="faq"
          className="scroll-mt-20 border-t border-[var(--border)] py-16 sm:py-20"
        >
          <div className="mx-auto max-w-2xl">
            <h2 className="text-2xl font-semibold tracking-tight text-[var(--text-primary)]">
              Frequently asked questions
            </h2>
            <div className="mt-6 divide-y divide-[var(--border)] border-y border-[var(--border)]">
              {FAQ_ITEMS.map((item) => (
                <details key={item.q} className="group py-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm sm:text-base font-medium text-[var(--text-primary)]">
                    <span>{item.q}</span>
                    <span
                      aria-hidden="true"
                      className="text-lg leading-none text-[var(--text-muted)] transition-transform group-open:rotate-45"
                    >
                      +
                    </span>
                  </summary>
                  <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
                    {item.a}
                  </p>
                </details>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[var(--border)] py-10">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 px-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex items-center gap-6">
            <ThemeBrandLogo variant="horizontal" />
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/');
              }}
              className="text-sm text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] whitespace-nowrap"
            >
              Open Parky app
            </a>
            <a
              href="/waitlist/admin"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/waitlist/admin');
              }}
              className="text-sm text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] whitespace-nowrap"
            >
              Owner list
            </a>
          </div>

          <div
            role="group"
            aria-label="Waitlist color theme"
            className="inline-flex w-fit items-center gap-1 rounded-lg bg-[var(--bg-surface-muted)] p-1"
          >
            {THEME_OPTIONS.map((opt) => {
              const active = theme === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => onThemeChange(opt.value)}
                  aria-pressed={active}
                  className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </footer>
    </div>
  );
}
