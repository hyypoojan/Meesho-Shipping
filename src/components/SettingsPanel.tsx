import { RotateCcw, ArrowRight } from 'lucide-react';
import {
  BorderCornerSetting,
  BorderTypeSetting,
  DEFAULT_SETTINGS,
  ExportFormat,
  GenerationSettings,
  StickerSizeSetting,
  StickerStyleSetting,
} from '../types/studio';
import { GRADIENT_PRESETS, SOLID_COLORS } from '../engine/borderPalette';

interface SettingsPanelProps {
  settings: GenerationSettings;
  onChange: (next: GenerationSettings) => void;
  uploadedValidCount: number;
  generatedCount: number;
  isGenerating: boolean;
  onGenerateAll: () => void;
  onGoToUpload: () => void;
}

const BORDER_TYPES: Array<{ id: BorderTypeSetting; label: string }> = [
  { id: 'random', label: 'Random' },
  { id: 'thin', label: 'Thin' },
  { id: 'medium', label: 'Medium' },
  { id: 'thick', label: 'Thick' },
  { id: 'gradient', label: 'Gradient' },
  { id: 'solid', label: 'Solid' },
];

const CORNER_OPTIONS: Array<{ id: BorderCornerSetting; label: string }> = [
  { id: 'random', label: 'Random' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'square', label: 'Square' },
];

const STICKER_STYLES: Array<{ id: StickerStyleSetting; label: string }> = [
  { id: 'random', label: 'Random' },
  { id: 'stars', label: 'Stars' },
  { id: 'hearts', label: 'Hearts' },
  { id: 'flowers', label: 'Flowers' },
  { id: 'mixed', label: 'Mixed' },
];

const EXPORT_FORMATS: Array<{ id: ExportFormat; label: string; note: string }> = [
  { id: 'jpg', label: 'JPG', note: 'Smallest file, white matte on rounded corners' },
  { id: 'png', label: 'PNG', note: 'Lossless with transparent outer corners' },
  { id: 'webp', label: 'WEBP', note: 'High quality, compact with transparency' },
];

export function SettingsPanel({
  settings,
  onChange,
  uploadedValidCount,
  generatedCount,
  isGenerating,
  onGenerateAll,
  onGoToUpload,
}: SettingsPanelProps) {
  const update = <K extends keyof GenerationSettings>(key: K, value: GenerationSettings[K]) => {
    onChange({ ...settings, [key]: value });
  };

  const totalOutputs = uploadedValidCount * settings.variationsPerImage;

  // Schematic frame preview geometry (pure vector diagram showing proportion rules)
  const basePadding = !settings.enableBorders
    ? 0
    : settings.borderType === 'thin'
      ? 10
      : settings.borderType === 'medium'
        ? 22
        : settings.borderType === 'thick'
          ? 34
          : 22;
  const schematicPadding = Math.min(44, Math.round(basePadding * settings.borderThickness));
  const schematicOuterRadius =
    settings.enableBorders && settings.borderCorner !== 'square' ? 18 : 0;
  const schematicInnerRadius =
    settings.enableBorders && settings.borderCorner !== 'square' ? 10 : 0;
  const schematicBg = !settings.enableBorders
    ? 'transparent'
    : settings.borderType === 'gradient'
      ? 'linear-gradient(135deg, #F4A8C7 0%, #A688E0 100%)'
      : settings.borderType === 'solid'
        ? '#E8DDD0'
        : settings.borderType === 'thin'
          ? '#D89AA8'
          : 'linear-gradient(135deg, #DFB977 0%, #FAF2DE 100%)';

  const stickerDotSize = { 'extra-small': 9, small: 13, medium: 18, large: 24 }[settings.stickerSize];
  const stickerPreviewCount = settings.enableStickers ? settings.stickerCount : 0;
  const schematicCoords = [
    { top: 10, left: 10 },
    { top: 10, right: 10 },
    { bottom: 10, left: 10 },
    { bottom: 10, right: 10 },
    { top: 10, left: '48%' },
  ];

  return (
    <section aria-labelledby="settings-heading" className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1
            id="settings-heading"
            className="font-display text-3xl font-semibold tracking-tight text-[#1C1917]"
          >
            Generation Settings
          </h1>
          <p className="mt-1.5 text-[15px] text-[#57534E]">
            Configure border proportions, sticker accents, and variation count. Existing gallery
            images are preserved when you adjust settings.
          </p>
        </div>

        <button
          type="button"
          onClick={() => onChange({ ...DEFAULT_SETTINGS })}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#57534E] hover:text-[#1C1917] bg-white border border-[#E5E0D8] hover:border-[#D4CDC2] rounded-lg transition-colors cursor-pointer self-start sm:self-auto whitespace-nowrap shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Defaults
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left column: Controls */}
        <div className="lg:col-span-7 xl:col-span-8 space-y-6">
          {/* Optimization Mode */}
          <div className="bg-white rounded-xl border border-[#E5E0D8] p-6 shadow-[0_1px_2px_rgba(24,22,18,0.03)] space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold text-[#1C1917]">
                  Optimization Mode
                </h2>
                <p className="mt-0.5 text-sm text-[#78716C]">
                  Use AI analysis to tailor colors and safe sticker zones per product, or generate
                  using manual border rules.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-1 p-1 bg-[#F6F4F0] rounded-lg shrink-0">
                <button
                  type="button"
                  onClick={() => update('optimizationMode', 'standard')}
                  className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    settings.optimizationMode === 'standard'
                      ? 'bg-white text-[#1C1917] shadow-sm'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  Standard Mode
                </button>
                <button
                  type="button"
                  onClick={() => update('optimizationMode', 'meesho-smart')}
                  className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    settings.optimizationMode === 'meesho-smart'
                      ? 'bg-[#1F4E5F] text-white shadow-sm'
                      : 'text-[#57534E] hover:text-[#1C1917]'
                  }`}
                >
                  Meesho Smart Optimizer
                </button>
              </div>
            </div>

            {settings.optimizationMode === 'meesho-smart' && (
              <div className="rounded-lg bg-[#FAF9F6] border border-[#E5E0D8] p-4 text-xs text-[#57534E] space-y-1.5">
                <p className="font-medium text-[#1C1917]">
                  25-Variation Balanced Recipe (repeats proportionally for 1–50 outputs)
                </p>
                <p>
                  5 minimal borders · 5 color-matched gradients · 5 complementary solid frames · 5
                  decorative sticker accents · 5 premium ecommerce hairline frames.
                </p>
                <p className="text-[#78716C]">
                  Works best after running AI Analyze on your uploaded images. Dark products get
                  light cream/white borders; pink/brown products receive harmonious gradients.
                </p>
              </div>
            )}
          </div>

          {/* Batch Volume */}
          <div className="bg-white rounded-xl border border-[#E5E0D8] p-6 shadow-[0_1px_2px_rgba(24,22,18,0.03)] space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-base font-semibold text-[#1C1917]">
                  Batch Variations
                </h2>
                <p className="mt-0.5 text-sm text-[#78716C]">
                  Each variation gets a distinct combination of border style, color, and stickers.
                </p>
              </div>
              <div className="flex items-center gap-1.5 text-xs">
                {[10, 25, 50].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => update('variationsPerImage', preset)}
                    className={`px-3 py-1.5 rounded-md border font-mono-num transition-colors cursor-pointer ${
                      settings.variationsPerImage === preset
                        ? 'bg-[#1C1917] text-white border-[#1C1917]'
                        : 'bg-white text-[#57534E] border-[#E5E0D8] hover:border-[#D4CDC2]'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-4">
                <label
                  htmlFor="variations-range"
                  className="text-sm font-medium text-[#1C1917]"
                >
                  Variations per uploaded image
                </label>
                <input
                  id="variations-number"
                  type="number"
                  min={1}
                  max={50}
                  value={settings.variationsPerImage}
                  onChange={(e) => {
                    const parsed = parseInt(e.target.value, 10);
                    if (!Number.isNaN(parsed)) {
                      update('variationsPerImage', Math.max(1, Math.min(50, parsed)));
                    }
                  }}
                  aria-label="Number of variations per image"
                  className="w-20 px-2.5 py-1.5 text-sm text-right font-mono-num bg-[#FAF9F6] border border-[#E5E0D8] rounded-md text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1F4E5F]"
                />
              </div>
              <input
                id="variations-range"
                type="range"
                min={1}
                max={50}
                value={settings.variationsPerImage}
                onChange={(e) => update('variationsPerImage', Number(e.target.value))}
                className="studio-range w-full"
              />
              <div className="flex items-center justify-between text-xs font-mono-num text-[#78716C]">
                <span>1</span>
                <span>10</span>
                <span>25 (Meesho)</span>
                <span>50</span>
              </div>
            </div>
          </div>

          {/* Border Controls */}
          <div className="bg-white rounded-xl border border-[#E5E0D8] p-6 shadow-[0_1px_2px_rgba(24,22,18,0.03)] space-y-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold text-[#1C1917]">Borders</h2>
                <p className="mt-0.5 text-sm text-[#78716C]">
                  Thickness scales automatically with each image&apos;s dimensions without cropping.
                </p>
              </div>
              <label className="inline-flex items-center gap-2.5 cursor-pointer shrink-0 select-none">
                <span className="text-sm font-medium text-[#1C1917]">
                  {settings.enableBorders ? 'Enabled' : 'Disabled'}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.enableBorders}
                  onClick={() => update('enableBorders', !settings.enableBorders)}
                  className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4E5F] focus-visible:ring-offset-2 ${
                    settings.enableBorders ? 'bg-[#1C1917]' : 'bg-[#D4CDC2]'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                      settings.enableBorders ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </label>
            </div>

            <div
              className={`space-y-6 transition-opacity ${
                settings.enableBorders ? 'opacity-100' : 'opacity-45 pointer-events-none'
              }`}
            >
              {/* Border Type */}
              <div className="space-y-2.5">
                <span className="block text-sm font-medium text-[#1C1917]">Border type</span>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 p-1 bg-[#F6F4F0] rounded-lg">
                  {BORDER_TYPES.map((opt) => {
                    const active = settings.borderType === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => update('borderType', opt.id)}
                        className={`px-3 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-white text-[#1C1917] shadow-sm'
                            : 'text-[#57534E] hover:text-[#1C1917]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Border Thickness */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="thickness-range" className="text-sm font-medium text-[#1C1917]">
                    Border thickness scale
                  </label>
                  <span className="text-sm font-mono-num text-[#57534E]">
                    {Math.round(settings.borderThickness * 100)}%
                  </span>
                </div>
                <input
                  id="thickness-range"
                  type="range"
                  min={0.5}
                  max={2.0}
                  step={0.05}
                  value={settings.borderThickness}
                  onChange={(e) => update('borderThickness', Number(e.target.value))}
                  className="studio-range w-full"
                />
                <div className="flex items-center justify-between text-xs text-[#78716C]">
                  <span>Slimmer (50%)</span>
                  <span>Balanced (100%)</span>
                  <span>Bolder (200%)</span>
                </div>
              </div>

              {/* Border Corner */}
              <div className="space-y-2.5">
                <span className="block text-sm font-medium text-[#1C1917]">Border corners</span>
                <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#F6F4F0] rounded-lg max-w-sm">
                  {CORNER_OPTIONS.map((opt) => {
                    const active = settings.borderCorner === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => update('borderCorner', opt.id)}
                        className={`px-3 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-white text-[#1C1917] shadow-sm'
                            : 'text-[#57534E] hover:text-[#1C1917]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {/* Sticker Controls */}
          <div className="bg-white rounded-xl border border-[#E5E0D8] p-6 shadow-[0_1px_2px_rgba(24,22,18,0.03)] space-y-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-base font-semibold text-[#1C1917]">
                  Decorative Stickers
                </h2>
                <p className="mt-0.5 text-sm text-[#78716C]">
                  Subtle transparent icons (1%–4% width) placed on outer borders or calm corners.
                </p>
              </div>
              <label className="inline-flex items-center gap-2.5 cursor-pointer shrink-0 select-none">
                <span className="text-sm font-medium text-[#1C1917]">
                  {settings.enableStickers ? 'Enabled' : 'Disabled'}
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.enableStickers}
                  onClick={() => update('enableStickers', !settings.enableStickers)}
                  className={`relative w-11 h-6 rounded-full transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F4E5F] focus-visible:ring-offset-2 ${
                    settings.enableStickers ? 'bg-[#1C1917]' : 'bg-[#D4CDC2]'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
                      settings.enableStickers ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </label>
            </div>

            <div
              className={`space-y-6 transition-opacity ${
                settings.enableStickers ? 'opacity-100' : 'opacity-45 pointer-events-none'
              }`}
            >
              {/* Sticker Count */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <label htmlFor="sticker-count-range" className="text-sm font-medium text-[#1C1917]">
                    Maximum stickers per image
                  </label>
                  <span className="text-sm font-mono-num text-[#57534E]">
                    {settings.stickerCount === 0
                      ? '0 (none)'
                      : settings.stickerCount === 1
                        ? '1 sticker'
                        : `1–${settings.stickerCount} random`}
                  </span>
                </div>
                <input
                  id="sticker-count-range"
                  type="range"
                  min={0}
                  max={5}
                  step={1}
                  value={settings.stickerCount}
                  onChange={(e) => update('stickerCount', Number(e.target.value))}
                  className="studio-range w-full"
                />
                <div className="flex items-center justify-between text-xs font-mono-num text-[#78716C]">
                  <span>0</span>
                  <span>1</span>
                  <span>2</span>
                  <span>3</span>
                  <span>4</span>
                  <span>5</span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                {/* Sticker Size */}
                <div className="space-y-2.5">
                  <span className="block text-sm font-medium text-[#1C1917]">Sticker size</span>
                  <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#F6F4F0] rounded-lg">
                    {(
                      [
                        { id: 'extra-small', label: 'Extra Small' },
                        { id: 'small', label: 'Small' },
                        { id: 'medium', label: 'Medium' },
                        { id: 'large', label: 'Large' },
                      ] as Array<{ id: StickerSizeSetting; label: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => update('stickerSize', opt.id)}
                        className={`px-3 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          settings.stickerSize === opt.id
                            ? 'bg-white text-[#1C1917] shadow-sm'
                            : 'text-[#57534E] hover:text-[#1C1917]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-[#78716C]">
                    {
                      {
                        'extra-small': '1.1%–2.2%',
                        small: '2.2%–3.7%',
                        medium: '4.5%–6.2%',
                        large: '7%–9%',
                      }[settings.stickerSize]
                    }{' '}
                    of original image width
                  </p>
                </div>

                {/* Sticker Placement */}
                <div className="space-y-2.5">
                  <span className="block text-sm font-medium text-[#1C1917]">Sticker placement</span>
                  <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#F6F4F0] rounded-lg">
                    {(
                      [
                        { id: 'border', label: 'Border' },
                        { id: 'image', label: 'Image' },
                        { id: 'both', label: 'Banne' },
                      ] as const
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={settings.stickerPlacement === opt.id}
                        onClick={() => update('stickerPlacement', opt.id)}
                        className={`px-3 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          settings.stickerPlacement === opt.id
                            ? 'bg-white text-[#1C1917] shadow-sm'
                            : 'text-[#57534E] hover:text-[#1C1917]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                  <p className="text-xs text-[#78716C]">Image par stickers kinar ni najik j mukay che</p>
                </div>
              </div>

              {/* Sticker Style */}
              <div className="space-y-2.5">
                <span className="block text-sm font-medium text-[#1C1917]">Sticker style</span>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-1.5 p-1 bg-[#F6F4F0] rounded-lg">
                  {STICKER_STYLES.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => update('stickerStyle', opt.id)}
                      className={`px-3 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                        settings.stickerStyle === opt.id
                          ? 'bg-white text-[#1C1917] shadow-sm'
                          : 'text-[#57534E] hover:text-[#1C1917]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
                <p className="text-xs text-[#78716C]">
                  Includes stars, hearts, sparkles, flowers, bows, butterflies, circles, dots,
                  crescents, and minimal shapes.
                </p>
              </div>
            </div>
          </div>

          {/* Export Format */}
          <div className="bg-white rounded-xl border border-[#E5E0D8] p-6 shadow-[0_1px_2px_rgba(24,22,18,0.03)] space-y-4">
            <h2 className="font-display text-base font-semibold text-[#1C1917]">Export Format</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {EXPORT_FORMATS.map((fmt) => {
                const active = settings.exportFormat === fmt.id;
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => update('exportFormat', fmt.id)}
                    className={`text-left px-4 py-3 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#1C1917] bg-[#FAF9F6]'
                        : 'border-[#E5E0D8] bg-white hover:border-[#D4CDC2]'
                    }`}
                  >
                    <div className="text-sm font-semibold text-[#1C1917]">{fmt.label}</div>
                    <p className="mt-0.5 text-xs text-[#78716C]">{fmt.note}</p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right column: Proportion schematic + Palette preview + Primary Action */}
        <aside className="lg:col-span-5 xl:col-span-4 space-y-6 lg:sticky lg:top-24">
          <div className="bg-white rounded-xl border border-[#E5E0D8] p-6 shadow-[0_1px_2px_rgba(24,22,18,0.03)] space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-[#1C1917]">
                Proportion Guide
              </h2>
              <span className="text-xs font-mono-num text-[#78716C]">
                {settings.enableBorders ? `${settings.borderType} · ${settings.borderCorner}` : 'No border'}
              </span>
            </div>

            {/* Vector diagram illustrating frame/margin/sticker proportion */}
            <div className="aspect-square rounded-lg bg-[#FAF9F6] border border-[#F0ECE5] flex items-center justify-center p-6">
              <div
                className="relative w-full h-full flex items-center justify-center transition-all duration-200"
                style={{
                  background: schematicBg,
                  padding: `${schematicPadding}px`,
                  borderRadius: `${schematicOuterRadius}px`,
                }}
              >
                <div
                  className="w-full h-full bg-[#ECE8E1] border border-[#D4CDC2]/70 flex flex-col items-center justify-center text-center px-4 transition-all duration-200"
                  style={{ borderRadius: `${schematicInnerRadius}px` }}
                >
                  <span className="text-xs font-medium text-[#57534E]">Original image area</span>
                  <span className="mt-1 text-[11px] text-[#78716C]">
                    1:1 native pixels preserved
                  </span>
                </div>

                {Array.from({ length: stickerPreviewCount }).map((_, idx) => {
                  const pos = schematicCoords[idx];
                  if (!pos) return null;
                  return (
                    <svg
                      key={idx}
                      aria-hidden="true"
                      width={stickerDotSize}
                      height={stickerDotSize}
                      viewBox="0 0 24 24"
                      fill="#5A4032"
                      className="absolute opacity-80 transition-all duration-200"
                      style={{
                        ...pos,
                        transform: `rotate(${(idx * 19 - 14) % 36}deg)`,
                      }}
                    >
                      {settings.stickerStyle === 'hearts' ? (
                        <path d="M12 21s-7-4.5-9.2-8.8C1.2 9 3.1 5.5 6.8 5.5c2 0 3.7 1.1 5.2 2.8 1.5-1.7 3.2-2.8 5.2-2.8 3.7 0 5.6 3.5 4 6.7C19 16.5 12 21 12 21z" />
                      ) : settings.stickerStyle === 'flowers' ? (
                        <>
                          <circle cx="12" cy="6" r="4" />
                          <circle cx="18" cy="11" r="4" />
                          <circle cx="15.5" cy="17.5" r="4" />
                          <circle cx="8.5" cy="17.5" r="4" />
                          <circle cx="6" cy="11" r="4" />
                          <circle cx="12" cy="12" r="2.6" fill="#FFFFFF" />
                        </>
                      ) : (
                        <path d="M12 2l2.4 7.1H22l-6.1 4.4 2.3 7.2L12 16.3l-6.2 4.4 2.3-7.2L2 9.1h7.6L12 2z" />
                      )}
                    </svg>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2 text-xs text-[#57534E] border-t border-[#F0ECE5] pt-4">
              <div className="flex items-center justify-between">
                <span>Uploaded images</span>
                <span className="font-mono-num text-[#1C1917] font-medium">
                  {uploadedValidCount}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Planned outputs</span>
                <span className="font-mono-num text-[#1C1917] font-medium">{totalOutputs}</span>
              </div>
              {generatedCount > 0 && (
                <div className="flex items-center justify-between">
                  <span>Already in gallery</span>
                  <span className="font-mono-num text-[#1C1917] font-medium">{generatedCount}</span>
                </div>
              )}
            </div>

            {uploadedValidCount > 0 ? (
              <button
                type="button"
                disabled={isGenerating}
                onClick={onGenerateAll}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium rounded-lg bg-[#1C1917] text-white hover:bg-[#322E2A] disabled:bg-[#E5E0D8] disabled:text-[#78716C] disabled:cursor-not-allowed transition-colors cursor-pointer tabular-nums"
              >
                {isGenerating ? 'Generating…' : `Generate All (${totalOutputs})`}
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={onGoToUpload}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-medium rounded-lg bg-[#1F4E5F] text-white hover:bg-[#173D4A] transition-colors cursor-pointer"
              >
                Upload Images First
                <ArrowRight className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Curated Palette Swatches */}
          <div className="bg-white rounded-xl border border-[#E5E0D8] p-6 shadow-[0_1px_2px_rgba(24,22,18,0.03)] space-y-4">
            <h2 className="font-display text-sm font-semibold text-[#1C1917]">
              Included Border Palettes
            </h2>

            <div>
              <p className="text-xs text-[#78716C] mb-2">
                {GRADIENT_PRESETS.length} curated gradients
              </p>
              <div className="grid grid-cols-10 gap-1.5">
                {GRADIENT_PRESETS.slice(0, 10).map((g) => (
                  <span
                    key={g.id}
                    title={g.name}
                    className="aspect-square rounded-sm border border-black/5"
                    style={{
                      background: `linear-gradient(${g.angle}deg, ${g.colors.join(', ')})`,
                    }}
                  />
                ))}
              </div>
            </div>

            <div>
              <p className="text-xs text-[#78716C] mb-2">
                {SOLID_COLORS.length} solid &amp; pastel tones
              </p>
              <div className="grid grid-cols-10 gap-1.5">
                {SOLID_COLORS.slice(0, 20).map((c) => (
                  <span
                    key={c.id}
                    title={c.name}
                    className="aspect-square rounded-sm border border-black/10"
                    style={{ backgroundColor: c.hex }}
                  />
                ))}
              </div>
            </div>
          </div>
        </aside>
      </div>
    </section>
  );
}
