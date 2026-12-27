import { useState } from 'react';
import {
  AlertCircle,
  Check,
  Download,
  Maximize2,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import { GalleryFilter, GeneratedVariation, UploadedImage } from '../types/studio';

interface GallerySectionProps {
  variations: GeneratedVariation[];
  uploadedImages: UploadedImage[];
  filter: GalleryFilter;
  onFilterChange: (filter: GalleryFilter) => void;
  sourceFilter: string;
  onSourceFilterChange: (sourceId: string) => void;
  regeneratingId: string | null;
  zipBusy: boolean;
  onDownloadOne: (v: GeneratedVariation) => void;
  onDownloadAll: () => void;
  onDownloadSelected: () => void;
  onSelectAll: (ids: string[]) => void;
  onDeselectAll: () => void;
  onToggleSelect: (id: string) => void;
  onPreview: (v: GeneratedVariation) => void;
  onRegenerate: (v: GeneratedVariation) => void;
  onDelete: (id: string) => void;
  onRequestClearAll: () => void;
  onGoToUpload: () => void;
  onGenerateAll: () => void;
  onCheckShipping: (v: GeneratedVariation) => void;
  checkingShipping: boolean;
}

export function matchesGalleryFilter(v: GeneratedVariation, filter: GalleryFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'thin') return v.border.kind === 'thin' || v.border.weightCategory === 'thin';
  if (filter === 'thick')
    return (
      v.border.kind === 'thick' ||
      v.border.kind === 'medium' ||
      v.border.weightCategory === 'thick'
    );
  if (filter === 'gradient') return v.border.fillMode === 'gradient';
  if (filter === 'solid') return v.border.fillMode === 'solid';
  return true;
}

const FILTER_TABS: Array<{ id: GalleryFilter; label: string }> = [
  { id: 'all', label: 'All Images' },
  { id: 'thin', label: 'Thin Border' },
  { id: 'thick', label: 'Thick Border' },
  { id: 'gradient', label: 'Gradient Border' },
  { id: 'solid', label: 'Solid Border' },
];

export function GallerySection({
  variations,
  uploadedImages,
  filter,
  onFilterChange,
  sourceFilter,
  onSourceFilterChange,
  regeneratingId,
  zipBusy,
  onDownloadOne,
  onDownloadAll,
  onDownloadSelected,
  onSelectAll,
  onDeselectAll,
  onToggleSelect,
  onPreview,
  onRegenerate,
  onDelete,
  onRequestClearAll,
  onGoToUpload,
  onGenerateAll,
  onCheckShipping,
  checkingShipping,
}: GallerySectionProps) {
  const [failedPreviewIds, setFailedPreviewIds] = useState<Set<string>>(() => new Set());

  const sourceScoped =
    sourceFilter === 'all'
      ? variations
      : variations.filter((v) => v.sourceImageId === sourceFilter);

  const visible = sourceScoped.filter((v) => matchesGalleryFilter(v, filter));
  const selectedReadyCount = variations.filter((v) => v.selected && v.status === 'ready').length;
  const totalReadyCount = variations.filter((v) => v.status === 'ready').length;

  const visibleIds = visible.filter((v) => v.status === 'ready').map((v) => v.id);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => variations.find((v) => v.id === id)?.selected);

  if (variations.length === 0) {
    return (
      <section aria-labelledby="gallery-heading" className="space-y-6">
        <div>
          <h1
            id="gallery-heading"
            className="font-display text-3xl font-semibold tracking-tight text-[#1C1917]"
          >
            Generated Gallery
          </h1>
          <p className="mt-1.5 text-[15px] text-[#57534E]">
            Your framed product variations will appear here after generation.
          </p>
        </div>

        <div className="bg-white rounded-xl border border-[#E5E0D8] py-20 px-6 text-center">
          <h2 className="font-display text-lg font-semibold text-[#1C1917]">
            No variations generated yet
          </h2>
          <p className="mt-1.5 text-sm text-[#78716C] max-w-md mx-auto">
            {uploadedImages.length === 0
              ? 'Upload one or more product images first, then click Generate All to build your variations.'
              : `You have ${uploadedImages.length} ${uploadedImages.length === 1 ? 'image' : 'images'} ready. Click Generate All to create framed variations.`}
          </p>
          <div className="mt-6 flex items-center justify-center gap-3">
            {uploadedImages.length === 0 ? (
              <button
                type="button"
                onClick={onGoToUpload}
                className="px-5 py-2.5 text-sm font-medium rounded-lg bg-[#1C1917] text-white hover:bg-[#322E2A] transition-colors cursor-pointer"
              >
                Upload Images
              </button>
            ) : (
              <button
                type="button"
                onClick={onGenerateAll}
                className="px-5 py-2.5 text-sm font-medium rounded-lg bg-[#1F4E5F] text-white hover:bg-[#173D4A] transition-colors cursor-pointer"
              >
                Generate All
              </button>
            )}
          </div>
        </div>
      </section>
    );
  }

  return (
    <section aria-labelledby="gallery-heading" className="space-y-6">
      {/* Header + Primary Export */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1
            id="gallery-heading"
            className="font-display text-3xl font-semibold tracking-tight text-[#1C1917]"
          >
            Generated Gallery
          </h1>
          <p className="mt-1.5 text-sm text-[#57534E] tabular-nums">
            {totalReadyCount} {totalReadyCount === 1 ? 'variation' : 'variations'} ready
            {selectedReadyCount > 0 ? ` · ${selectedReadyCount} selected` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {selectedReadyCount > 0 && (
            <button
              type="button"
              disabled={zipBusy}
              onClick={onDownloadSelected}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-white border border-[#1C1917] text-[#1C1917] hover:bg-[#FAF9F6] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap tabular-nums"
            >
              <Download className="w-4 h-4" />
              Download Selected ({selectedReadyCount})
            </button>
          )}
          <button
            type="button"
            disabled={zipBusy || totalReadyCount === 0}
            onClick={onDownloadAll}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-lg bg-[#1F4E5F] text-white hover:bg-[#173D4A] disabled:bg-[#E5E0D8] disabled:text-[#78716C] transition-colors cursor-pointer whitespace-nowrap tabular-nums"
          >
            <Download className="w-4 h-4" />
            {zipBusy ? 'Preparing ZIP…' : `Download All (${totalReadyCount})`}
          </button>
        </div>
      </div>

      {/* Filters & Selection Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 pb-4 border-b border-[#E5E0D8]">
        {/* Segmented Filter Tabs */}
        <div className="overflow-x-auto">
          <div className="inline-flex items-center gap-1 p-1 bg-[#EAE6DF] rounded-lg min-w-max">
            {FILTER_TABS.map((tab) => {
              const count = sourceScoped.filter((v) => matchesGalleryFilter(v, tab.id)).length;
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onFilterChange(tab.id)}
                  className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums ${
                    active
                      ? 'bg-white text-[#1C1917] shadow-sm'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  {tab.label} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {/* Source Selector + Bulk Controls */}
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          {uploadedImages.length > 1 && (
            <select
              value={sourceFilter}
              onChange={(e) => onSourceFilterChange(e.target.value)}
              aria-label="Filter by source image"
              className="px-3 py-2 text-xs font-medium bg-white border border-[#E5E0D8] rounded-lg text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1F4E5F] cursor-pointer max-w-[200px]"
            >
              <option value="all">All Source Images ({uploadedImages.length})</option>
              {uploadedImages.map((img) => (
                <option key={img.id} value={img.id}>
                  Image {String(img.index).padStart(2, '0')} — {img.name}
                </option>
              ))}
            </select>
          )}

          <button
            type="button"
            onClick={() => (allVisibleSelected ? onDeselectAll() : onSelectAll(visibleIds))}
            className="px-3 py-2 font-medium text-[#1C1917] bg-white border border-[#E5E0D8] hover:border-[#D4CDC2] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            {allVisibleSelected ? 'Deselect All' : 'Select All'}
          </button>

          {selectedReadyCount > 0 && !allVisibleSelected && (
            <button
              type="button"
              onClick={onDeselectAll}
              className="px-3 py-2 font-medium text-[#57534E] hover:text-[#1C1917] transition-colors cursor-pointer whitespace-nowrap"
            >
              Deselect All
            </button>
          )}

          <button
            type="button"
            onClick={onRequestClearAll}
            className="inline-flex items-center gap-1.5 px-3 py-2 font-medium text-[#B91C1C] hover:bg-[#FEF2F2] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear All
          </button>
        </div>
      </div>

      {/* Grid */}
      {visible.length === 0 ? (
        <div className="bg-white rounded-xl border border-[#E5E0D8] py-16 px-6 text-center">
          <p className="text-sm font-medium text-[#1C1917]">No variations match this filter.</p>
          <button
            type="button"
            onClick={() => onFilterChange('all')}
            className="mt-3 text-sm font-medium text-[#1F4E5F] hover:underline cursor-pointer"
          >
            Show all images
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
          {visible.map((item) => {
            const isRegen = regeneratingId === item.id;
            const borderLabel =
              item.border.kind === 'none'
                ? 'No border'
                : `${item.border.colorLabel} (${item.border.weightCategory} ${
                    item.border.fillMode === 'gradient' ? 'gradient' : 'solid'
                  })`;

            return (
              <article
                key={item.id}
                className={`group flex flex-col bg-white rounded-xl border overflow-hidden transition-all shadow-[0_1px_2px_rgba(24,22,18,0.03)] ${
                  item.selected
                    ? 'border-[#1F4E5F] ring-1 ring-[#1F4E5F]'
                    : 'border-[#E5E0D8] hover:border-[#D4CDC2] hover:shadow-[0_6px_18px_rgba(24,22,18,0.06)]'
                }`}
              >
                {/* Preview Surface */}
                <div
                  className={`relative aspect-square overflow-hidden flex items-center justify-center p-3 ${
                    item.format !== 'jpg' && item.border.corner === 'rounded'
                      ? 'bg-checker'
                      : 'bg-[#FAF9F6]'
                  }`}
                >
                  {item.status === 'error' ? (
                    <div className="flex flex-col items-center text-center p-4 text-[#B91C1C]">
                      <AlertCircle className="w-7 h-7 mb-2" />
                      <p className="text-xs font-medium">Generation failed</p>
                      <p className="text-[11px] text-[#78716C] mt-1 max-w-[200px]">
                        {item.errorMessage ?? 'Please retry rendering this variation.'}
                      </p>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => onPreview(item)}
                        className="w-full h-full flex items-center justify-center cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4E5F] rounded-md"
                        aria-label={`Preview ${item.filename}`}
                      >
                        {failedPreviewIds.has(item.id) || !item.previewUrl ? (
                          <div className="w-full h-full rounded-md bg-[#EAE6DF] flex items-center justify-center text-xs text-[#57534E]">
                            Preview unavailable
                          </div>
                        ) : (
                          <img
                            src={item.previewUrl}
                            alt={`Variation ${item.variationNumber} of ${item.sourceName}`}
                            referrerPolicy="no-referrer"
                            loading="lazy"
                            onError={() =>
                              setFailedPreviewIds((prev) => new Set(prev).add(item.id))
                            }
                            className={`max-w-full max-h-full object-contain transition-opacity duration-150 ${
                              isRegen ? 'opacity-40' : 'opacity-100'
                            }`}
                          />
                        )}
                      </button>

                      {/* Selection Checkbox */}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onToggleSelect(item.id);
                        }}
                        aria-label={item.selected ? `Deselect ${item.filename}` : `Select ${item.filename}`}
                        aria-pressed={item.selected}
                        className={`absolute top-2.5 left-2.5 w-6 h-6 rounded-md border flex items-center justify-center transition-colors cursor-pointer ${
                          item.selected
                            ? 'bg-[#1F4E5F] border-[#1F4E5F] text-white'
                            : 'bg-white/95 border-[#D4CDC2] text-transparent hover:border-[#1C1917]'
                        }`}
                      >
                        <Check className="w-3.5 h-3.5" strokeWidth={2.5} />
                      </button>

                      {/* Quick Zoom Button */}
                      <button
                        type="button"
                        onClick={() => onPreview(item)}
                        aria-label={`Zoom ${item.filename}`}
                        className="absolute top-2.5 right-2.5 w-7 h-7 rounded-md bg-white/95 border border-[#E5E0D8] text-[#57534E] hover:text-[#1C1917] flex items-center justify-center opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 transition-opacity cursor-pointer"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                      </button>
                    </>
                  )}
                </div>

                {/* Unboxed Metadata & Actions */}
                <div className="p-3.5 flex flex-col flex-1 border-t border-[#F0ECE5]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono-num font-medium text-[#1C1917] truncate">
                      Image {String(item.sourceImageIndex).padStart(2, '0')} · Var{' '}
                      {String(item.variationNumber).padStart(2, '0')}
                    </span>
                    <span className="text-[11px] font-mono-num text-[#78716C] shrink-0">
                      {item.width}×{item.height}
                    </span>
                  </div>

                  <p className="mt-1 text-xs text-[#57534E] truncate" title={borderLabel}>
                    {borderLabel}
                  </p>
                  <p className="mt-0.5 text-[11px] text-[#78716C] truncate capitalize">
                    {item.stickerSummary} · {item.border.corner}
                    {item.recipeGroup ? ` · ${item.recipeGroup}` : ''}
                  </p>

                  {item.status === 'ready' && (
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold" title={item.shipping?.message}>
                        {item.shipping?.status === 'done'
                          ? `Shipping ₹${item.shipping.charge}`
                          : item.shipping?.status === 'checking'
                            ? 'Checking…'
                            : (item.shipping?.message ?? 'Not checked')}
                      </span>
                      <button
                        type="button"
                        disabled={checkingShipping}
                        onClick={() => onCheckShipping(item)}
                        className="text-xs font-medium text-[#1F4E5F] hover:underline disabled:opacity-40 cursor-pointer shrink-0"
                      >
                        Check
                      </button>
                    </div>
                  )}

                  <div className="mt-3 pt-3 border-t border-[#F0ECE5] flex items-center justify-between gap-2 mt-auto">
                    {item.status === 'ready' ? (
                      <button
                        type="button"
                        onClick={() => onDownloadOne(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#1C1917] text-white hover:bg-[#322E2A] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Download
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={isRegen}
                        onClick={() => onRegenerate(item)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md bg-[#1F4E5F] text-white hover:bg-[#173D4A] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isRegen ? 'animate-spin' : ''}`} />
                        Retry
                      </button>
                    )}

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={isRegen}
                        onClick={() => onRegenerate(item)}
                        title="Regenerate this variation"
                        aria-label={`Regenerate ${item.filename}`}
                        className="w-8 h-8 flex items-center justify-center rounded-md text-[#57534E] hover:text-[#1C1917] hover:bg-[#F6F4F0] disabled:opacity-40 transition-colors cursor-pointer"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${isRegen ? 'animate-spin' : ''}`} />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDelete(item.id)}
                        title="Delete this variation"
                        aria-label={`Delete ${item.filename}`}
                        className="w-8 h-8 flex items-center justify-center rounded-md text-[#57534E] hover:text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
