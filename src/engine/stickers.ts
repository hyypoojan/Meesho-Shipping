import {
  BorderSpec,
  SafeStickerZone,
  StickerCategory,
  StickerInstance,
  StickerSizeSetting,
  StickerStyleSetting,
} from '../types/studio';
import {
  STICKER_PALETTES_ON_DARK,
  STICKER_PALETTES_ON_LIGHT,
  estimateHexLuminance,
  pickAverageHex,
} from './borderPalette';

export const ALL_STICKER_CATEGORIES: StickerCategory[] = [
  'star',
  'heart',
  'sparkle',
  'flower',
  'bow',
  'butterfly',
  'circle',
  'dot',
  'symbol',
  'abstract',
];

const CATEGORY_LABELS: Record<StickerCategory, string> = {
  star: 'star',
  heart: 'heart',
  sparkle: 'sparkle',
  flower: 'flower',
  bow: 'bow',
  butterfly: 'butterfly',
  circle: 'circle',
  dot: 'dot',
  symbol: 'moon',
  abstract: 'arch',
};

const CATEGORY_PLURALS: Record<StickerCategory, string> = {
  star: 'stars',
  heart: 'hearts',
  sparkle: 'sparkles',
  flower: 'flowers',
  bow: 'bows',
  butterfly: 'butterflies',
  circle: 'circles',
  dot: 'dots',
  symbol: 'symbols',
  abstract: 'shapes',
};

export function summarizeStickers(stickers: StickerInstance[]): string {
  if (stickers.length === 0) return 'No stickers';
  const counts = new Map<StickerCategory, number>();
  for (const s of stickers) {
    counts.set(s.category, (counts.get(s.category) ?? 0) + 1);
  }
  if (counts.size === 1) {
    const [[cat, n]] = Array.from(counts.entries());
    return `${n} ${n === 1 ? CATEGORY_LABELS[cat] : CATEGORY_PLURALS[cat]}`;
  }
  if (counts.size === 2) {
    const parts = Array.from(counts.entries()).map(
      ([cat, n]) => `${n} ${n === 1 ? CATEGORY_LABELS[cat] : CATEGORY_PLURALS[cat]}`
    );
    return parts.join(', ');
  }
  return `${stickers.length} mixed stickers`;
}

export function resolveStickerPool(style: StickerStyleSetting): StickerCategory[] {
  switch (style) {
    case 'stars':
      return ['star', 'sparkle'];
    case 'hearts':
      return ['heart'];
    case 'flowers':
      return ['flower'];
    case 'mixed':
    case 'random':
    default:
      return ALL_STICKER_CATEGORIES;
  }
}

interface CandidateZone {
  x: number;
  y: number;
  isOnBorder: boolean;
  edgeVariance: number;
}

/**
 * Computes a tiny brightness/variance map of the image edges so stickers
 * placed over thin/borderless margins gravitate to calm empty pockets
 * instead of busy product details.
 */
function analyzeEdgeCalmness(
  img: HTMLImageElement
): { sampleHex: (nx: number, ny: number) => string; varianceAt: (nx: number, ny: number) => number } {
  const sampleSize = 32;
  const off = document.createElement('canvas');
  off.width = sampleSize;
  off.height = sampleSize;
  const ctx = off.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return {
      sampleHex: () => '#F5F5F5',
      varianceAt: () => 0,
    };
  }
  try {
    ctx.drawImage(img, 0, 0, sampleSize, sampleSize);
    const data = ctx.getImageData(0, 0, sampleSize, sampleSize).data;

    const getRgb = (px: number, py: number) => {
      const cx = Math.max(0, Math.min(sampleSize - 1, px));
      const cy = Math.max(0, Math.min(sampleSize - 1, py));
      const idx = (cy * sampleSize + cx) * 4;
      return [data[idx], data[idx + 1], data[idx + 2]];
    };

    const sampleHex = (nx: number, ny: number) => {
      const px = Math.round(nx * (sampleSize - 1));
      const py = Math.round(ny * (sampleSize - 1));
      const [r, g, b] = getRgb(px, py);
      const toHex = (v: number) => v.toString(16).padStart(2, '0');
      return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
    };

    const varianceAt = (nx: number, ny: number) => {
      const cx = Math.round(nx * (sampleSize - 1));
      const cy = Math.round(ny * (sampleSize - 1));
      const lumSamples: number[] = [];
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const [r, g, b] = getRgb(cx + dx, cy + dy);
          lumSamples.push(0.2126 * r + 0.7152 * g + 0.0722 * b);
        }
      }
      const mean = lumSamples.reduce((a, b) => a + b, 0) / lumSamples.length;
      const variance =
        lumSamples.reduce((sum, v) => sum + (v - mean) * (v - mean), 0) / lumSamples.length;
      return Math.sqrt(variance);
    };

    return { sampleHex, varianceAt };
  } catch {
    return {
      sampleHex: () => '#F5F5F5',
      varianceAt: () => 0,
    };
  }
}

function zoneMatches(zone: SafeStickerZone, nx: number, ny: number): boolean {
  switch (zone) {
    case 'top-left':
      return nx < 0.35 && ny < 0.35;
    case 'top-right':
      return nx > 0.65 && ny < 0.35;
    case 'bottom-left':
      return nx < 0.35 && ny > 0.65;
    case 'bottom-right':
      return nx > 0.65 && ny > 0.65;
    case 'top-edge':
      return ny < 0.2;
    case 'bottom-edge':
      return ny > 0.8;
    case 'left-edge':
      return nx < 0.2;
    case 'right-edge':
      return nx > 0.8;
  }
}

export function generateStickers(
  img: HTMLImageElement,
  border: BorderSpec,
  canvasWidth: number,
  canvasHeight: number,
  count: number,
  sizeSetting: StickerSizeSetting,
  styleSetting: StickerStyleSetting,
  allowedZones?: SafeStickerZone[],
  preferredCategories?: StickerCategory[],
  placement: 'border' | 'image' | 'both' = 'both'
): StickerInstance[] {
  if (count <= 0) return [];

  const imgW = img.naturalWidth || img.width;
  const imgH = img.naturalHeight || img.height;
  const borderPx = border.thicknessPx;

  // Sticker size: image width na 1%–9%
  const [baseMinRatio, baseMaxRatio] = {
    'extra-small': [0.011, 0.022],
    small: [0.022, 0.037],
    medium: [0.045, 0.062],
    large: [0.07, 0.09],
  }[sizeSetting];
  const minSizePx = Math.max(12, imgW * baseMinRatio);
  const maxSizePx = Math.max(minSizePx + 2, imgW * baseMaxRatio);

  const basePool = resolveStickerPool(styleSetting);
  const pool =
    preferredCategories && preferredCategories.length > 0 && (styleSetting === 'random' || styleSetting === 'mixed')
      ? preferredCategories
      : basePool;
  // Decide whether this variation uses a unified single sticker family or mixed
  const useSingleCategory =
    styleSetting === 'random'
      ? Math.random() < 0.55
      : styleSetting === 'stars' || styleSetting === 'hearts' || styleSetting === 'flowers';
  const primaryCategory = pool[Math.floor(Math.random() * pool.length)];

  const { sampleHex, varianceAt } = analyzeEdgeCalmness(img);

  // Build candidate anchor zones strictly around outer border or safe outer corners/margins
  // Never placing inside the central 70% product box
  const candidates: CandidateZone[] = [];

  const canFitInsideBorder = borderPx >= Math.min(minSizePx, imgW * 0.022) * 1.15;

  const useBorder = canFitInsideBorder && placement !== 'image';
  // Border patlo hoy to 'border' ma pn image ni kinar par j muke
  const useImage = placement !== 'border' || !canFitInsideBorder;

  if (useBorder) {
    // Place stickers gracefully inside the frame strip (all 4 corners + outer edges)
    const midB = borderPx / 2;
    const insetX = Math.max(midB, Math.min(borderPx * 0.55, canvasWidth * 0.08));
    const insetY = Math.max(midB, Math.min(borderPx * 0.55, canvasHeight * 0.08));

    const borderSpots: Array<[number, number]> = [
      // 4 corners
      [insetX, insetY],
      [canvasWidth - insetX, insetY],
      [insetX, canvasHeight - insetY],
      [canvasWidth - insetX, canvasHeight - insetY],
      // Top & bottom frame edges
      [canvasWidth * 0.22, midB],
      [canvasWidth * 0.36, midB],
      [canvasWidth * 0.5, midB],
      [canvasWidth * 0.64, midB],
      [canvasWidth * 0.78, midB],
      [canvasWidth * 0.22, canvasHeight - midB],
      [canvasWidth * 0.36, canvasHeight - midB],
      [canvasWidth * 0.5, canvasHeight - midB],
      [canvasWidth * 0.64, canvasHeight - midB],
      [canvasWidth * 0.78, canvasHeight - midB],
      // Left & right frame edges
      [midB, canvasHeight * 0.26],
      [midB, canvasHeight * 0.5],
      [midB, canvasHeight * 0.74],
      [canvasWidth - midB, canvasHeight * 0.26],
      [canvasWidth - midB, canvasHeight * 0.5],
      [canvasWidth - midB, canvasHeight * 0.74],
    ];

    for (const [x, y] of borderSpots) {
      candidates.push({ x, y, isOnBorder: true, edgeVariance: 0 });
    }
  }

  if (useImage) {
    const borderCandidates = candidates.splice(0);
    // Thin or no border: stay strictly in safe outer corners & perimeter band (~4%–11% from edge)
    const cornerNorms: Array<[number, number]> = [
      [0.055, 0.055],
      [0.11, 0.055],
      [0.055, 0.115],
      [0.945, 0.055],
      [0.89, 0.055],
      [0.945, 0.115],
      [0.055, 0.945],
      [0.11, 0.945],
      [0.055, 0.885],
      [0.945, 0.945],
      [0.89, 0.945],
      [0.945, 0.885],
      [0.24, 0.05],
      [0.76, 0.05],
      [0.24, 0.95],
      [0.76, 0.95],
      [0.048, 0.28],
      [0.952, 0.28],
      [0.048, 0.72],
      [0.952, 0.72],
      // image ni andar thoda deeper spots (vachche no product area khali rahe)
      [0.13, 0.13],
      [0.87, 0.13],
      [0.13, 0.87],
      [0.87, 0.87],
    ];
    const filteredNorms =
      allowedZones && allowedZones.length > 0
        ? cornerNorms.filter(([nx, ny]) => allowedZones.some((z) => zoneMatches(z, nx, ny)))
        : cornerNorms;
    const activeNorms = filteredNorms.length >= count ? filteredNorms : cornerNorms;

    for (const [nx, ny] of activeNorms) {
      candidates.push({
        x: borderPx + nx * imgW,
        y: borderPx + ny * imgH,
        isOnBorder: false,
        edgeVariance: varianceAt(nx, ny),
      });
    }
    // Sort calmer pockets first while keeping randomness
    candidates.sort((a, b) => a.edgeVariance - b.edgeVariance + (Math.random() - 0.5) * 14);

    // 'both': ek image par, ek border par, vaarafarti
    shuffle(borderCandidates);
    const imageCandidates = candidates.splice(0);
    for (let i = 0; i < Math.max(imageCandidates.length, borderCandidates.length); i++) {
      if (imageCandidates[i]) candidates.push(imageCandidates[i]);
      if (borderCandidates[i]) candidates.push(borderCandidates[i]);
    }
  } else {
    // Shuffle when placing inside border for rich visual variety
    shuffle(candidates);
  }

  const chosen: StickerInstance[] = [];
  const minSeparation = Math.max(maxSizePx * 2.2, Math.min(canvasWidth, canvasHeight) * 0.11);

  const borderAvgHex = border.colors.length > 0 ? pickAverageHex(border.colors) : '#FFFFFF';
  const borderIsDark = estimateHexLuminance(borderAvgHex) < 0.44;
  const harmoniousBorderPalette = borderIsDark
    ? [...STICKER_PALETTES_ON_DARK]
    : [...STICKER_PALETTES_ON_LIGHT];
  const baseColor =
    harmoniousBorderPalette[Math.floor(Math.random() * harmoniousBorderPalette.length)];
  const useUnifiedColor = Math.random() < 0.65;

  for (const spot of candidates) {
    if (chosen.length >= count) break;

    const jitterScale = spot.isOnBorder ? borderPx * 0.14 : imgW * 0.012;
    const x = Math.max(
      maxSizePx * 0.65,
      Math.min(canvasWidth - maxSizePx * 0.65, spot.x + (Math.random() - 0.5) * jitterScale)
    );
    const y = Math.max(
      maxSizePx * 0.65,
      Math.min(canvasHeight - maxSizePx * 0.65, spot.y + (Math.random() - 0.5) * jitterScale)
    );

    const tooClose = chosen.some((s) => Math.hypot(s.x - x, s.y - y) < minSeparation);
    if (tooClose) continue;

    // Pick size (capped nicely inside border thickness when inside border)
    let sizePx = minSizePx + Math.random() * (maxSizePx - minSizePx);
    if (spot.isOnBorder) {
      sizePx = Math.min(sizePx, Math.max(10, borderPx * 0.85));
    }

    const category = useSingleCategory
      ? primaryCategory
      : pool[Math.floor(Math.random() * pool.length)];

    let color = baseColor;
    if (!spot.isOnBorder) {
      // Sample actual background pixel behind sticker so it has crisp contrast
      const nx = Math.max(0, Math.min(1, (x - borderPx) / imgW));
      const ny = Math.max(0, Math.min(1, (y - borderPx) / imgH));
      const bgLum = estimateHexLuminance(sampleHex(nx, ny));
      const pal = bgLum < 0.46 ? STICKER_PALETTES_ON_DARK : STICKER_PALETTES_ON_LIGHT;
      color = pal[Math.floor(Math.random() * pal.length)];
    } else if (!useUnifiedColor) {
      color = harmoniousBorderPalette[Math.floor(Math.random() * harmoniousBorderPalette.length)];
    }

    const accentColor = estimateHexLuminance(color) < 0.45 ? '#FAF6F0' : '#FFFFFF';

    chosen.push({
      category,
      x,
      y,
      sizePx,
      rotationRad: (Math.random() - 0.5) * (Math.PI * 0.42), // gentle ±38° rotation
      color,
      accentColor,
      opacity: 0.86 + Math.random() * 0.14,
    });
  }

  return chosen;
}

function shuffle<T>(list: T[]): void {
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
}

export function drawSticker(ctx: CanvasRenderingContext2D, s: StickerInstance): void {
  const r = s.sizePx / 2;
  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.rotate(s.rotationRad);
  ctx.globalAlpha = s.opacity;
  ctx.fillStyle = s.color;
  ctx.strokeStyle = s.color;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (s.category) {
    case 'star': {
      // Crisp 5-point minimal star
      ctx.beginPath();
      const inner = r * 0.44;
      for (let i = 0; i < 10; i++) {
        const angle = (Math.PI / 5) * i - Math.PI / 2;
        const rad = i % 2 === 0 ? r : inner;
        const px = Math.cos(angle) * rad;
        const py = Math.sin(angle) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'sparkle': {
      // Delicate 4-point concave sparkle + tiny satellite speck
      const drawFourPoint = (cx: number, cy: number, rad: number) => {
        const inner = rad * 0.22;
        ctx.beginPath();
        ctx.moveTo(cx, cy - rad);
        ctx.quadraticCurveTo(cx + inner, cy - inner, cx + rad, cy);
        ctx.quadraticCurveTo(cx + inner, cy + inner, cx, cy + rad);
        ctx.quadraticCurveTo(cx - inner, cy + inner, cx - rad, cy);
        ctx.quadraticCurveTo(cx - inner, cy - inner, cx, cy - rad);
        ctx.closePath();
        ctx.fill();
      };
      drawFourPoint(-r * 0.08, r * 0.05, r * 0.92);
      drawFourPoint(r * 0.62, -r * 0.56, r * 0.34);
      break;
    }

    case 'heart': {
      ctx.beginPath();
      ctx.moveTo(0, r * 0.78);
      ctx.bezierCurveTo(-r * 1.05, r * 0.12, -r * 1.08, -r * 0.72, -r * 0.45, -r * 0.75);
      ctx.bezierCurveTo(-r * 0.14, -r * 0.76, 0, -r * 0.44, 0, -r * 0.36);
      ctx.bezierCurveTo(0, -r * 0.44, r * 0.14, -r * 0.76, r * 0.45, -r * 0.75);
      ctx.bezierCurveTo(r * 1.08, -r * 0.72, r * 1.05, r * 0.12, 0, r * 0.78);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'flower': {
      // Minimal 5-petal blossom with contrasting center dot
      for (let i = 0; i < 5; i++) {
        const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
        ctx.beginPath();
        ctx.ellipse(
          Math.cos(a) * r * 0.46,
          Math.sin(a) * r * 0.46,
          r * 0.38,
          r * 0.28,
          a,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.fillStyle = s.accentColor;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.24, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'bow': {
      // Cute minimal ribbon bow
      ctx.lineWidth = Math.max(1.2, r * 0.18);
      // Left loop
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-r * 0.85, -r * 0.78, -r * 1.05, r * 0.32, -r * 0.05, r * 0.08);
      ctx.closePath();
      ctx.fill();
      // Right loop
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(r * 0.85, -r * 0.78, r * 1.05, r * 0.32, r * 0.05, r * 0.08);
      ctx.closePath();
      ctx.fill();
      // Tails
      ctx.beginPath();
      ctx.moveTo(-r * 0.08, r * 0.08);
      ctx.quadraticCurveTo(-r * 0.36, r * 0.56, -r * 0.44, r * 0.85);
      ctx.moveTo(r * 0.08, r * 0.08);
      ctx.quadraticCurveTo(r * 0.36, r * 0.56, r * 0.44, r * 0.85);
      ctx.stroke();
      // Knot
      ctx.fillStyle = s.accentColor;
      ctx.beginPath();
      ctx.arc(0, r * 0.02, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'butterfly': {
      // Symmetric minimal butterfly
      const drawWing = (sign: number) => {
        // Upper wing
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.bezierCurveTo(
          sign * r * 0.4,
          -r * 0.92,
          sign * r * 1.08,
          -r * 0.65,
          sign * r * 0.78,
          -r * 0.02
        );
        ctx.closePath();
        ctx.fill();
        // Lower wing
        ctx.beginPath();
        ctx.moveTo(0, r * 0.06);
        ctx.bezierCurveTo(
          sign * r * 0.78,
          r * 0.02,
          sign * r * 0.72,
          r * 0.78,
          sign * r * 0.1,
          r * 0.62
        );
        ctx.closePath();
        ctx.fill();
      };
      drawWing(-1);
      drawWing(1);
      // Body
      ctx.fillStyle = s.accentColor;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.12, r * 0.09, r * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'circle': {
      // Minimal concentric ring
      ctx.lineWidth = Math.max(1.4, r * 0.22);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
      break;
    }

    case 'dot': {
      // Trio of aesthetic confetti dots
      const dots = [
        { x: -r * 0.34, y: -r * 0.22, rad: r * 0.32 },
        { x: r * 0.42, y: -r * 0.05, rad: r * 0.24 },
        { x: -r * 0.02, y: r * 0.44, rad: r * 0.2 },
      ];
      for (const d of dots) {
        ctx.beginPath();
        ctx.arc(d.x, d.y, d.rad, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'symbol': {
      // Delicate crescent moon
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.78, 0.35 * Math.PI, 1.65 * Math.PI, false);
      ctx.arc(r * 0.36, -r * 0.04, r * 0.62, 1.48 * Math.PI, 0.52 * Math.PI, true);
      ctx.closePath();
      ctx.fill();
      break;
    }

    case 'abstract': {
      // Minimal organic rounded arch / leaf shape
      ctx.beginPath();
      ctx.moveTo(0, -r * 0.85);
      ctx.bezierCurveTo(r * 0.82, -r * 0.5, r * 0.78, r * 0.58, 0, r * 0.82);
      ctx.bezierCurveTo(-r * 0.78, r * 0.58, -r * 0.82, -r * 0.5, 0, -r * 0.85);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = s.accentColor;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.14, r * 0.22, r * 0.34, 0, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }

  ctx.restore();
}
