import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Download,
  RefreshCw,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { GeneratedVariation } from '../types/studio';
import { formatBytes } from '../engine/imageProcessor';

interface PreviewModalProps {
  variation: GeneratedVariation | null;
  hasPrev: boolean;
  hasNext: boolean;
  regenerating: boolean;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  onDownload: (v: GeneratedVariation) => void;
  onRegenerate: (v: GeneratedVariation) => void;
  onDelete: (id: string) => void;
}

export function PreviewModal({
  variation,
  hasPrev,
  hasNext,
  regenerating,
  onClose,
  onPrev,
  onNext,
  onDownload,
  onRegenerate,
  onDelete,
}: PreviewModalProps) {
  const [zoomed, setZoomed] = useState(false);
  const [showOriginal, setShowOriginal] = useState(false);

  useEffect(() => {
    setZoomed(false);
    setShowOriginal(false);
  }, [variation?.id]);

  useEffect(() => {
    if (!variation) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && hasPrev) onPrev();
      if (e.key === 'ArrowRight' && hasNext) onNext();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [variation, hasPrev, hasNext, onClose, onPrev, onNext]);

  if (!variation) return null;

  const displaySrc = showOriginal ? variation.sourcePreviewUrl : variation.fullUrl ?? variation.previewUrl;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Preview ${variation.filename}`}
      onClick={onClose}
      className="fixed inset-0 z-50 flex flex-col bg-[#1C1917]/80 backdrop-blur-[2px] p-3 sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex flex-col flex-1 max-w-6xl w-full mx-auto bg-white rounded-xl border border-[#E5E0D8] overflow-hidden shadow-2xl max-h-full"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-[#E5E0D8]">
          <div className="min-w-0">
            <h3 className="font-mono-num text-sm font-medium text-[#1C1917] truncate">
              {variation.filename}
            </h3>
            <p className="text-xs text-[#78716C] truncate">
              {variation.border.colorLabel} · {variation.stickerSummary} ·{' '}
              <span className="font-mono-num">
                {variation.width}×{variation.height} · {formatBytes(variation.fileSizeBytes)}
              </span>
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setShowOriginal((prev) => !prev)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap ${
                showOriginal
                  ? 'bg-[#1C1917] text-white border-[#1C1917]'
                  : 'bg-white text-[#57534E] border-[#E5E0D8] hover:text-[#1C1917]'
              }`}
            >
              {showOriginal ? 'Viewing Original' : 'Compare Original'}
            </button>

            <button
              type="button"
              onClick={() => setZoomed((prev) => !prev)}
              aria-label={zoomed ? 'Fit image to screen' : 'Zoom image'}
              className="p-2 text-[#57534E] hover:text-[#1C1917] hover:bg-[#F6F4F0] rounded-md transition-colors cursor-pointer"
            >
              {zoomed ? <ZoomOut className="w-4 h-4" /> : <ZoomIn className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="p-2 text-[#57534E] hover:text-[#1C1917] hover:bg-[#F6F4F0] rounded-md transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Canvas Viewport */}
        <div
          className={`relative flex-1 min-h-0 flex items-center justify-center p-4 sm:p-8 ${
            zoomed ? 'overflow-auto items-start' : 'overflow-hidden'
          } ${
            variation.format !== 'jpg' && variation.border.corner === 'rounded' && !showOriginal
              ? 'bg-checker'
              : 'bg-[#F6F4F0]'
          }`}
        >
          {hasPrev && (
            <button
              type="button"
              onClick={onPrev}
              aria-label="Previous variation"
              className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/95 border border-[#E5E0D8] text-[#1C1917] hover:bg-white shadow-sm flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
          )}

          {displaySrc && (
            <img
              src={displaySrc}
              alt={showOriginal ? variation.sourceName : variation.filename}
              referrerPolicy="no-referrer"
              onClick={() => setZoomed((prev) => !prev)}
              className={`${
                zoomed
                  ? 'max-w-none cursor-zoom-out'
                  : 'max-w-full max-h-full object-contain cursor-zoom-in'
              } transition-opacity ${regenerating ? 'opacity-40' : 'opacity-100'}`}
            />
          )}

          {hasNext && (
            <button
              type="button"
              onClick={onNext}
              aria-label="Next variation"
              className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-white/95 border border-[#E5E0D8] text-[#1C1917] hover:bg-white shadow-sm flex items-center justify-center transition-colors cursor-pointer"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-t border-[#E5E0D8] bg-white">
          <div className="text-xs text-[#78716C] tabular-nums">
            Source: <span className="text-[#1C1917]">{variation.sourceName}</span> · Original{' '}
            <span className="font-mono-num">
              {variation.sourceWidth}×{variation.sourceHeight}
            </span>{' '}
            · Border <span className="font-mono-num">{variation.border.thicknessPx}px</span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={regenerating}
              onClick={() => onRegenerate(variation)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E5E0D8] bg-white text-[#1C1917] hover:bg-[#FAF9F6] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${regenerating ? 'animate-spin' : ''}`} />
              Regenerate
            </button>
            <button
              type="button"
              onClick={() => onDelete(variation.id)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E5E0D8] bg-white text-[#B91C1C] hover:bg-[#FEF2F2] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
            <button
              type="button"
              onClick={() => onDownload(variation)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-[#1F4E5F] text-white hover:bg-[#173D4A] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Download {variation.format.toUpperCase()}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
