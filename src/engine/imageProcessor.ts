import JSZip from 'jszip';
import {
  AIImageAnalysis,
  BorderKind,
  BorderSpec,
  ExportFormat,
  GeneratedVariation,
  GenerationSettings,
  MeeshoRecipeGroup,
  ResolvedCorner,
  StickerCategory,
  UploadedImage,
} from '../types/studio';
import { GRADIENT_PRESETS, SOLID_COLORS, estimateHexLuminance } from './borderPalette';
import { drawSticker, generateStickers, summarizeStickers } from './stickers';

const ALLOWED_MIME_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
const ALLOWED_EXT_RE = /\.(jpe?g|png|webp)$/i;

export function isSupportedImageFile(file: File): boolean {
  return ALLOWED_MIME_TYPES.has(file.type.toLowerCase()) || ALLOWED_EXT_RE.test(file.name);
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function buildVariationFilename(
  imageIndex: number,
  variationNumber: number,
  format: ExportFormat,
  totalImages: number,
  totalVariations: number
): string {
  const imgPad = Math.max(3, String(totalImages).length);
  const varPad = Math.max(2, String(totalVariations).length);
  return `image_${String(imageIndex).padStart(imgPad, '0')}_variation_${String(
    variationNumber
  ).padStart(varPad, '0')}.${format}`;
}

export function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode this image file.'));
    img.src = src;
  });
}

export async function inspectUploadedFile(file: File, index: number): Promise<UploadedImage> {
  const id = `src_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  const previewUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(previewUrl);
    return {
      id,
      index,
      file,
      name: file.name,
      size: file.size,
      mimeType: file.type || 'image/jpeg',
      width: img.naturalWidth,
      height: img.naturalHeight,
      previewUrl,
    };
  } catch (err) {
    return {
      id,
      index,
      file,
      name: file.name,
      size: file.size,
      mimeType: file.type || 'image/jpeg',
      width: 0,
      height: 0,
      previewUrl,
      loadError: err instanceof Error ? err.message : 'Failed to read image dimensions.',
    };
  }
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number
): void {
  const r = Math.max(0, Math.min(radius, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function pickFrom<T>(list: T[]): T {
  return list[Math.floor(Math.random() * list.length)];
}

/**
 * Resolves which Meesho Smart Optimizer variation group a 1-based variation index belongs to:
 * For 25 variations: 5 minimal + 5 gradient + 5 solid + 5 decorative sticker + 5 premium.
 * Cycles proportionally for any count from 1 to 50.
 */
export function getMeeshoRecipeGroup(variationNumber: number): MeeshoRecipeGroup {
  const groups: MeeshoRecipeGroup[] = ['minimal', 'gradient', 'solid', 'sticker', 'premium'];
  // Block into groups of 5 for the classic 25-variation recipe
  const zeroBased = variationNumber - 1;
  if (zeroBased < 25) {
    return groups[Math.floor(zeroBased / 5) % groups.length];
  }
  return groups[zeroBased % groups.length];
}

function resolveColorPoolsForAnalysis(analysis?: AIImageAnalysis) {
  const allGrads = GRADIENT_PRESETS;
  const allSolids = SOLID_COLORS;
  if (!analysis) {
    return { grads: allGrads, solids: allSolids };
  }

  const aiGrads = allGrads.filter((g) => analysis.recommendedGradientIds.includes(g.id));
  const aiSolids = allSolids.filter((s) => analysis.recommendedSolidIds.includes(s.id));

  // Supplement intelligently based on brightness if AI returned fewer than 4 presets
  let fallbackSolids = allSolids;
  if (analysis.brightness === 'dark') {
    fallbackSolids = allSolids.filter((s) => s.luminance === 'light');
  } else if (analysis.brightness === 'light') {
    fallbackSolids = allSolids.filter((s) => s.luminance === 'dark' || s.luminance === 'mid');
  }

  const mergedSolids =
    aiSolids.length >= 3
      ? aiSolids
      : Array.from(new Map([...aiSolids, ...fallbackSolids].map((s) => [s.id, s])).values());

  const mergedGrads =
    aiGrads.length >= 3
      ? aiGrads
      : Array.from(
          new Map([...aiGrads, ...allGrads.slice(0, 10)].map((g) => [g.id, g])).values()
        );

  return { grads: mergedGrads, solids: mergedSolids };
}

/**
 * Generates a unique BorderSpec honoring user settings or Meesho Smart Optimizer AI guidance,
 * avoiding duplicates already recorded in `usedSignatures`.
 */
export function createUniqueBorderSpec(
  imgW: number,
  imgH: number,
  settings: GenerationSettings,
  usedSignatures: Set<string>,
  variationSeedIndex: number,
  aiAnalysis?: AIImageAnalysis,
  recipeGroup?: MeeshoRecipeGroup
): { border: BorderSpec; key: string } {
  if (!settings.enableBorders) {
    return {
      border: {
        kind: 'none',
        weightCategory: 'none',
        fillMode: 'none',
        colorLabel: 'No border',
        colors: [],
        thicknessRatio: 0,
        thicknessPx: 0,
        corner: 'square',
        cornerRadiusPx: 0,
        outerRadiusPx: 0,
        recipeGroup,
      },
      key: `none|${recipeGroup ?? 'std'}`,
    };
  }

  const baseDim = Math.min(imgW, imgH);
  const multiplier = Math.max(0.4, Math.min(2.2, settings.borderThickness));
  const { grads, solids } = resolveColorPoolsForAnalysis(aiAnalysis);

  const randomOrder: Array<Exclude<BorderKind, 'none'>> = [
    'thin',
    'gradient',
    'thick',
    'solid',
    'medium',
  ];

  const maxAttempts = 40;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    let chosenKind: Exclude<BorderKind, 'none'>;
    let fillMode: 'solid' | 'gradient';
    let weightCategory: 'thin' | 'medium' | 'thick';

    if (recipeGroup === 'minimal') {
      chosenKind = 'thin';
      fillMode = 'solid';
      weightCategory = 'thin';
    } else if (recipeGroup === 'gradient') {
      chosenKind = 'gradient';
      fillMode = 'gradient';
      weightCategory = pickFrom(['medium', 'medium', 'thick']);
    } else if (recipeGroup === 'solid') {
      chosenKind = 'solid';
      fillMode = 'solid';
      weightCategory = pickFrom(['medium', 'thick']);
    } else if (recipeGroup === 'sticker') {
      chosenKind = pickFrom(['solid', 'medium', 'gradient']);
      fillMode = chosenKind === 'gradient' ? 'gradient' : 'solid';
      weightCategory = pickFrom(['medium', 'thick']);
    } else if (recipeGroup === 'premium') {
      chosenKind = Math.random() < 0.5 ? 'gradient' : 'thick';
      fillMode = chosenKind === 'gradient' ? 'gradient' : 'solid';
      weightCategory = pickFrom(['medium', 'thick']);
    } else {
      chosenKind =
        settings.borderType === 'random'
          ? attempt < 6
            ? randomOrder[(variationSeedIndex + attempt) % randomOrder.length]
            : pickFrom(randomOrder)
          : settings.borderType;

      if (chosenKind === 'gradient') {
        fillMode = 'gradient';
      } else if (chosenKind === 'solid') {
        fillMode = 'solid';
      } else if (chosenKind === 'thin') {
        fillMode = Math.random() < 0.2 ? 'gradient' : 'solid';
      } else {
        fillMode = Math.random() < 0.28 ? 'gradient' : 'solid';
      }

      if (chosenKind === 'thin') {
        weightCategory = 'thin';
      } else if (chosenKind === 'medium') {
        weightCategory = 'medium';
      } else if (chosenKind === 'thick') {
        weightCategory = 'thick';
      } else if (chosenKind === 'gradient') {
        weightCategory = pickFrom(['thin', 'medium', 'medium', 'thick']);
      } else {
        weightCategory = pickFrom(['thin', 'medium', 'thick']);
      }
    }

    let rawRatio: number;
    if (weightCategory === 'thin') {
      rawRatio = 0.011 + Math.random() * 0.013;
    } else if (weightCategory === 'medium') {
      rawRatio = 0.032 + Math.random() * 0.022;
    } else {
      rawRatio = 0.062 + Math.random() * 0.038;
    }

    const thicknessRatio = rawRatio * multiplier;
    const thicknessPx = Math.max(
      weightCategory === 'thin' ? 4 : weightCategory === 'medium' ? 14 : 26,
      Math.round(baseDim * thicknessRatio)
    );

    const cornerPref =
      settings.borderCorner !== 'random'
        ? settings.borderCorner
        : aiAnalysis?.recommendedCorners && aiAnalysis.recommendedCorners !== 'mixed'
          ? Math.random() < 0.72
            ? aiAnalysis.recommendedCorners
            : aiAnalysis.recommendedCorners === 'rounded'
              ? 'square'
              : 'rounded'
          : Math.random() < 0.55
            ? 'rounded'
            : 'square';

    const corner: ResolvedCorner = cornerPref === 'rounded' ? 'rounded' : 'square';

    const cornerRadiusPx =
      corner === 'rounded'
        ? Math.max(10, Math.round(Math.min(baseDim * 0.042, thicknessPx * 1.35 + baseDim * 0.018)))
        : 0;
    const outerRadiusPx =
      corner === 'rounded' ? Math.max(14, Math.round(cornerRadiusPx + thicknessPx * 0.45)) : 0;

    let colorLabel = '';
    let colors: string[] = [];
    let gradientAngle: number | undefined;
    let colorKey = '';

    // Pick from AI-curated pool first in Meesho Smart mode, broadening on retries so 25–50 stay unique
    const useCurated = Boolean(aiAnalysis) && attempt < 18;
    if (fillMode === 'gradient') {
      const preset = pickFrom(useCurated ? grads : GRADIENT_PRESETS);
      colorLabel = preset.name;
      colors = preset.colors;
      gradientAngle = preset.angle;
      colorKey = preset.id;
    } else {
      const preset = pickFrom(useCurated ? solids : SOLID_COLORS);
      colorLabel = preset.name;
      colors = [preset.hex];
      colorKey = preset.id;
    }

    const innerHairline =
      recipeGroup === 'premium' ||
      (fillMode === 'solid' && weightCategory !== 'thin' && Math.random() < 0.34);
    const avgBase = colors[0] ?? '#FFFFFF';
    const innerHairlineColor = innerHairline
      ? estimateHexLuminance(avgBase) < 0.45
        ? 'rgba(255,255,255,0.34)'
        : 'rgba(28,25,23,0.16)'
      : undefined;

    const key = `${recipeGroup ?? 'std'}|${chosenKind}|${fillMode}|${weightCategory}|${colorKey}|${corner}`;
    if (!usedSignatures.has(key) || attempt === maxAttempts - 1) {
      return {
        border: {
          kind: chosenKind,
          weightCategory,
          fillMode,
          colorLabel,
          colors,
          gradientAngle,
          thicknessRatio,
          thicknessPx,
          innerHairline,
          innerHairlineColor,
          corner,
          cornerRadiusPx,
          outerRadiusPx,
          recipeGroup,
        },
        key,
      };
    }
  }

  const fallback = SOLID_COLORS[0];
  return {
    border: {
      kind: 'solid',
      weightCategory: 'medium',
      fillMode: 'solid',
      colorLabel: fallback.name,
      colors: [fallback.hex],
      thicknessRatio: 0.04,
      thicknessPx: Math.max(16, Math.round(baseDim * 0.04)),
      corner: 'square',
      cornerRadiusPx: 0,
      outerRadiusPx: 0,
      recipeGroup,
    },
    key: `solid|fallback|${variationSeedIndex}`,
  };
}

function getMimeType(format: ExportFormat): string {
  switch (format) {
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'jpg':
    default:
      return 'image/jpeg';
  }
}

function canvasToBlob(canvas: HTMLCanvasElement, format: ExportFormat): Promise<Blob> {
  const mime = getMimeType(format);
  const quality = format === 'png' ? undefined : 0.94;
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to export canvas image.'));
      },
      mime,
      quality
    );
  });
}

async function createPreviewBlob(sourceCanvas: HTMLCanvasElement, format: ExportFormat): Promise<Blob> {
  const maxDim = 640;
  const sw = sourceCanvas.width;
  const sh = sourceCanvas.height;
  if (sw <= maxDim && sh <= maxDim) {
    return canvasToBlob(sourceCanvas, format);
  }
  const scale = maxDim / Math.max(sw, sh);
  const tw = Math.max(1, Math.round(sw * scale));
  const th = Math.max(1, Math.round(sh * scale));
  const thumb = document.createElement('canvas');
  thumb.width = tw;
  thumb.height = th;
  const tctx = thumb.getContext('2d');
  if (!tctx) return canvasToBlob(sourceCanvas, format);
  tctx.imageSmoothingEnabled = true;
  tctx.imageSmoothingQuality = 'high';
  tctx.drawImage(sourceCanvas, 0, 0, tw, th);
  const thumbFormat: ExportFormat = format === 'png' ? 'png' : 'webp';
  return new Promise((resolve, reject) => {
    thumb.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error('Failed to create preview thumbnail.'));
      },
      getMimeType(thumbFormat),
      0.86
    );
  });
}

function paintBorderBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  border: BorderSpec,
  format: ExportFormat
): void {
  if (border.fillMode === 'none') {
    return;
  }

  // For JPG (no alpha), fill canvas corners with crisp white matte behind rounded outer card
  if (border.corner === 'rounded' && border.outerRadiusPx > 0 && format === 'jpg') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
  }

  ctx.save();
  if (border.corner === 'rounded' && border.outerRadiusPx > 0) {
    drawRoundedRectPath(ctx, 0, 0, width, height, border.outerRadiusPx);
    ctx.clip();
  }

  if (border.fillMode === 'gradient' && border.colors.length >= 2) {
    const angleRad = ((border.gradientAngle ?? 135) * Math.PI) / 180;
    const dx = Math.cos(angleRad) * (width / 2);
    const dy = Math.sin(angleRad) * (height / 2);
    const cx = width / 2;
    const cy = height / 2;
    const grad = ctx.createLinearGradient(cx - dx, cy - dy, cx + dx, cy + dy);
    const lastIdx = border.colors.length - 1;
    border.colors.forEach((c, idx) => grad.addColorStop(idx / lastIdx, c));
    ctx.fillStyle = grad;
  } else {
    ctx.fillStyle = border.colors[0] ?? '#FFFFFF';
  }

  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

export async function renderSingleVariation(
  source: UploadedImage,
  variationNumber: number,
  totalImages: number,
  totalVariations: number,
  settings: GenerationSettings,
  usedSignatures: Set<string>,
  loadedImg?: HTMLImageElement
): Promise<GeneratedVariation> {
  const filename = buildVariationFilename(
    source.index,
    variationNumber,
    settings.exportFormat,
    totalImages,
    totalVariations
  );
  const id = `var_${source.id}_${variationNumber}_${Date.now()}_${Math.random()
    .toString(36)
    .slice(2, 7)}`;

  try {
    const img = loadedImg ?? (await loadImageElement(source.previewUrl));
    const imgW = img.naturalWidth;
    const imgH = img.naturalHeight;
    if (!imgW || !imgH) {
      throw new Error('Image has invalid dimensions.');
    }

    const isMeeshoMode = settings.optimizationMode === 'meesho-smart';
    const recipeGroup = isMeeshoMode ? getMeeshoRecipeGroup(variationNumber) : undefined;
    const aiAnalysis = source.aiAnalysis;

    const { border, key: borderKey } = createUniqueBorderSpec(
      imgW,
      imgH,
      settings,
      usedSignatures,
      variationNumber - 1,
      isMeeshoMode ? aiAnalysis : undefined,
      recipeGroup
    );

    const outW = imgW + border.thicknessPx * 2;
    const outH = imgH + border.thicknessPx * 2;

    const canvas = document.createElement('canvas');
    canvas.width = outW;
    canvas.height = outH;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas 2D context is unavailable.');
    }

    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // 1. Draw border background
    paintBorderBackground(ctx, outW, outH, border, settings.exportFormat);

    // 2. Draw ORIGINAL image completely untouched at 1:1 native pixel resolution, centered
    if (border.thicknessPx > 0 && border.corner === 'rounded' && border.cornerRadiusPx > 0) {
      ctx.save();
      drawRoundedRectPath(
        ctx,
        border.thicknessPx,
        border.thicknessPx,
        imgW,
        imgH,
        border.cornerRadiusPx
      );
      ctx.clip();
      ctx.drawImage(img, border.thicknessPx, border.thicknessPx, imgW, imgH);
      ctx.restore();

      if (border.innerHairline && border.innerHairlineColor) {
        ctx.save();
        drawRoundedRectPath(
          ctx,
          border.thicknessPx,
          border.thicknessPx,
          imgW,
          imgH,
          border.cornerRadiusPx
        );
        ctx.strokeStyle = border.innerHairlineColor;
        ctx.lineWidth = Math.max(1.5, Math.round(Math.min(imgW, imgH) * 0.002));
        ctx.stroke();
        ctx.restore();
      }
    } else {
      ctx.drawImage(img, border.thicknessPx, border.thicknessPx, imgW, imgH);
      if (border.thicknessPx > 0 && border.innerHairline && border.innerHairlineColor) {
        ctx.save();
        ctx.strokeStyle = border.innerHairlineColor;
        ctx.lineWidth = Math.max(1.5, Math.round(Math.min(imgW, imgH) * 0.002));
        ctx.strokeRect(border.thicknessPx, border.thicknessPx, imgW, imgH);
        ctx.restore();
      }
    }

    // 3. Draw small decorative stickers around frame / calm edges
    let stickerCount = 0;
    if (recipeGroup === 'sticker') {
      stickerCount = settings.enableStickers ? Math.max(3, Math.min(5, settings.stickerCount || 4)) : 0;
    } else if (recipeGroup === 'minimal') {
      stickerCount = settings.enableStickers ? (Math.random() < 0.5 ? 1 : 0) : 0;
    } else if (settings.enableStickers && settings.stickerCount > 0) {
      stickerCount =
        settings.stickerCount === 1
          ? 1
          : Math.max(1, Math.min(5, Math.floor(Math.random() * settings.stickerCount) + 1));
    }

    const stickers = generateStickers(
      img,
      border,
      outW,
      outH,
      stickerCount,
      settings.stickerSize,
      settings.stickerStyle,
      aiAnalysis?.safeStickerZones,
      isMeeshoMode ? (aiAnalysis?.recommendedStickerCategories as StickerCategory[] | undefined) : undefined,
      settings.stickerPlacement
    );

    for (const sticker of stickers) {
      drawSticker(ctx, sticker);
    }

    const stickerSummary = summarizeStickers(stickers);
    const signature = `${borderKey}|${stickers.map((s) => s.category).join(',')}`;
    usedSignatures.add(borderKey);
    usedSignatures.add(signature);

    const [fullBlob, previewBlob] = await Promise.all([
      canvasToBlob(canvas, settings.exportFormat),
      createPreviewBlob(canvas, settings.exportFormat),
    ]);

    const fullUrl = URL.createObjectURL(fullBlob);
    const previewUrl = URL.createObjectURL(previewBlob);

    return {
      id,
      sourceImageId: source.id,
      sourceImageIndex: source.index,
      sourceName: source.name,
      sourcePreviewUrl: source.previewUrl,
      variationNumber,
      filename,
      format: settings.exportFormat,
      status: 'ready',
      width: outW,
      height: outH,
      sourceWidth: imgW,
      sourceHeight: imgH,
      fileSizeBytes: fullBlob.size,
      blob: fullBlob,
      previewUrl,
      fullUrl,
      border,
      stickers,
      stickerSummary,
      signature,
      selected: false,
      createdAt: Date.now(),
      recipeGroup,
      aiDriven: Boolean(isMeeshoMode && aiAnalysis),
    };
  } catch (err) {
    return {
      id,
      sourceImageId: source.id,
      sourceImageIndex: source.index,
      sourceName: source.name,
      sourcePreviewUrl: source.previewUrl,
      variationNumber,
      filename,
      format: settings.exportFormat,
      status: 'error',
      errorMessage: err instanceof Error ? err.message : 'Unable to process this image variation.',
      width: source.width,
      height: source.height,
      sourceWidth: source.width,
      sourceHeight: source.height,
      fileSizeBytes: 0,
      border: {
        kind: 'none',
        weightCategory: 'none',
        fillMode: 'none',
        colorLabel: 'Failed',
        colors: [],
        thicknessRatio: 0,
        thicknessPx: 0,
        corner: 'square',
        cornerRadiusPx: 0,
        outerRadiusPx: 0,
      },
      stickers: [],
      stickerSummary: '—',
      signature: 'error',
      selected: false,
      createdAt: Date.now(),
    };
  }
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Delay revocation slightly so browser finishes initiating download
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export async function downloadVariationsAsZip(
  variations: GeneratedVariation[],
  zipFilename: string,
  onProgress?: (percent: number) => void
): Promise<void> {
  const ready = variations.filter((v) => v.status === 'ready' && v.blob);
  if (ready.length === 0) return;

  const zip = new JSZip();
  const seenNames = new Set<string>();

  for (const item of ready) {
    let fname = item.filename;
    if (seenNames.has(fname)) {
      const dot = fname.lastIndexOf('.');
      const base = dot >= 0 ? fname.slice(0, dot) : fname;
      const ext = dot >= 0 ? fname.slice(dot) : '';
      let suffix = 2;
      while (seenNames.has(`${base}_${suffix}${ext}`)) suffix++;
      fname = `${base}_${suffix}${ext}`;
    }
    seenNames.add(fname);
    zip.file(fname, item.blob!);
  }

  const blob = await zip.generateAsync(
    { type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 4 } },
    (meta) => {
      onProgress?.(Math.round(meta.percent));
    }
  );

  triggerBlobDownload(blob, zipFilename);
}

export function revokeVariationUrls(v: GeneratedVariation): void {
  if (v.previewUrl) URL.revokeObjectURL(v.previewUrl);
  if (v.fullUrl) URL.revokeObjectURL(v.fullUrl);
}
