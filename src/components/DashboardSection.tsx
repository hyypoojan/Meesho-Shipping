import { ArrowRight } from 'lucide-react';
import {
  GeneratedVariation,
  GenerationProgress,
  NavTab,
  ShippingCostRecord,
  ShippingExperimentRecord,
  StudioHistoryStats,
  UploadedImage,
} from '../types/studio';

interface DashboardSectionProps {
  uploadedImages: UploadedImage[];
  variations: GeneratedVariation[];
  stats: StudioHistoryStats;
  progress: GenerationProgress;
  experiments: ShippingExperimentRecord[];
  costHistory: ShippingCostRecord[];
  onNavigate: (tab: NavTab) => void;
}

export function DashboardSection({
  uploadedImages,
  variations,
  stats,
  progress,
  experiments,
  costHistory,
  onNavigate,
}: DashboardSectionProps) {
  const readyVariations = variations.filter((v) => v.status === 'ready');
  const analyzedImages = uploadedImages.filter((i) => Boolean(i.aiAnalysis));

  // Combine current session & persisted style usage
  const sortedStyles = Object.entries(stats.styleUsageCounts)
    .filter(([, count]) => count > 0)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);
  const maxStyleCount = sortedStyles[0]?.[1] ?? 1;

  const progressPct =
    progress.total > 0 ? Math.min(100, Math.round((progress.completed / progress.total) * 100)) : 0;

  return (
    <section aria-labelledby="dashboard-heading" className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1
            id="dashboard-heading"
            className="font-display text-3xl font-semibold tracking-tight text-[#1C1917]"
          >
            Studio Dashboard
          </h1>
          <p className="mt-1.5 text-[15px] text-[#57534E]">
            Overview of image batches, style distribution, AI recommendations, and recorded shipping
            analyses.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('upload')}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-[#1F4E5F] text-white hover:bg-[#173D4A] transition-colors whitespace-nowrap shrink-0 cursor-pointer self-start sm:self-auto"
        >
          Go to Upload &amp; AI
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>

      {/* Primary KPI Grid (hairline divided, tabular figures) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-[#E5E0D8] bg-white rounded-xl divide-y lg:divide-y-0 lg:divide-x divide-[#E5E0D8]">
        <div className="p-6">
          <p className="text-xs text-[#78716C]">Uploaded Images</p>
          <p className="mt-1.5 font-display text-3xl font-semibold text-[#1C1917] tabular-nums">
            {uploadedImages.length}
          </p>
          <p className="mt-1 text-xs text-[#78716C] tabular-nums">
            {stats.totalUploadedLifetime} lifetime · {analyzedImages.length} AI analyzed
          </p>
        </div>
        <div className="p-6">
          <p className="text-xs text-[#78716C]">Generated Images</p>
          <p className="mt-1.5 font-display text-3xl font-semibold text-[#1C1917] tabular-nums">
            {readyVariations.length}
          </p>
          <p className="mt-1 text-xs text-[#78716C] tabular-nums">
            {stats.totalGeneratedLifetime} lifetime total
          </p>
        </div>
        <div className="p-6">
          <p className="text-xs text-[#78716C]">Downloaded Images</p>
          <p className="mt-1.5 font-display text-3xl font-semibold text-[#1C1917] tabular-nums">
            {stats.totalDownloadedLifetime}
          </p>
          <p className="mt-1 text-xs text-[#78716C]">Individual + ZIP exports</p>
        </div>
        <div className="p-6">
          <p className="text-xs text-[#78716C]">Processing Status</p>
          <p className="mt-1.5 font-display text-3xl font-semibold text-[#1C1917] tabular-nums">
            {progress.active ? `${progressPct}%` : 'Ready'}
          </p>
          <p className="mt-1 text-xs text-[#78716C] tabular-nums">
            {progress.active
              ? `${progress.completed} of ${progress.total} rendered`
              : `${experiments.length} image tests · ${costHistory.length} cost logs`}
          </p>
        </div>
      </div>

      {/* Main 2-column grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Border Style Usage */}
        <div className="lg:col-span-6 bg-white rounded-xl border border-[#E5E0D8] p-6 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#1C1917]">
              Most Used Border Styles
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('gallery')}
              className="text-xs font-medium text-[#1F4E5F] hover:underline cursor-pointer"
            >
              Open Gallery
            </button>
          </div>

          {sortedStyles.length === 0 ? (
            <p className="text-sm text-[#78716C] py-8 text-center">
              Generate variations to see your border style breakdown here.
            </p>
          ) : (
            <div className="space-y-3.5">
              {sortedStyles.map(([styleKey, count]) => {
                const pct = Math.max(4, Math.round((count / maxStyleCount) * 100));
                return (
                  <div key={styleKey} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-[#1C1917] capitalize">
                        {styleKey.replace(/-/g, ' ')}
                      </span>
                      <span className="font-mono-num text-[#57534E]">{count}</span>
                    </div>
                    <div className="h-2 bg-[#F0ECE5] rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#1F4E5F] rounded-full transition-[width] duration-200"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* AI Recommended Designs */}
        <div className="lg:col-span-6 bg-white rounded-xl border border-[#E5E0D8] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#1C1917]">
              AI Recommended Designs
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('upload')}
              className="text-xs font-medium text-[#1F4E5F] hover:underline cursor-pointer"
            >
              Analyze Images
            </button>
          </div>

          {analyzedImages.length === 0 ? (
            <p className="text-sm text-[#78716C] py-8 text-center">
              Upload product photos and click AI Analyze to receive color-matched Meesho border
              recommendations.
            </p>
          ) : (
            <div className="divide-y divide-[#F0ECE5]">
              {analyzedImages.slice(0, 5).map((img) => {
                const a = img.aiAnalysis!;
                return (
                  <div key={img.id} className="py-3 first:pt-0 last:pb-0 flex items-start gap-3">
                    <img
                      src={img.previewUrl}
                      alt={img.name}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-md object-contain bg-[#FAF9F6] border border-[#E5E0D8] shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-medium text-[#1C1917] truncate">
                          {a.productCategory} · {img.name}
                        </p>
                        <span className="text-[11px] text-[#78716C] capitalize shrink-0">
                          {a.recommendedTheme.replace(/-/g, ' ')}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-[#57534E] line-clamp-2">
                        {a.meeshoDesignRationale}
                      </p>
                      <div className="mt-1.5 flex items-center gap-1.5">
                        {a.dominantProductColors.slice(0, 4).map((c, idx) => (
                          <span
                            key={idx}
                            title={c.name}
                            className="w-3.5 h-3.5 rounded-full border border-black/15"
                            style={{ backgroundColor: c.hex }}
                          />
                        ))}
                        <span className="text-[11px] text-[#78716C] ml-1">
                          {a.safeStickerZones.length} safe sticker zones
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Bottom 2-column Shipping Comparisons & History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-6 bg-white rounded-xl border border-[#E5E0D8] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#1C1917]">
              Before &amp; After Price Comparisons
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('shipping')}
              className="text-xs font-medium text-[#1F4E5F] hover:underline cursor-pointer"
            >
              Open Shipping Lab
            </button>
          </div>

          {experiments.length === 0 ? (
            <p className="text-sm text-[#78716C] py-6 text-center">
              No image price experiments recorded yet.
            </p>
          ) : (
            <div className="divide-y divide-[#F0ECE5] text-xs">
              {experiments.slice(0, 5).map((exp) => (
                <div key={exp.id} className="py-2.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-medium text-[#1C1917] truncate">{exp.productLabel}</p>
                    <p className="text-[11px] text-[#78716C] truncate">{exp.borderSummary}</p>
                  </div>
                  <div className="text-right font-mono-num shrink-0">
                    <p className="text-[#1C1917]">
                      ₹{exp.priceBeforeInr.toFixed(0)} → ₹{exp.priceAfterInr.toFixed(0)}
                    </p>
                    <p className="text-[11px] text-[#78716C]">
                      {Math.abs(exp.priceDeltaInr) < 0.01
                        ? 'No change'
                        : `${exp.priceDeltaInr > 0 ? '+' : ''}₹${exp.priceDeltaInr.toFixed(2)}`}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-6 bg-white rounded-xl border border-[#E5E0D8] p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-semibold text-[#1C1917]">
              Shipping Analysis History
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('shipping')}
              className="text-xs font-medium text-[#1F4E5F] hover:underline cursor-pointer"
            >
              Analyze Parcel
            </button>
          </div>

          {costHistory.length === 0 ? (
            <p className="text-sm text-[#78716C] py-6 text-center">
              No package shipping analyses logged yet.
            </p>
          ) : (
            <div className="divide-y divide-[#F0ECE5] text-xs">
              {costHistory.slice(0, 5).map((rec) => (
                <div key={rec.id} className="py-2.5 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <p className="font-medium text-[#1C1917] truncate">{rec.category}</p>
                    <p className="text-[11px] font-mono-num text-[#78716C]">
                      {rec.actualWeightGrams}g actual · {rec.volumetricWeightGrams}g vol. · {rec.zone}
                    </p>
                  </div>
                  <div className="text-right font-mono-num shrink-0">
                    <p className="text-[#1C1917] font-medium">
                      ₹{rec.displayedShippingInr.toFixed(2)}
                    </p>
                    <p className="text-[11px] text-[#78716C]">
                      {rec.insight ? 'AI reviewed' : 'Logged'}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
