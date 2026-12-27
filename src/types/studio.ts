export type NavTab = 'dashboard' | 'upload' | 'settings' | 'gallery' | 'shipping';

export type BorderTypeSetting =
  | 'random'
  | 'thin'
  | 'medium'
  | 'thick'
  | 'gradient'
  | 'solid';

export type BorderKind = 'thin' | 'medium' | 'thick' | 'gradient' | 'solid' | 'none';

export type BorderCornerSetting = 'random' | 'rounded' | 'square';

export type ResolvedCorner = 'rounded' | 'square';

export type StickerSizeSetting = 'extra-small' | 'small' | 'medium' | 'large';

export type StickerStyleSetting = 'random' | 'stars' | 'hearts' | 'flowers' | 'mixed';

export type StickerCategory =
  | 'star'
  | 'heart'
  | 'sparkle'
  | 'flower'
  | 'bow'
  | 'butterfly'
  | 'circle'
  | 'dot'
  | 'symbol'
  | 'abstract';

export type SafeStickerZone =
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'
  | 'top-edge'
  | 'bottom-edge'
  | 'left-edge'
  | 'right-edge';

export type MeeshoTheme =
  | 'light-neutral'
  | 'dark-contrast'
  | 'pink-purple-glow'
  | 'warm-cream-beige'
  | 'sage-fresh'
  | 'luxury-gold';

export type MeeshoRecipeGroup =
  | 'minimal'
  | 'gradient'
  | 'solid'
  | 'sticker'
  | 'premium';

export type OptimizationMode = 'standard' | 'meesho-smart';

export type ExportFormat = 'jpg' | 'png' | 'webp';

export type GalleryFilter = 'all' | 'thin' | 'thick' | 'gradient' | 'solid';

export interface ProductColorSwatch {
  name: string;
  hex: string;
}

export interface AIImageAnalysis {
  productSummary: string;
  productCategory: string;
  productPosition: 'center' | 'left' | 'right' | 'top' | 'bottom' | 'full-frame';
  productCoveragePercent: number;
  emptySpaceScore: 'generous' | 'balanced' | 'tight';
  safeStickerZones: SafeStickerZone[];
  backgroundColorName: string;
  backgroundHex: string;
  dominantProductColors: ProductColorSwatch[];
  brightness: 'dark' | 'mid' | 'light';
  imageQuality: 'high' | 'good' | 'fair' | 'low';
  qualityNotes: string;
  mainProductVisibility: 'excellent' | 'good' | 'needs-margin';
  borderPlacementAdvice: string;
  recommendedTheme: MeeshoTheme;
  recommendedGradientIds: string[];
  recommendedSolidIds: string[];
  recommendedStickerCategories: StickerCategory[];
  recommendedCorners: 'rounded' | 'square' | 'mixed';
  meeshoDesignRationale: string;
  analyzedAt: number;
}

export interface GenerationSettings {
  optimizationMode: OptimizationMode;
  variationsPerImage: number; // 1–50
  enableBorders: boolean;
  borderType: BorderTypeSetting;
  borderThickness: number; // Multiplier 0.5–2.0 (default 1.0)
  borderCorner: BorderCornerSetting;
  enableStickers: boolean;
  stickerCount: number; // 0–5 (upper/target random range when random)
  stickerSize: StickerSizeSetting;
  stickerPlacement: 'border' | 'image' | 'both';
  stickerStyle: StickerStyleSetting;
  exportFormat: ExportFormat;
}

export const DEFAULT_SETTINGS: GenerationSettings = {
  optimizationMode: 'standard',
  variationsPerImage: 10,
  enableBorders: true,
  borderType: 'random',
  borderThickness: 1.0,
  borderCorner: 'random',
  enableStickers: true,
  stickerCount: 3,
  stickerSize: 'medium',
  stickerPlacement: 'both',
  stickerStyle: 'random',
  exportFormat: 'jpg',
};

export interface UploadedImage {
  id: string;
  index: number; // 1-based sequence index for filenames
  file: File;
  name: string;
  size: number;
  mimeType: string;
  width: number;
  height: number;
  previewUrl: string;
  loadError?: string;
  aiAnalysis?: AIImageAnalysis;
  aiAnalyzing?: boolean;
  aiError?: string;
}

export interface BorderSpec {
  kind: BorderKind;
  weightCategory: 'thin' | 'medium' | 'thick' | 'none';
  fillMode: 'solid' | 'gradient' | 'none';
  colorLabel: string;
  colors: string[];
  gradientAngle?: number; // degrees
  thicknessRatio: number; // fraction of min(imgW, imgH)
  thicknessPx: number;
  innerHairline?: boolean;
  innerHairlineColor?: string;
  corner: ResolvedCorner;
  cornerRadiusPx: number;
  outerRadiusPx: number;
  recipeGroup?: MeeshoRecipeGroup;
}

export interface StickerInstance {
  category: StickerCategory;
  x: number; // absolute center X on output canvas
  y: number; // absolute center Y on output canvas
  sizePx: number;
  rotationRad: number;
  color: string;
  accentColor: string;
  opacity: number;
}

export interface GeneratedVariation {
  shipping?: import('../engine/shipping').ShippingResult;
  id: string;
  sourceImageId: string;
  sourceImageIndex: number;
  sourceName: string;
  sourcePreviewUrl: string;
  variationNumber: number; // 1-based per source image
  filename: string;
  format: ExportFormat;
  status: 'ready' | 'error';
  errorMessage?: string;
  width: number;
  height: number;
  sourceWidth: number;
  sourceHeight: number;
  fileSizeBytes: number;
  blob?: Blob;
  previewUrl?: string;
  fullUrl?: string;
  border: BorderSpec;
  stickers: StickerInstance[];
  stickerSummary: string;
  signature: string;
  selected: boolean;
  createdAt: number;
  recipeGroup?: MeeshoRecipeGroup;
  aiDriven?: boolean;
}

export interface GenerationProgress {
  active: boolean;
  completed: number;
  total: number;
  failed: number;
  currentLabel: string;
  cancelled: boolean;
}

export interface ShippingExperimentRecord {
  id: string;
  createdAt: number;
  productLabel: string;
  variationLabel: string;
  originalWidth: number;
  originalHeight: number;
  originalSizeBytes: number;
  variationWidth: number;
  variationHeight: number;
  variationSizeBytes: number;
  variationFormat: ExportFormat;
  borderSummary: string;
  priceBeforeInr: number;
  priceAfterInr: number;
  priceDeltaInr: number;
  notes: string;
}

export interface ShippingAIInsight {
  summary: string;
  chargeableFactor: 'actual-weight' | 'volumetric-weight' | 'balanced';
  applicableFactors: string[];
  packagingInefficiencies: string[];
  legitimateSuggestions: string[];
  anomaliesToVerify: string[];
  disclaimer: string;
}

export interface ShippingCostRecord {
  id: string;
  createdAt: number;
  category: string;
  actualWeightGrams: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  volumetricWeightGrams: number;
  chargeableWeightGrams: number;
  displayedShippingInr: number;
  zone: string;
  insight?: ShippingAIInsight;
}

export interface StudioHistoryStats {
  totalUploadedLifetime: number;
  totalGeneratedLifetime: number;
  totalDownloadedLifetime: number;
  styleUsageCounts: Record<string, number>;
}

