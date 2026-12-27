import { Check, Download, Trash2 } from 'lucide-react';
import { GeneratedVariation } from '../types/studio';
import { formatBytes } from '../engine/imageProcessor';

interface DownloadCenterProps {
  variations: GeneratedVariation[];
  zipBusy: boolean;
  zipPercent: number;
  onDownloadAll: () => void;
  onDownloadSelected: () => void;
  onDownloadOne: (v: GeneratedVariation) => void;
  onToggleSelect: (id: string) => void;
  onSelectAll: (ids: string[]) => void;
  onDeselectAll: () => void;
  onRequestClearAll: () => void;
  onGoToGallery: () => void;
  onGoToUpload: () => void;
}

export function DownloadCenter({
  variations,
  zipBusy,
  zipPercent,
  onDownloadAll,
  onDownloadSelected,
  onDownloadOne,
  onToggleSelect,
  onSelectAll,
  onDeselectAll,
  onRequestClearAll,
  onGoToGallery,
  onGoToUpload,
}: DownloadCenterProps) {
  const ready = variations.filter((v) => v.status === 'ready');
  const selected = ready.filter((v) => v.selected);
  const totalBytes = ready.reduce((sum, v) => sum + v.fileSizeBytes, 0);
  const selectedBytes = selected.reduce((sum, v) => sum + v.fileSizeBytes, 0);
  const uniqueSources = new Set(ready.map((v) => v.sourceImageId)).size;
  const allSelected = ready.length > 0 && selected.length === ready.length;

  if (ready.length === 0) {
    return (
      <section aria-labelledby="download-heading" className="space-y-6">
        <div>
          <h1
            id="download-heading"
            className="font-display text-3xl font-semibold tracking-tight text-[#1C1917]"
          >
            Download Center
          </h1>
          <p className="mt-1.5 text-[15px] text-[#57534E]">
            Package your generated variations into organized ZIP archives or download individual
            high-resolution files.
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#E5E0D8] py-20 px-6 text-center">
          <h2 className="font-display text-lg font-semibold text-[#1C1917]">
            Nothing ready to export yet
          </h2>
          <p className="mt-1.5 text-sm text-[#78716C] max-w-md mx-auto">
            Upload your images and generate variations to unlock individual and batch ZIP downloads.
          </p>
          <button
            type="button"
            onClick={onGoToUpload}
            className="mt-6 px-5 py-2.5 text-sm font-medium rounded-lg bg-[#1C1917] text-white hover:bg-[#322E2A] transition-colors cursor-pointer"
          >
            Go to Image Upload
          </button>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="download-heading" className="space-y-8">
      {/* Header + Action Buttons */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1
            id="download-heading"
            className="font-display text-3xl font-semibold tracking-tight text-[#1C1917]"
          >
            Download Center
          </h1>
          <p className="mt-1.5 text-[15px] text-[#57534E]">
            Export every variation at full native resolution with sequential filenames.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {selected.length > 0 && (
            <button
              type="button"
              disabled={zipBusy}
              onClick={onDownloadSelected}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-white border border-[#1C1917] text-[#1C1917] hover:bg-[#FAF9F6] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap tabular-nums"
            >
              <Download className="w-4 h-4" />
              Download Selected ({selected.length})
            </button>
          )}
          <button
            type="button"
            disabled={zipBusy}
            onClick={onDownloadAll}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-[#1F4E5F] text-white hover:bg-[#173D4A] disabled:bg-[#E5E0D8] disabled:text-[#78716C] transition-colors cursor-pointer whitespace-nowrap tabular-nums"
          >
            <Download className="w-4 h-4" />
            {zipBusy ? `Creating ZIP (${zipPercent}%)` : `Download All ZIP (${ready.length})`}
          </button>
        </div>
      </div>

      {/* Live ZIP progress */}
      {zipBusy && (
        <div
          role="status"
          aria-live="polite"
          className="bg-white rounded-xl border border-[#E5E0D8] p-4 space-y-2.5"
        >
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-[#1C1917]">Packaging ZIP archive</span>
            <span className="font-mono-num text-[#57534E]">{zipPercent}%</span>
          </div>
          <div className="h-2 bg-[#EFECE6] rounded-full overflow-hidden">
            <div
              className="h-full bg-[#1F4E5F] transition-[width] duration-150 ease-out rounded-full"
              style={{ width: `${zipPercent}%` }}
            />
          </div>
        </div>
      )}

      {/* Clean hairline summary grid (no nested cards) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#E5E0D8] bg-white rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-[#E5E0D8]">
        <div className="p-5">
          <p className="text-xs text-[#78716C]">Total Variations</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#1C1917] tabular-nums">
            {ready.length}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#78716C]">Source Images</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#1C1917] tabular-nums">
            {uniqueSources}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#78716C]">Selected for Export</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#1C1917] tabular-nums">
            {selected.length}{' '}
            <span className="text-sm font-normal font-mono-num text-[#78716C]">
              ({formatBytes(selectedBytes)})
            </span>
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-[#78716C]">Uncompressed Size</p>
          <p className="mt-1 font-display text-2xl font-semibold text-[#1C1917] tabular-nums">
            {formatBytes(totalBytes)}
          </p>
        </div>
      </div>

      {/* Bulk actions bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => (allSelected ? onDeselectAll() : onSelectAll(ready.map((v) => v.id)))}
            className="px-3 py-1.5 font-medium text-[#1C1917] bg-white border border-[#E5E0D8] hover:border-[#D4CDC2] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            {allSelected ? 'Deselect All' : 'Select All'}
          </button>
          <button
            type="button"
            onClick={onGoToGallery}
            className="px-3 py-1.5 font-medium text-[#57534E] hover:text-[#1C1917] transition-colors cursor-pointer whitespace-nowrap"
          >
            Back to Gallery
          </button>
        </div>

        <button
          type="button"
          onClick={onRequestClearAll}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Clear All Outputs
        </button>
      </div>

      {/* Organized output file manifest */}
      <div className="bg-white rounded-xl border border-[#E5E0D8] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E5E0D8] bg-[#FAF9F6] text-xs font-medium text-[#57534E]">
                <th className="py-3 pl-4 pr-2 w-10">
                  <button
                    type="button"
                    aria-label={allSelected ? 'Deselect all files' : 'Select all files'}
                    onClick={() =>
                      allSelected ? onDeselectAll() : onSelectAll(ready.map((v) => v.id))
                    }
                    className={`w-5 h-5 rounded border flex items-center justify-center transition-colors cursor-pointer ${
                      allSelected
                        ? 'bg-[#1F4E5F] border-[#1F4E5F] text-white'
                        : 'bg-white border-[#D4CDC2] text-transparent hover:border-[#1C1917]'
                    }`}
                  >
                    <Check className="w-3 h-3" strokeWidth={2.5} />
                  </button>
                </th>
                <th className="py-3 px-3">Output Filename</th>
                <th className="py-3 px-3 hidden sm:table-cell">Border Style</th>
                <th className="py-3 px-3 hidden md:table-cell">Stickers</th>
                <th className="py-3 px-3 text-right">Dimensions</th>
                <th className="py-3 px-3 text-right hidden sm:table-cell">Size</th>
                <th className="py-3 pl-3 pr-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F0ECE5] text-sm">
              {ready.map((item) => (
                <tr key={item.id} className="hover:bg-[#FAF9F6] transition-colors">
                  <td className="py-2.5 pl-4 pr-2">
                    <button
                      type="button"
                      aria-label={item.selected ? `Deselect ${item.filename}` : `Select ${item.filename}`}
                      onClick={() => onToggleSelect(item.id)}
                      className={`w-5 h-5 rounded border flex items-center justify-center transition-colors cursor-pointer ${
                        item.selected
                          ? 'bg-[#1F4E5F] border-[#1F4E5F] text-white'
                          : 'bg-white border-[#D4CDC2] text-transparent hover:border-[#1C1917]'
                      }`}
                    >
                      <Check className="w-3 h-3" strokeWidth={2.5} />
                    </button>
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="flex items-center gap-3 min-w-0">
                      {item.previewUrl && (
                        <img
                          src={item.previewUrl}
                          alt={item.filename}
                          referrerPolicy="no-referrer"
                          className="w-9 h-9 rounded object-contain bg-[#FAF9F6] border border-[#E5E0D8] shrink-0"
                        />
                      )}
                      <span className="font-mono-num text-xs text-[#1C1917] truncate">
                        {item.filename}
                      </span>
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-xs text-[#57534E] hidden sm:table-cell whitespace-nowrap">
                    {item.border.colorLabel}
                  </td>
                  <td className="py-2.5 px-3 text-xs text-[#78716C] hidden md:table-cell whitespace-nowrap">
                    {item.stickerSummary}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-num text-xs text-[#57534E] whitespace-nowrap">
                    {item.width}×{item.height}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-num text-xs text-[#57534E] hidden sm:table-cell whitespace-nowrap">
                    {formatBytes(item.fileSizeBytes)}
                  </td>
                  <td className="py-2.5 pl-3 pr-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => onDownloadOne(item)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md text-[#1C1917] bg-[#F6F4F0] hover:bg-[#ECE8E1] transition-colors cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
