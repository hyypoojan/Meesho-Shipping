import { X } from 'lucide-react';
import { GenerationProgress } from '../types/studio';

interface ProgressBannerProps {
  progress: GenerationProgress;
  onCancel: () => void;
}

export function ProgressBanner({ progress, onCancel }: ProgressBannerProps) {
  if (!progress.active) return null;

  const percent =
    progress.total > 0 ? Math.min(100, Math.round((progress.completed / progress.total) * 100)) : 0;

  return (
    <div
      role="status"
      aria-live="polite"
      className="mb-6 bg-white border border-[#E5E0D8] rounded-xl p-4 sm:p-5 shadow-[0_1px_2px_rgba(24,22,18,0.04)]"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="flex items-center gap-3 text-sm">
            <span className="font-medium text-[#1C1917]">Generating variations</span>
            <span aria-hidden="true" className="text-[#D4CDC2]">
              ·
            </span>
            <span className="font-mono-num text-[#57534E]">
              {progress.completed} of {progress.total} ({percent}%)
            </span>
            {progress.failed > 0 && (
              <>
                <span aria-hidden="true" className="text-[#D4CDC2]">
                  ·
                </span>
                <span className="font-mono-num text-[#B91C1C]">{progress.failed} failed</span>
              </>
            )}
          </div>
          <p className="mt-1 text-xs text-[#78716C] truncate">{progress.currentLabel}</p>
        </div>
        <button
          type="button"
          onClick={onCancel}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#57534E] hover:text-[#1C1917] bg-[#F6F4F0] hover:bg-[#ECE8E1] rounded-lg transition-colors shrink-0 cursor-pointer whitespace-nowrap"
        >
          <X className="w-3.5 h-3.5" />
          Stop
        </button>
      </div>
      <div className="mt-3 h-2 w-full bg-[#EFECE6] rounded-full overflow-hidden">
        <div
          className="h-full bg-[#1F4E5F] transition-[width] duration-150 ease-out rounded-full"
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}
