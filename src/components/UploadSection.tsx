import React, { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  ImagePlus,
  Loader2,
  ScanEye,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { GenerationSettings, UploadedImage } from '../types/studio';
import { formatBytes } from '../engine/imageProcessor';

interface UploadSectionProps {
  images: UploadedImage[];
  settings: GenerationSettings;
  uploadNotice: string | null;
  analyzingBatch: boolean;
  onDismissNotice: () => void;
  onFilesSelected: (files: FileList | File[]) => void;
  onRemoveImage: (id: string) => void;
  onRequestClearAll: () => void;
  onAnalyzeImage: (id: string) => void;
  onAnalyzeAll: () => void;
  onGoToSettings: () => void;
  onGenerateAll: () => void;
  onGenerate25Meesho: () => void;
  isGenerating: boolean;
}

const THEME_LABELS: Record<string, string> = {
  'light-neutral': 'Light Neutral Frame',
  'dark-contrast': 'Dark Contrast Frame',
  'pink-purple-glow': 'Soft Pink & Lavender',
  'warm-cream-beige': 'Warm Cream & Beige',
  'sage-fresh': 'Sage & Cream',
  'luxury-gold': 'Gold & Ivory',
};

export function UploadSection({
  images,
  settings,
  uploadNotice,
  analyzingBatch,
  onDismissNotice,
  onFilesSelected,
  onRemoveImage,
  onRequestClearAll,
  onAnalyzeImage,
  onAnalyzeAll,
  onGoToSettings,
  onGenerateAll,
  onGenerate25Meesho,
  isGenerating,
}: UploadSectionProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [expandedAnalysisId, setExpandedAnalysisId] = useState<string | null>(null);

  const validImages = images.filter((i) => !i.loadError);
  const validCount = validImages.length;
  const analyzedCount = validImages.filter((i) => Boolean(i.aiAnalysis)).length;
  const totalOutputs = validCount * settings.variationsPerImage;
  const totalSize = images.reduce((acc, i) => acc + i.size, 0);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget === e.target) setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onFilesSelected(e.dataTransfer.files);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onFilesSelected(e.target.files);
      e.target.value = '';
    }
  };

  const expandedImage = images.find((img) => img.id === expandedAnalysisId && img.aiAnalysis);

  return (
    <section aria-labelledby="upload-heading" className="space-y-8">
      {/* Intro Header */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-6">
        <div className="max-w-2xl">
          <h1
            id="upload-heading"
            className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#1C1917] [text-wrap:balance]"
          >
            Frame product photos without altering the original
          </h1>
          <p className="mt-2.5 text-[15px] leading-relaxed text-[#57534E]">
            Upload one or many JPG, PNG, or WEBP images. Optionally run AI Vision analysis to
            detect product colors, empty margins, and Meesho Smart Optimizer recommendations before
            rendering locally at full native resolution.
          </p>
        </div>

        {images.length > 0 && (
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              disabled={analyzingBatch || validCount === 0}
              onClick={onAnalyzeAll}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#1C1917] bg-white border border-[#1C1917] hover:bg-[#FAF9F6] disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {analyzingBatch ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <ScanEye className="w-4 h-4" />
              )}
              {analyzingBatch
                ? 'Analyzing…'
                : analyzedCount === validCount && validCount > 0
                  ? 'Re-analyze with AI'
                  : 'AI Analyze All'}
            </button>
            <button
              type="button"
              disabled={isGenerating || validCount === 0}
              onClick={onGenerate25Meesho}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#1F4E5F] hover:bg-[#173D4A] disabled:bg-[#E5E0D8] disabled:text-[#78716C] disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer tabular-nums"
            >
              Generate 25 Variations
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onGoToSettings}
              className="px-4 py-2.5 text-sm font-medium text-[#57534E] hover:text-[#1C1917] bg-white border border-[#E5E0D8] hover:border-[#D4CDC2] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Settings
            </button>
          </div>
        )}
      </div>

      {/* Upload Notice Banner */}
      {uploadNotice && (
        <div
          role="alert"
          className="flex items-start justify-between gap-4 px-4 py-3 bg-[#FEF2F2] border border-[#FECACA] rounded-lg text-sm text-[#991B1B]"
        >
          <div className="flex items-start gap-2.5">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{uploadNotice}</span>
          </div>
          <button
            type="button"
            onClick={onDismissNotice}
            aria-label="Dismiss notice"
            className="text-[#991B1B] hover:opacity-70 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Drag & Drop Zone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => inputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        className={`relative rounded-xl border-2 border-dashed transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4E5F] focus-visible:ring-offset-2 ${
          isDragging
            ? 'border-[#1F4E5F] bg-[#1F4E5F]/[0.04]'
            : 'border-[#D4CDC2] bg-white hover:border-[#1C1917]/50 hover:bg-[#FAF9F6]'
        } ${images.length === 0 ? 'py-20 px-6 sm:py-24' : 'py-9 px-6'}`}
      >
        <input
          ref={inputRef}
          type="file"
          multiple
          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
          onChange={handleInputChange}
          className="hidden"
          aria-label="Upload images"
        />

        <div className="flex flex-col items-center text-center max-w-md mx-auto">
          {images.length === 0 ? (
            <div className="relative mb-6 w-20 h-20 flex items-center justify-center rounded-xl border-2 border-[#E5E0D8] bg-[#FAF9F6]">
              <div className="w-12 h-12 rounded-md border border-dashed border-[#B6AEA2] flex items-center justify-center">
                <Upload className="w-5 h-5 text-[#1C1917]" />
              </div>
              <svg
                aria-hidden="true"
                className="w-3.5 h-3.5 text-[#1F4E5F] absolute -top-1.5 -right-1.5"
                viewBox="0 0 24 24"
                fill="currentColor"
              >
                <path d="M12 2l2.3 6.7L21 11l-6.7 2.3L12 20l-2.3-6.7L3 11l6.7-2.3L12 2z" />
              </svg>
            </div>
          ) : (
            <div className="mb-3 w-11 h-11 rounded-lg bg-[#F6F4F0] flex items-center justify-center text-[#1C1917]">
              <ImagePlus className="w-5 h-5" />
            </div>
          )}

          <p className="font-display text-lg font-semibold text-[#1C1917]">
            {isDragging
              ? 'Release to add your images'
              : images.length === 0
                ? 'Drop product images here, or browse'
                : 'Add more images to this batch'}
          </p>
          <p className="mt-1.5 text-sm text-[#78716C]">
            Supports JPG, JPEG, PNG, and WEBP · Original resolution preserved · Optional AI analysis
          </p>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              inputRef.current?.click();
            }}
            className="mt-5 px-5 py-2.5 text-sm font-medium rounded-lg bg-[#1C1917] text-white hover:bg-[#322E2A] transition-colors whitespace-nowrap cursor-pointer"
          >
            Select Images
          </button>
        </div>
      </div>

      {/* Uploaded Previews Header + Grid */}
      {images.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E0D8] pb-3.5">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm text-[#57534E]">
              <span className="font-medium text-[#1C1917] tabular-nums">
                {images.length} {images.length === 1 ? 'image' : 'images'} uploaded
              </span>
              <span aria-hidden="true" className="text-[#D4CDC2]">
                ·
              </span>
              <span className="font-mono-num">{formatBytes(totalSize)} total</span>
              <span aria-hidden="true" className="text-[#D4CDC2]">
                ·
              </span>
              <span className="tabular-nums">
                {analyzedCount} analyzed with AI
              </span>
              <span aria-hidden="true" className="text-[#D4CDC2]">
                ·
              </span>
              <button
                type="button"
                disabled={isGenerating || validCount === 0}
                onClick={onGenerateAll}
                className="font-medium text-[#1F4E5F] hover:underline disabled:opacity-50 cursor-pointer tabular-nums"
              >
                Run current preset ({totalOutputs} outputs)
              </button>
            </div>

            <button
              type="button"
              onClick={onRequestClearAll}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] rounded-md transition-colors cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Clear All
            </button>
          </div>

          <p className="text-xs text-[#78716C]">
            Privacy note: Images stay in your browser by default. An image preview is only sent for
            AI analysis when you explicitly click AI Analyze.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {images.map((img) => {
              const isExpanded = expandedAnalysisId === img.id && Boolean(img.aiAnalysis);
              return (
                <div
                  key={img.id}
                  className={`group bg-white rounded-xl border overflow-hidden shadow-[0_1px_2px_rgba(24,22,18,0.03)] transition-shadow hover:shadow-[0_4px_12px_rgba(24,22,18,0.06)] ${
                    isExpanded ? 'border-[#1F4E5F] ring-1 ring-[#1F4E5F]' : 'border-[#E5E0D8]'
                  }`}
                >
                  <div className="relative aspect-[4/3] bg-[#FAF9F6] flex items-center justify-center overflow-hidden">
                    {img.loadError ? (
                      <div className="flex flex-col items-center justify-center p-4 text-center text-[#B91C1C]">
                        <AlertCircle className="w-6 h-6 mb-1.5" />
                        <span className="text-xs font-medium">Unreadable file</span>
                      </div>
                    ) : (
                      <img
                        src={img.previewUrl}
                        alt={img.name}
                        referrerPolicy="no-referrer"
                        loading="lazy"
                        className="w-full h-full object-contain p-2.5"
                      />
                    )}

                    <button
                      type="button"
                      onClick={() => onRemoveImage(img.id)}
                      aria-label={`Remove ${img.name}`}
                      className="absolute top-2 right-2 w-7 h-7 flex items-center justify-center rounded-md bg-white/95 text-[#57534E] hover:text-[#B91C1C] hover:bg-white border border-[#E5E0D8] shadow-sm transition-opacity opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="p-3.5 border-t border-[#F0ECE5] space-y-2.5">
                    <div>
                      <p className="text-xs font-medium text-[#1C1917] truncate" title={img.name}>
                        {img.name}
                      </p>
                      <p className="mt-0.5 text-[11px] font-mono-num text-[#78716C] truncate">
                        {img.loadError
                          ? 'Format error'
                          : `${img.width}×${img.height} · ${formatBytes(img.size)}`}
                      </p>
                    </div>

                    {img.aiAnalysis && (
                      <div className="space-y-1.5 pt-2 border-t border-[#F0ECE5]">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-medium text-[#1C1917] truncate">
                            {img.aiAnalysis.productCategory}
                          </span>
                          <span className="text-[11px] text-[#78716C] shrink-0">
                            {img.aiAnalysis.imageQuality} quality
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <span
                            title={`Background: ${img.aiAnalysis.backgroundColorName}`}
                            className="w-4 h-4 rounded-sm border border-black/15 shrink-0"
                            style={{ backgroundColor: img.aiAnalysis.backgroundHex }}
                          />
                          {img.aiAnalysis.dominantProductColors.slice(0, 4).map((c, idx) => (
                            <span
                              key={idx}
                              title={`Product color: ${c.name}`}
                              className="w-4 h-4 rounded-full border border-black/15 shrink-0"
                              style={{ backgroundColor: c.hex }}
                            />
                          ))}
                          <span className="text-[11px] text-[#78716C] truncate ml-1">
                            {THEME_LABELS[img.aiAnalysis.recommendedTheme] ?? img.aiAnalysis.recommendedTheme}
                          </span>
                        </div>
                      </div>
                    )}

                    {img.aiError && (
                      <p className="text-[11px] text-[#B91C1C] leading-snug">{img.aiError}</p>
                    )}

                    {!img.loadError && (
                      <div className="flex items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          disabled={img.aiAnalyzing || analyzingBatch}
                          onClick={() => onAnalyzeImage(img.id)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-md bg-[#F6F4F0] text-[#1C1917] hover:bg-[#ECE8E1] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
                        >
                          {img.aiAnalyzing ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <ScanEye className="w-3.5 h-3.5" />
                          )}
                          {img.aiAnalyzing
                            ? 'Analyzing…'
                            : img.aiAnalysis
                              ? 'Re-analyze'
                              : 'AI Analyze'}
                        </button>

                        {img.aiAnalysis && (
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedAnalysisId(isExpanded ? null : img.id)
                            }
                            className="text-xs font-medium text-[#1F4E5F] hover:underline cursor-pointer whitespace-nowrap"
                          >
                            {isExpanded ? 'Hide Details' : 'View Analysis'}
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Full AI Analysis Inspector Panel */}
          {expandedImage && expandedImage.aiAnalysis && (
            <div className="bg-white rounded-xl border border-[#E5E0D8] p-6 shadow-[0_2px_10px_rgba(24,22,18,0.04)] space-y-5">
              <div className="flex items-start justify-between gap-4 border-b border-[#F0ECE5] pb-4">
                <div>
                  <h2 className="font-display text-lg font-semibold text-[#1C1917]">
                    AI Analysis — {expandedImage.name}
                  </h2>
                  <p className="mt-1 text-sm text-[#57534E]">
                    {expandedImage.aiAnalysis.productSummary}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setExpandedAnalysisId(null)}
                  aria-label="Close analysis panel"
                  className="p-1.5 text-[#78716C] hover:text-[#1C1917] rounded-md cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
                <div className="space-y-2.5">
                  <h3 className="font-medium text-[#1C1917]">Framing &amp; Composition</h3>
                  <dl className="space-y-1.5 text-xs text-[#57534E]">
                    <div className="flex justify-between gap-2">
                      <dt>Product position</dt>
                      <dd className="text-[#1C1917] font-medium capitalize">
                        {expandedImage.aiAnalysis.productPosition}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt>Product coverage</dt>
                      <dd className="font-mono-num text-[#1C1917]">
                        {Math.round(expandedImage.aiAnalysis.productCoveragePercent)}%
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt>Empty space around product</dt>
                      <dd className="text-[#1C1917] capitalize">
                        {expandedImage.aiAnalysis.emptySpaceScore}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt>Product visibility</dt>
                      <dd className="text-[#1C1917] capitalize">
                        {expandedImage.aiAnalysis.mainProductVisibility.replace('-', ' ')}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt>Image quality</dt>
                      <dd className="text-[#1C1917] capitalize">
                        {expandedImage.aiAnalysis.imageQuality}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt>Aspect ratio</dt>
                      <dd className="font-mono-num text-[#1C1917]">
                        {(expandedImage.width / Math.max(1, expandedImage.height)).toFixed(2)}:1
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="space-y-2.5">
                  <h3 className="font-medium text-[#1C1917]">Color Profile &amp; Safe Zones</h3>
                  <div className="flex items-center gap-2 text-xs text-[#57534E]">
                    <span
                      className="w-5 h-5 rounded border border-black/15 shrink-0"
                      style={{ backgroundColor: expandedImage.aiAnalysis.backgroundHex }}
                    />
                    <span>
                      Background: <strong className="text-[#1C1917]">{expandedImage.aiAnalysis.backgroundColorName}</strong>
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {expandedImage.aiAnalysis.dominantProductColors.map((c, idx) => (
                      <span
                        key={idx}
                        className="inline-flex items-center gap-1.5 text-xs text-[#57534E]"
                      >
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-black/15"
                          style={{ backgroundColor: c.hex }}
                        />
                        {c.name}
                      </span>
                    ))}
                  </div>
                  <p className="text-xs text-[#57534E] pt-1">
                    Safe sticker zones:{' '}
                    <span className="text-[#1C1917]">
                      {expandedImage.aiAnalysis.safeStickerZones
                        .map((z) => z.replace('-', ' '))
                        .join(', ')}
                    </span>
                  </p>
                  <p className="text-xs text-[#78716C]">{expandedImage.aiAnalysis.qualityNotes}</p>
                </div>

                <div className="space-y-2.5">
                  <h3 className="font-medium text-[#1C1917]">Meesho Smart Optimizer Advice</h3>
                  <p className="text-xs text-[#57534E] leading-relaxed">
                    {expandedImage.aiAnalysis.meeshoDesignRationale}
                  </p>
                  <p className="text-xs text-[#78716C] leading-relaxed">
                    {expandedImage.aiAnalysis.borderPlacementAdvice}
                  </p>
                  <p className="text-xs text-[#57534E]">
                    Recommended style:{' '}
                    <span className="text-[#1C1917] font-medium">
                      {THEME_LABELS[expandedImage.aiAnalysis.recommendedTheme] ??
                        expandedImage.aiAnalysis.recommendedTheme}
                    </span>{' '}
                    · {expandedImage.aiAnalysis.recommendedCorners} corners
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Three concise workflow notes when empty */}
      {images.length === 0 && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4 border-t border-[#E5E0D8]">
          <div>
            <h2 className="font-display text-sm font-semibold text-[#1C1917]">
              01. Optional AI Vision Analysis
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#57534E]">
              Detects product position, colors, background tone, and safe sticker areas so every
              frame matches the actual product without changing it.
            </p>
          </div>
          <div>
            <h2 className="font-display text-sm font-semibold text-[#1C1917]">
              02. Meesho Smart 25-Variation Mode
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#57534E]">
              Generates 5 minimal, 5 gradient, 5 solid, 5 sticker-accented, and 5 premium ecommerce
              variations per image locally via HTML5 Canvas.
            </p>
          </div>
          <div>
            <h2 className="font-display text-sm font-semibold text-[#1C1917]">
              03. Honest Shipping Lab
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#57534E]">
              Track real listing price experiments and analyze legitimate weight, dimension, and
              packaging factors—never misleading claims.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
