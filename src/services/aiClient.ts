import { AIImageAnalysis, ShippingAIInsight, ShippingCostRecord, UploadedImage } from '../types/studio';
import { loadImageElement } from '../engine/imageProcessor';

/**
 * Downscales an image cleanly into a compact JPEG/WEBP base64 string solely for
 * optional AI vision analysis. The original full-resolution file is NEVER altered.
 */
async function encodeImageForAnalysis(
  img: UploadedImage
): Promise<{ imageBase64: string; mimeType: 'image/jpeg' | 'image/png' | 'image/webp' }> {
  const el = await loadImageElement(img.previewUrl);
  const maxDim = 960;
  const w = el.naturalWidth || img.width || 800;
  const h = el.naturalHeight || img.height || 800;
  const scale = Math.min(1, maxDim / Math.max(w, h));
  const tw = Math.max(1, Math.round(w * scale));
  const th = Math.max(1, Math.round(h * scale));

  const canvas = document.createElement('canvas');
  canvas.width = tw;
  canvas.height = th;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas context unavailable for analysis preview.');

  // White matte for transparent PNG/WEBP previews sent as JPEG
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, tw, th);
  ctx.drawImage(el, 0, 0, tw, th);

  const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx < 0) throw new Error('Failed to encode analysis preview.');
  return {
    imageBase64: dataUrl.slice(commaIdx + 1),
    mimeType: 'image/jpeg',
  };
}

export async function analyzeProductImageWithAI(img: UploadedImage): Promise<AIImageAnalysis> {
  const { imageBase64, mimeType } = await encodeImageForAnalysis(img);
  const response = await fetch('/api/ai/analyze-image', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      imageBase64,
      mimeType,
      fileName: img.name,
      width: img.width,
      height: img.height,
      fileSizeBytes: img.size,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error || `AI analysis failed (${response.status}).`);
  }
  if (!data?.analysis) {
    throw new Error('AI analysis returned no structured result.');
  }
  return data.analysis as AIImageAnalysis;
}

export interface ShippingAnalysisRequest {
  weightGrams: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  category: string;
  displayedShippingInr: number;
  destinationZone: string;
  previousOrders: ShippingCostRecord[];
}

export async function analyzeShippingCostWithAI(payload: ShippingAnalysisRequest): Promise<{
  computed: {
    volumetricWeightGrams: number;
    chargeableWeightGrams: number;
    volumetricRatio: number;
  };
  insight: ShippingAIInsight;
}> {
  const response = await fetch('/api/ai/analyze-shipping', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error || `Shipping analysis failed (${response.status}).`);
  }
  if (!data?.insight) {
    throw new Error('AI shipping analysis returned no result.');
  }
  return data;
}
