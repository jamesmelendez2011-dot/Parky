import { BarChart2, CheckSquare, Plus, Settings } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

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
      <header className="sticky top-0 z-30 h-14 border-b border-[#E5E5E5] bg-white">
        <div className="mx-auto flex h-full max-w-5xl items-center justify-between gap-8 px-4 sm:px-6">
          <button
            type="button"
            onClick={() => onSelectTab('my-day')}
            aria-label="Parky — Go to My Day"
            className="flex items-center py-1 shrink-0"
          >
            <BrandLogo variant="horizontal" />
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
                  ? 'text-[#111111]'
                  : 'text-[#707070] hover:text-[#111111]'
              }`}
            >
              My Day
              {activeTab === 'my-day' && (
                <span
                  aria-hidden="true"
                  className="anim-tab-indicator absolute inset-x-0 -bottom-[11px] h-[2px] bg-[#111111]"
                />
              )}
            </button>
            <button
              type="button"
              onClick={() => onSelectTab('statistics')}
              aria-current={activeTab === 'statistics' ? 'page' : undefined}
              className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'statistics'
                  ? 'text-[#111111]'
                  : 'text-[#707070] hover:text-[#111111]'
              }`}
            >
              Statistics
              {activeTab === 'statistics' && (
                <span
                  aria-hidden="true"
                  className="anim-tab-indicator absolute inset-x-0 -bottom-[11px] h-[2px] bg-[#111111]"
                />
              )}
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Settings"
              className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg text-[#707070] transition-colors hover:bg-[#F5F5F5] hover:text-[#111111]"
            >
              <Settings className="h-[18px] w-[18px]" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={onOpenCreate}
              className="hidden md:inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#111111] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#2A2A2A] active:scale-[0.98] whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add task</span>
            </button>
          </div>
        </div>
      </header>

      <nav
        aria-label="Mobile navigation"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-[#E5E5E5] bg-white/95 backdrop-blur-sm md:hidden"
      >
        <div className="grid h-16 grid-cols-3 items-center px-2">
          <button
            type="button"
            onClick={() => onSelectTab('my-day')}
            aria-current={activeTab === 'my-day' ? 'page' : undefined}
            className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'my-day'
                ? 'text-[#111111]'
                : 'text-[#707070] hover:text-[#111111]'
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
              className="flex h-12 w-12 items-center justify-center rounded-full bg-[#111111] text-white shadow-sm transition-transform hover:bg-[#2A2A2A] active:scale-95"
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
                ? 'text-[#111111]'
                : 'text-[#707070] hover:text-[#111111]'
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
