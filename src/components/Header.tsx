import { BarChart2, CheckSquare, Plus, Settings } from 'lucide-react';
import { ThemeBrandLogo } from './ThemeBrandLogo';

export type AppTab = 'my-day' | 'statistics';

interface HeaderProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onOpenCreate: () => void;
  onOpenSettings: () => void;
}

export function Header({
  activeTab,
  onSelectTab,
  onOpenCreate,
  onOpenSettings,
}: HeaderProps) {
  return (
    <>
      <header className="sticky top-0 z-30 h-14 border-b border-[var(--border)] bg-[var(--bg-surface)]">
        <div className="mx-auto flex h-full max-w-5xl items-center justify-between gap-8 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => onSelectTab('my-day')}
            aria-label="Parky — Go to My Day"
            className="flex items-center py-1 shrink-0"
          >
            <ThemeBrandLogo variant="horizontal" />
          </button>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6"
          >
            <button
              type="button"
              onClick={() => onSelectTab('my-day')}
              aria-current={activeTab === 'my-day' ? 'page' : undefined}
              className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'my-day'
                  ? 'text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              My Day
              {activeTab === 'my-day' && (
                <span
                  aria-hidden="true"
                  className="anim-tab-indicator absolute inset-x-0 -bottom-[11px] h-[2px] bg-[var(--accent)]"
                />
              )}
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('statistics')}
              aria-current={activeTab === 'statistics' ? 'page' : undefined}
              className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'statistics'
                  ? 'text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              Statistics
              {activeTab === 'statistics' && (
                <span
                  aria-hidden="true"
                  className="anim-tab-indicator absolute inset-x-0 -bottom-[11px] h-[2px] bg-[var(--accent)]"
                />
              )}
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Settings"
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-surface-hover)] hover:text-[var(--text-primary)]"
            >
              <Settings className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onOpenCreate}
              className="hidden md:inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add task</span>
            </button>
          </div>
        </div>
      </header>

      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--border)] bg-[var(--bg-nav)] backdrop-blur-sm md:hidden"
      >
        <div className="grid h-16 grid-cols-3 items-center px-2">
          <button
            type="button"
            onClick={() => onSelectTab('my-day')}
            aria-current={activeTab === 'my-day' ? 'page' : undefined}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'my-day'
                ? 'text-[var(--text-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <CheckSquare className="h-4 w-4" aria-hidden="true" />
            <span>My Day</span>
          </button>

          <div className="flex items-center justify-center">
            <button
              type="button"
              onClick={onOpenCreate}
              aria-label="Add task"
              className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--accent)] text-[var(--accent-fg)] shadow-sm transition-transform hover:bg-[var(--accent-hover)] active:scale-95"
            >
              <Plus className="h-6 w-6" aria-hidden="true" strokeWidth={2.25} />
            </button>
          </div>

          <button
            type="button"
            onClick={() => onSelectTab('statistics')}
            aria-current={activeTab === 'statistics' ? 'page' : undefined}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'statistics'
                ? 'text-[var(--text-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <BarChart2 className="h-4 w-4" aria-hidden="true" />
            <span>Statistics</span>
          </button>
        </div>
      </nav>
    </>
  );
}
