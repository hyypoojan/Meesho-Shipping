import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';
import { meeshoRouter } from './meesho.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const VALID_GRADIENT_IDS = [
  'pink-purple',
  'blue-cyan',
  'orange-pink',
  'beige-brown',
  'lavender-pink',
  'gold-cream',
  'black-grey',
  'rose-peach',
  'sage-cream',
  'sky-lavender',
  'ocean-mint',
  'cocoa-sand',
  'berry-blush',
  'honey-ivory',
  'slate-silver',
  'coral-lilac',
  'forest-sage',
  'pearl-champagne',
  'midnight-indigo',
  'apricot-cream',
];
const VALID_SOLID_IDS = [
  'white',
  'ivory',
  'beige',
  'sand',
  'cream-gold',
  'blush',
  'pastel-pink',
  'rose',
  'lavender',
  'purple',
  'powder-blue',
  'slate-blue',
  'sage',
  'olive',
  'mint',
  'peach',
  'butter',
  'caramel',
  'brown',
  'cocoa',
  'pearl-gray',
  'charcoal',
  'black',
  'teal-slate',
];
const VALID_STICKER_CATEGORIES = [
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
const VALID_ZONES = [
  'top-left',
  'top-right',
  'bottom-left',
  'bottom-right',
  'top-edge',
  'bottom-edge',
  'left-edge',
  'right-edge',
];

function extractHttpError(err: unknown): { status: number; message: string } {
  const raw = err as { status?: number; message?: string } | undefined;
  const status = typeof raw?.status === 'number' && raw.status >= 400 && raw.status < 600 ? raw.status : 500;
  const msg = typeof raw?.message === 'string' ? raw.message : 'AI service request failed.';

  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 503,
      message:
        'AI analysis is not configured yet. Please ensure GEMINI_API_KEY is set in Settings > Secrets. All manual border and sticker tools continue to work without AI.',
    };
  }
  if (status === 401 || status === 403 || msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
    return {
      status: 403,
      message:
        'The configured Gemini API key was rejected or lacks permission. Please verify it in Settings > Secrets.',
    };
  }
  if (status === 429 || msg.includes('RESOURCE_EXHAUSTED')) {
    return {
      status: 429,
      message:
        'AI analysis rate limit reached. Wait a moment and retry, or check your quota in Settings > Secrets.',
    };
  }
  return {
    status,
    message: msg.length > 260 ? `${msg.slice(0, 260)}…` : msg,
  };
}

function isFinitePositive(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 && value <= max;
}

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '10mb' }));

app.use('/api/meesho', meeshoRouter);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, aiConfigured: Boolean(process.env.GEMINI_API_KEY) });
});

// 1. AI Image Analysis Engine (Vision)
app.post('/api/ai/analyze-image', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          'AI analysis is not configured yet. Please set GEMINI_API_KEY in Settings > Secrets. Manual border and sticker generation works offline without AI.',
      });
      return;
    }

    const body = req.body ?? {};
    const imageBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
    const fileName = typeof body.fileName === 'string' ? body.fileName.slice(0, 120) : 'product';
    const width = Number(body.width) || 0;
    const height = Number(body.height) || 0;
    const fileSizeBytes = Number(body.fileSizeBytes) || 0;

    if (!imageBase64 || imageBase64.length > 8 * 1024 * 1024) {
      res.status(400).json({ error: 'Invalid or oversized image payload (max 6 MB encoded).' });
      return;
    }
    if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
      res.status(400).json({ error: 'Unsupported image MIME type. Use JPG, PNG, or WEBP.' });
      return;
    }
    if (!/^[A-Za-z0-9+/=]+$/.test(imageBase64)) {
      res.status(400).json({ error: 'Image payload must be valid base64 data.' });
      return;
    }

    const aspectRatio = width > 0 && height > 0 ? (width / height).toFixed(2) : 'unknown';

    const promptText = [
      `Analyze this ecommerce product image for framing, border color harmony, and small sticker placement.`,
      `Metadata: filename="${fileName}", originalDimensions=${width}x${height}px, aspectRatio=${aspectRatio}, fileSizeBytes=${fileSizeBytes}.`,
      `CRITICAL RULES:`,
      `- The main product must NEVER be altered, cropped, redrawn, or covered by stickers.`,
      `- Select border recommendations strictly complementary to the product's actual colors:`,
      `  * Dark products -> light beige, ivory, or white borders.`,
      `  * Light products -> dark charcoal, espresso, or soft pastel borders.`,
      `  * Pink products -> soft pink, blush, rose, or lavender-purple gradients.`,
      `  * Brown/earth products -> cream, beige, warm sand, or gold-cream borders.`,
      `- Choose gradient IDs ONLY from: ${VALID_GRADIENT_IDS.join(', ')}.`,
      `- Choose solid IDs ONLY from: ${VALID_SOLID_IDS.join(', ')}.`,
      `- Choose safeStickerZones ONLY from: ${VALID_ZONES.join(', ')}. Only include outer zones that do NOT overlap the main product.`,
      `- Choose sticker categories ONLY from: ${VALID_STICKER_CATEGORIES.join(', ')}.`,
      `- Do NOT claim that borders, colors, or stickers reduce shipping prices.`,
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are an ecommerce product presentation analyst. Return crisp, accurate visual analysis and tasteful border/sticker styling guidance. Never suggest altering the product or making misleading shipping-price claims.',
      input: [
        {
          type: 'image',
          mime_type: mimeType,
          data: imageBase64,
        },
        {
          type: 'text',
          text: promptText,
        },
      ],
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            productSummary: { type: 'string' },
            productCategory: { type: 'string' },
            productPosition: {
              type: 'string',
              enum: ['center', 'left', 'right', 'top', 'bottom', 'full-frame'],
            },
            productCoveragePercent: { type: 'number' },
            emptySpaceScore: { type: 'string', enum: ['generous', 'balanced', 'tight'] },
            safeStickerZones: {
              type: 'array',
              items: { type: 'string' },
            },
            backgroundColorName: { type: 'string' },
            backgroundHex: { type: 'string' },
            dominantProductColors: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  name: { type: 'string' },
                  hex: { type: 'string' },
                },
                required: ['name', 'hex'],
              },
            },
            brightness: { type: 'string', enum: ['dark', 'mid', 'light'] },
            imageQuality: { type: 'string', enum: ['high', 'good', 'fair', 'low'] },
            qualityNotes: { type: 'string' },
            mainProductVisibility: {
              type: 'string',
              enum: ['excellent', 'good', 'needs-margin'],
            },
            borderPlacementAdvice: { type: 'string' },
            recommendedTheme: {
              type: 'string',
              enum: [
                'light-neutral',
                'dark-contrast',
                'pink-purple-glow',
                'warm-cream-beige',
                'sage-fresh',
                'luxury-gold',
              ],
            },
            recommendedGradientIds: {
              type: 'array',
              items: { type: 'string' },
            },
            recommendedSolidIds: {
              type: 'array',
              items: { type: 'string' },
            },
            recommendedStickerCategories: {
              type: 'array',
              items: { type: 'string' },
            },
            recommendedCorners: { type: 'string', enum: ['rounded', 'square', 'mixed'] },
            meeshoDesignRationale: { type: 'string' },
          },
          required: [
            'productSummary',
            'productCategory',
            'productPosition',
            'productCoveragePercent',
            'emptySpaceScore',
            'safeStickerZones',
            'backgroundColorName',
            'backgroundHex',
            'dominantProductColors',
            'brightness',
            'imageQuality',
            'qualityNotes',
            'mainProductVisibility',
            'borderPlacementAdvice',
            'recommendedTheme',
            'recommendedGradientIds',
            'recommendedSolidIds',
            'recommendedStickerCategories',
            'recommendedCorners',
            'meeshoDesignRationale',
          ],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'AI returned an empty analysis response. Please try again.' });
      return;
    }

    const parsed = JSON.parse(rawText);

    // Sanitize enum/id lists against our known engine registries
    const safeGradientIds = Array.isArray(parsed.recommendedGradientIds)
      ? parsed.recommendedGradientIds.filter((id: string) => VALID_GRADIENT_IDS.includes(id))
      : [];
    const safeSolidIds = Array.isArray(parsed.recommendedSolidIds)
      ? parsed.recommendedSolidIds.filter((id: string) => VALID_SOLID_IDS.includes(id))
      : [];
    const safeStickers = Array.isArray(parsed.recommendedStickerCategories)
      ? parsed.recommendedStickerCategories.filter((c: string) => VALID_STICKER_CATEGORIES.includes(c))
      : [];
    const safeZones = Array.isArray(parsed.safeStickerZones)
      ? parsed.safeStickerZones.filter((z: string) => VALID_ZONES.includes(z))
      : [];

    const result = {
      productSummary: String(parsed.productSummary || ''),
      productCategory: String(parsed.productCategory || 'General Product'),
      productPosition: String(parsed.productPosition || 'center'),
      productCoveragePercent: Math.max(10, Math.min(100, Number(parsed.productCoveragePercent) || 60)),
      emptySpaceScore: parsed.emptySpaceScore || 'balanced',
      safeStickerZones: safeZones.length > 0 ? safeZones : ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
      backgroundColorName: String(parsed.backgroundColorName || 'Neutral'),
      backgroundHex: /^#[0-9a-fA-F]{3,6}$/.test(parsed.backgroundHex) ? parsed.backgroundHex : '#F5F5F5',
      dominantProductColors: Array.isArray(parsed.dominantProductColors)
        ? parsed.dominantProductColors
            .slice(0, 5)
            .map((c: { name?: string; hex?: string }) => ({
              name: String(c?.name || 'Color'),
              hex: /^#[0-9a-fA-F]{3,6}$/.test(c?.hex ?? '') ? c.hex! : '#78716C',
            }))
        : [],
      brightness: parsed.brightness || 'mid',
      imageQuality: parsed.imageQuality || 'good',
      qualityNotes: String(parsed.qualityNotes || ''),
      mainProductVisibility: parsed.mainProductVisibility || 'good',
      borderPlacementAdvice: String(parsed.borderPlacementAdvice || ''),
      recommendedTheme: parsed.recommendedTheme || 'warm-cream-beige',
      recommendedGradientIds: safeGradientIds.length > 0 ? safeGradientIds : ['beige-brown', 'pearl-champagne'],
      recommendedSolidIds: safeSolidIds.length > 0 ? safeSolidIds : ['ivory', 'beige', 'white'],
      recommendedStickerCategories: safeStickers.length > 0 ? safeStickers : ['star', 'sparkle', 'dot'],
      recommendedCorners: parsed.recommendedCorners || 'rounded',
      meeshoDesignRationale: String(parsed.meeshoDesignRationale || ''),
      analyzedAt: Date.now(),
    };

    res.json({ analysis: result });
  } catch (err) {
    const { status, message } = extractHttpError(err);
    res.status(status).json({ error: message });
  }
});

// 2. AI Shipping Cost Analyzer (Legitimate Logistics & Packaging Factors Only)
app.post('/api/ai/analyze-shipping', async (req, res) => {
  try {
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error:
          'AI shipping analysis requires GEMINI_API_KEY in Settings > Secrets. Volumetric weight math continues to calculate locally without AI.',
      });
      return;
    }

    const body = req.body ?? {};
    const weightGrams = Number(body.weightGrams);
    const lengthCm = Number(body.lengthCm);
    const widthCm = Number(body.widthCm);
    const heightCm = Number(body.heightCm);
    const displayedShippingInr = Number(body.displayedShippingInr);
    const category = typeof body.category === 'string' ? body.category.trim().slice(0, 80) : '';
    const destinationZone =
      typeof body.destinationZone === 'string' ? body.destinationZone.trim().slice(0, 40) : 'Unspecified';

    if (
      !isFinitePositive(weightGrams, 100000) ||
      !isFinitePositive(lengthCm, 300) ||
      !isFinitePositive(widthCm, 300) ||
      !isFinitePositive(heightCm, 300) ||
      !isFinitePositive(displayedShippingInr, 50000) ||
      !category
    ) {
      res.status(400).json({
        error: 'Please enter valid positive numbers for weight, dimensions, shipping price, and a product category.',
      });
      return;
    }

    const volumetricWeightGrams = Math.round(((lengthCm * widthCm * heightCm) / 5000) * 1000);
    const chargeableWeightGrams = Math.max(weightGrams, volumetricWeightGrams);
    const volumetricRatio = volumetricWeightGrams / weightGrams;

    const previousOrders = Array.isArray(body.previousOrders)
      ? body.previousOrders.slice(0, 12).map((o: Record<string, unknown>) => ({
          category: String(o?.category ?? '').slice(0, 60),
          actualWeightGrams: Number(o?.actualWeightGrams) || 0,
          volumetricWeightGrams: Number(o?.volumetricWeightGrams) || 0,
          displayedShippingInr: Number(o?.displayedShippingInr) || 0,
          zone: String(o?.zone ?? 'Unspecified').slice(0, 40),
        }))
      : [];

    const promptText = [
      `Analyze this legitimate ecommerce parcel profile for Meesho shipping cost accuracy and packaging efficiency.`,
      `Parcel Input:`,
      `- Product Category: ${category}`,
      `- Actual Packed Weight: ${weightGrams} g`,
      `- Dimensions: ${lengthCm} cm × ${widthCm} cm × ${heightCm} cm`,
      `- Volumetric Weight (L×W×H / 5000): ${volumetricWeightGrams} g`,
      `- Estimated Chargeable Weight (max of actual vs volumetric): ${chargeableWeightGrams} g`,
      `- Volumetric-to-Actual Ratio: ${volumetricRatio.toFixed(2)}x`,
      `- Displayed Meesho Shipping Price: ₹${displayedShippingInr}`,
      `- Destination Zone: ${destinationZone || 'Unspecified'}`,
      previousOrders.length > 0
        ? `- Previous Recorded Orders for Comparison: ${JSON.stringify(previousOrders)}`
        : `- Previous Recorded Orders: None yet.`,
      `Strict Policy Rules:`,
      `- NEVER recommend entering false weights, under-reporting dimensions, or misclassifying categories.`,
      `- Explicitly note that decorative image borders, stickers, or image edits do not affect shipping charges.`,
      `- Focus strictly on honest packaging right-sizing, accurate weighing/measurement, volumetric vs dead-weight slabs, destination zone variance, and checking for courier weight disputes when displayed charges seem inconsistent.`,
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are a careful, honest Indian ecommerce logistics analyst. Give practical, policy-compliant packaging and shipping verification advice. Never suggest falsifying package weight, dimensions, or category, and never claim image borders reduce shipping fees.',
      input: promptText,
      generation_config: {
        thinking_level: 'low',
      },
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            summary: { type: 'string' },
            chargeableFactor: { type: 'string', enum: ['actual-weight', 'volumetric-weight', 'balanced'] },
            applicableFactors: { type: 'array', items: { type: 'string' } },
            packagingInefficiencies: { type: 'array', items: { type: 'string' } },
            legitimateSuggestions: { type: 'array', items: { type: 'string' } },
            anomaliesToVerify: { type: 'array', items: { type: 'string' } },
            disclaimer: { type: 'string' },
          },
          required: [
            'summary',
            'chargeableFactor',
            'applicableFactors',
            'packagingInefficiencies',
            'legitimateSuggestions',
            'anomaliesToVerify',
            'disclaimer',
          ],
        },
      },
    });

    const rawText = interaction.output_text?.trim();
    if (!rawText) {
      res.status(502).json({ error: 'AI returned an empty shipping analysis. Please try again.' });
      return;
    }

    const parsed = JSON.parse(rawText);
    res.json({
      computed: {
        volumetricWeightGrams,
        chargeableWeightGrams,
        volumetricRatio: Number(volumetricRatio.toFixed(2)),
      },
      insight: {
        summary: String(parsed.summary || ''),
        chargeableFactor: parsed.chargeableFactor || 'balanced',
        applicableFactors: Array.isArray(parsed.applicableFactors)
          ? parsed.applicableFactors.map(String).slice(0, 6)
          : [],
        packagingInefficiencies: Array.isArray(parsed.packagingInefficiencies)
          ? parsed.packagingInefficiencies.map(String).slice(0, 6)
          : [],
        legitimateSuggestions: Array.isArray(parsed.legitimateSuggestions)
          ? parsed.legitimateSuggestions.map(String).slice(0, 6)
          : [],
        anomaliesToVerify: Array.isArray(parsed.anomaliesToVerify)
          ? parsed.anomaliesToVerify.map(String).slice(0, 6)
          : [],
        disclaimer: String(
          parsed.disclaimer ||
            'Always declare actual packed weight and dimensions accurately. Decorative image edits do not determine shipping rates.'
        ),
      },
    });
  } catch (err) {
    const { status, message } = extractHttpError(err);
    res.status(status).json({ error: message });
  }
});

async function startServer() {
  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, process.env.HOST || '127.0.0.1', () => {
    console.log(`Image Border Studio server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
