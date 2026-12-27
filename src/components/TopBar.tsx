import { GenerationProgress, NavTab } from '../types/studio';

interface TopBarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  uploadedCount: number;
  generatedCount: number;
  progress: GenerationProgress;
  onGenerateAll: () => void;
}

const NAV_ITEMS: Array<{ id: NavTab; label: string }> = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'upload', label: 'Upload & AI' },
  { id: 'settings', label: 'Settings' },
  { id: 'gallery', label: 'Gallery & Export' },
  { id: 'shipping', label: 'Shipping Lab' },
];

export function TopBar({
  activeTab,
  onSelectTab,
  uploadedCount,
  generatedCount,
  progress,
  onGenerateAll,
}: TopBarProps) {
  const percent =
    progress.total > 0 ? Math.min(100, Math.round((progress.completed / progress.total) * 100)) : 0;

  return (
    <header className="sticky top-0 z-30 bg-[#FFFFFF]/95 backdrop-blur-sm border-b border-[#E5E0D8]">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onSelectTab('upload')}
          className="font-display text-lg font-bold tracking-tight text-[#1C1917] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4E5F] focus-visible:ring-offset-2 rounded-sm cursor-pointer"
        >
          Image Border Studio
        </button>

        {/* Zone 2: 5 concise single-line text navigation links */}
        <nav
          aria-label="Primary navigation"
          className="hidden md:flex items-center gap-6 lg:gap-7 text-sm font-medium"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            const suffix =
              item.id === 'upload' && uploadedCount > 0
                ? ` (${uploadedCount})`
                : item.id === 'gallery' && generatedCount > 0
                  ? ` (${generatedCount})`
                  : '';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-5 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:text-[#1C1917] ${
                  isActive
                    ? 'text-[#1C1917] font-semibold'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                <span className="tabular-nums">
                  {item.label}
                  {suffix}
                </span>
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-0 bottom-0 h-0.5 bg-[#1C1917]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            disabled={progress.active || uploadedCount === 0}
            onClick={onGenerateAll}
            className="px-4 sm:px-5 py-2.5 text-sm font-medium rounded-lg bg-[#1C1917] text-white hover:bg-[#322E2A] disabled:bg-[#E5E0D8] disabled:text-[#78716C] disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4E5F] focus-visible:ring-offset-2 tabular-nums"
          >
            {progress.active ? `Generating ${percent}%` : 'Generate All'}
          </button>
        </div>
      </div>

      {/* Compact mobile navigation strip */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden border-t border-[#F0ECE5] overflow-x-auto"
      >
        <div className="flex items-center gap-1 px-3 py-1.5 min-w-max">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'bg-[#1C1917] text-white'
                    : 'text-[#57534E] hover:bg-[#F6F4F0] hover:text-[#1C1917]'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </nav>
    </header>
  );
}
