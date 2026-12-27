export interface ShippingResult {
  status: 'checking' | 'done' | 'nomatch' | 'error';
  charge?: number;
  message?: string;
}

/** Upload pehla 1600px JPEG banavo, jethi 10 MB limit na nade */
async function toJpeg(blob: Blob): Promise<Blob> {
  const bitmap = await createImageBitmap(blob);
  const scale = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Image convert fail'))), 'image/jpeg', 0.92)
  );
}

export interface MeeshoCreds {
  cookie: string;
  supplierId: string;
  identifier: string;
}

/** blocked = cookie expire / Meesho block, aagal na vadhvu */
export async function checkShipping(
  image: Blob,
  sscatId: string,
  creds: MeeshoCreds
): Promise<ShippingResult & { blocked?: boolean }> {
  try {
    const jpeg = await toJpeg(image);
    const imageBase64 = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result).split(',')[1]);
      reader.onerror = () => reject(new Error('Image read fail'));
      reader.readAsDataURL(jpeg);
    });
    let res = await fetch('/api/meesho/shipping', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64, sscatId, ...creds }),
    });
    let data = await res.json().catch(() => ({}));
    const { jobId } = data;
    while (jobId && res.ok && (data.jobId || data.pending)) {
      await new Promise((r) => setTimeout(r, 700));
      res = await fetch(`/api/meesho/shipping/${jobId}`);
      data = await res.json().catch(() => ({}));
    }
    if (!res.ok) {
      return {
        status: 'error',
        message: data.message || `Server error ${res.status}`,
        blocked: [401, 403, 429].includes(res.status),
      };
    }
    return data.shippingCharges === null || data.shippingCharges === undefined
      ? { status: 'nomatch', message: 'Price na mali' }
      : { status: 'done', charge: data.shippingCharges };
  } catch (err) {
    return { status: 'error', message: err instanceof Error ? err.message : 'Request fail' };
  }
}
