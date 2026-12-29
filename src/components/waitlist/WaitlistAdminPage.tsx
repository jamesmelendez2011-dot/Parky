import { useMemo, useState } from 'react';
import { Check, Copy, Download, Search, Trash2 } from 'lucide-react';
import { AppTheme } from '../../core/types';
import {
  PLAN_INTENT_LABELS,
  PlanIntent,
  WAITLIST_CAPACITY,
  WaitlistEntry,
  buildWaitlistCsv,
  computeWaitlistSummary,
  filterWaitlistEntries,
  removeWaitlistEntry,
} from '../../core/waitlist';
import { ThemeBrandLogo } from '../ThemeBrandLogo';

interface WaitlistAdminPageProps {
  entries: WaitlistEntry[];
  onEntriesChange: (entries: WaitlistEntry[]) => void;
  theme: AppTheme;
  onThemeChange: (theme: AppTheme) => void;
  onNavigate: (path: string) => void;
}

const FILTER_TABS: { value: PlanIntent | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'monthly_5', label: '$5 / month' },
  { value: 'lifetime_39', label: '$39 one-time' },
  { value: 'free', label: 'Prefer free' },
];

const THEME_OPTIONS: { value: AppTheme; label: string }[] = [
  { value: 'white', label: 'White' },
  { value: 'gray', label: 'Gray' },
  { value: 'black', label: 'Black' },
];

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export function WaitlistAdminPage({
  entries,
  onEntriesChange,
  theme,
  onThemeChange,
  onNavigate,
}: WaitlistAdminPageProps) {
  const [planFilter, setPlanFilter] = useState<PlanIntent | 'all'>('all');
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const summary = useMemo(
    () => computeWaitlistSummary(entries, WAITLIST_CAPACITY),
    [entries]
  );

  const visibleEntries = useMemo(
    () => filterWaitlistEntries(entries, planFilter, query),
    [entries, planFilter, query]
  );

  const handleExportCsv = () => {
    const csv = buildWaitlistCsv(entries);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'parky-founding-50-waitlist.csv';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const handleCopyAll = async () => {
    if (visibleEntries.length === 0) return;
    const text = visibleEntries.map((item) => item.email).join(', ');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable in restricted environments
    }
  };

  const handleRemove = (id: string) => {
    onEntriesChange(removeWaitlistEntry(entries, id));
  };

  const handleClearAll = () => {
    onEntriesChange([]);
    setConfirmClear(false);
  };

  return (
    <div className="min-h-screen bg-[var(--bg-app)] text-[var(--text-primary)]">
      {/* Three-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg-nav)] backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 sm:gap-8 px-4 sm:px-6">
          <a
            href="/waitlist"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/waitlist');
            }}
            className="inline-flex items-center whitespace-nowrap shrink-0"
            aria-label="Back to Parky waitlist"
          >
            <ThemeBrandLogo variant="horizontal" />
          </a>

          <nav
            aria-label="Owner list navigation"
            className="flex items-center gap-5 sm:gap-7 text-sm font-medium text-[var(--text-secondary)]"
          >
            <a
              href="/waitlist"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/waitlist');
              }}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[var(--text-primary)] hover:underline underline-offset-4"
            >
              Waitlist Page
            </a>
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onNavigate('/');
              }}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[var(--text-primary)] hover:underline underline-offset-4"
            >
              Open App
            </a>
          </nav>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={entries.length === 0}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export CSV</span>
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[var(--text-primary)]">
              Founding 50 sign-ups
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)]">
              Entries are saved locally in this browser because cloud setup was
              skipped. To collect emails from other people&rsquo;s devices, connect
              a cloud database later.
            </p>
          </div>
          {entries.length > 0 && (
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCopyAll}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] whitespace-nowrap"
              >
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy all emails</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--danger-text)] transition-colors hover:border-[var(--danger-border)] hover:bg-[var(--danger-bg)] whitespace-nowrap"
              >
                Clear list
              </button>
            </div>
          )}
        </div>

        {/* Summary KPI Strip */}
        <section
          aria-label="Waitlist metrics"
          className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-3"
        >
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-5">
            <p className="text-xs font-medium text-[var(--text-muted)]">Spots claimed</p>
            <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[var(--text-primary)]">
              {summary.total}
              <span className="text-lg font-normal text-[var(--text-muted)]">
                {' '}
                / {summary.capacity}
              </span>
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-5">
            <p className="text-xs font-medium text-[var(--text-muted)]">Willing to pay</p>
            <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[var(--text-primary)]">
              {summary.paidPercent}%
              <span className="ml-2 text-sm font-normal text-[var(--text-muted)]">
                ({summary.paidCount} of {summary.total})
              </span>
            </p>
          </div>
          <div className="rounded-xl border border-[var(--border)] bg-[var(--bg-surface)] p-5">
            <p className="text-xs font-medium text-[var(--text-muted)]">
              Spots remaining
            </p>
            <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-[var(--text-primary)]">
              {summary.remaining}
            </p>
          </div>
        </section>

        {/* Filters & Search */}
        <div className="mt-8 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div
            role="tablist"
            aria-label="Filter sign-ups by plan choice"
            className="flex flex-wrap items-center gap-1 rounded-lg bg-[var(--bg-surface-muted)] p-1 w-fit"
          >
            {FILTER_TABS.map((tab) => {
              const active = planFilter === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setPlanFilter(tab.value)}
                  className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-sm'
                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full md:w-72">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-faint)]"
            />
            <label htmlFor="admin-search" className="sr-only">
              Search emails or notes
            </label>
            <input
              id="admin-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search email, note, or spot #"
              className="min-h-[40px] w-full rounded-lg border border-[var(--border)] bg-[var(--bg-surface)] pl-9 pr-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-faint)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>
        </div>

        {/* Entries Table / Empty State */}
        <section
          aria-label="Collected waitlist emails"
          className="mt-5 overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--bg-surface)]"
        >
          {entries.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <p className="text-base font-medium text-[var(--text-primary)]">
                No founding sign-ups yet
              </p>
              <p className="mt-1.5 text-sm text-[var(--text-secondary)]">
                Submit a test email on the waitlist page to preview how collected
                leads appear here.
              </p>
              <button
                type="button"
                onClick={() => onNavigate('/waitlist')}
                className="mt-5 min-h-[42px] rounded-lg bg-[var(--accent)] px-5 py-2 text-sm font-medium text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap"
              >
                Go to waitlist page
              </button>
            </div>
          ) : visibleEntries.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-sm text-[var(--text-secondary)]">
                No sign-ups match the current filter.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)] text-xs font-medium text-[var(--text-muted)]">
                    <th scope="col" className="px-4 py-3 sm:px-5">
                      Spot
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Email
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Plan choice
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Note
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Signed up
                    </th>
                    <th scope="col" className="px-4 py-3 text-right sm:px-5">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {visibleEntries.map((item) => (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-[var(--bg-surface-hover)]"
                    >
                      <td className="px-4 py-3.5 font-mono text-xs font-semibold tabular-nums text-[var(--text-primary)] sm:px-5">
                        #{item.spotNumber}
                      </td>
                      <td className="px-4 py-3.5 font-medium text-[var(--text-primary)]">
                        {item.email}
                      </td>
                      <td className="px-4 py-3.5 text-[var(--text-secondary)] whitespace-nowrap">
                        {PLAN_INTENT_LABELS[item.planIntent]}
                      </td>
                      <td className="max-w-xs px-4 py-3.5 text-[var(--text-secondary)] truncate">
                        {item.note ?? '—'}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-xs tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                        {formatDate(item.createdAt)}
                      </td>
                      <td className="px-4 py-3.5 text-right sm:px-5">
                        <button
                          type="button"
                          onClick={() => handleRemove(item.id)}
                          aria-label={`Remove ${item.email}`}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--danger-bg)] hover:text-[var(--danger-text)]"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Quiet theme footer inside admin view */}
        <footer className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-[var(--border)] pt-6 text-xs text-[var(--text-muted)]">
          <span className="tabular-nums">
            {summary.monthlyCount} monthly · {summary.lifetimeCount} one-time ·{' '}
            {summary.freeCount} free
          </span>
          <div
            role="group"
            aria-label="Color theme"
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
                  className={`min-h-[32px] rounded-md px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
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
        </footer>
      </main>

      {/* Clear list confirmation dialog */}
      {confirmClear && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-dialog-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[var(--backdrop)] p-4"
        >
          <div className="w-full max-w-sm rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-6">
            <h2
              id="clear-dialog-title"
              className="text-lg font-semibold text-[var(--text-primary)]"
            >
              Clear all saved sign-ups?
            </h2>
            <p className="mt-2 text-sm text-[var(--text-secondary)]">
              This removes all {entries.length} locally saved waitlist entries from
              this browser. Export a CSV first if you want a backup.
            </p>
            <div className="mt-6 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmClear(false)}
                className="min-h-[40px] rounded-lg border border-[var(--border)] bg-[var(--bg-surface-muted)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleClearAll}
                className="min-h-[40px] rounded-lg border border-[var(--danger-border)] bg-[var(--danger-bg)] px-4 py-2 text-sm font-medium text-[var(--danger-text)] transition-colors"
              >
                Clear list
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
