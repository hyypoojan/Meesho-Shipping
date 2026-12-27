// Meesho ni 3 API: upload -> fetchDuplicatePid -> getTransferPrice
import express from 'express';
import { randomUUID } from 'crypto';

const BASE = () => process.env.MEESHO_BASE_URL || 'https://supplier.meesho.com';
// Cookie, supplier id, identifier user app ma nakhe che; baki na .env mathi
type Creds = { cookie: string; supplierId: string; identifier: string };

function readCreds(input: any): Creds {
  const clean = (v: unknown) => (typeof v === 'string' ? v.replace(/[\r\n]+/g, '').trim() : '');
  const cookie = clean(input?.cookie);
  const supplierId = clean(input?.supplierId);
  const identifier = clean(input?.identifier);
  if (!cookie || !supplierId || !identifier) throw new MeeshoError('Cookie, Supplier ID ane Identifier nakho', 400);
  if (!/^\d+$/.test(supplierId)) throw new MeeshoError('Supplier ID ma only number hoy', 400);
  if (!/^[\w-]+$/.test(identifier)) throw new MeeshoError('Identifier khoto che', 400);
  return { cookie, supplierId, identifier };
}

const REQUIRED = [
  'MEESHO_BROWSER_ID',
  'MEESHO_CLIENT_VERSION',
];

class MeeshoError extends Error {
  constructor(message: string, public status = 502) {
    super(message);
  }
}

async function call(creds: Creds, step: string, path: string, body: FormData | object) {
  const env = process.env;
  const isForm = body instanceof FormData;
  const res = await fetch(BASE() + path, {
    method: 'POST',
    signal: AbortSignal.timeout(30000),
    headers: {
      Accept: 'application/json, text/plain, */*',
      'Accept-Language': 'en-US,en;q=0.9',
      'browser-id': env.MEESHO_BROWSER_ID!,
      'client-package-version': env.MEESHO_CLIENT_VERSION!,
      'client-type': 'd-web',
      identifier: creds.identifier,
      'supplier-id': creds.supplierId,
      Origin: 'https://supplier.meesho.com',
      Referer: `https://supplier.meesho.com/panel/v3/new/cataloging/${creds.identifier}/catalogs/single/add`,
      'User-Agent':
        env.MEESHO_USER_AGENT ||
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/149.0.0.0 Safari/537.36',
      Cookie: creds.cookie,
      ...(isForm ? {} : { 'Content-Type': 'application/json' }),
    },
    body: isForm ? body : JSON.stringify(body),
  });

  const text = await res.text();
  console.log(`[${step}]`, res.status, text.slice(0, 500));
  if (!res.ok) {
    throw new MeeshoError(`${step} fail: ${res.status}`, [401, 403, 429].includes(res.status) ? res.status : 502);
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new MeeshoError(`${step} fail: JSON response na aavyo`);
  }
}

const wait = () => new Promise((r) => setTimeout(r, Number(process.env.MEESHO_DELAY_MS ?? 300)));

export const meeshoRouter = express.Router();

// Browser ek server ne 6 j request ek sathe mokle che, etle POST turant jobId aape
// ane Meesho nu kaam background ma thay; result GET thi male
type Reply = { status: number; body: object };
const jobs = new Map<string, Reply | null>();

meeshoRouter.post('/shipping', (req, res) => {
  const jobId = randomUUID();
  jobs.set(jobId, null);
  void run(req.body).then((reply) => {
    jobs.set(jobId, reply);
    setTimeout(() => jobs.delete(jobId), 10 * 60 * 1000).unref();
  });
  res.status(202).json({ jobId });
});

meeshoRouter.get('/shipping/:jobId', (req, res) => {
  const reply = jobs.get(req.params.jobId);
  if (reply === undefined) res.status(404).json({ message: 'Job na malyo (server restart thayu?)' });
  else if (reply === null) res.json({ pending: true });
  else res.status(reply.status).json(reply.body);
});

async function run(input: any): Promise<Reply> {
  try {
    const missing = REQUIRED.filter((k) => !process.env[k]);
    if (missing.length) throw new MeeshoError(`.env ma aa values nathi: ${missing.join(', ')}`, 503);

    const { imageBase64, sscatId } = input ?? {};
    if (typeof imageBase64 !== 'string' || !imageBase64) throw new MeeshoError('Image nathi', 400);
    const sscat = Number(sscatId) || 13547;
    const creds = readCreds(input);

    // API 1
    const form = new FormData();
    form.append('file', new Blob([Buffer.from(imageBase64, 'base64')], { type: 'image/jpeg' }), 'variation.jpg');
    form.append('data', 'undefined');
    const upload = await call(creds, 'API 1', '/api/cataloging/singleCatalogUpload/uploadSingleCatalogImages', form);
    if (upload?.upload_status !== 'SUCCESS') throw new MeeshoError(upload?.message || 'Upload fail');

    // API 2
    await wait();
    const dup = await call(creds, 'API 2', '/api/cataloging/priceRecommendation/fetchDuplicatePid', {
      image_url: upload.image,
      is_old_image_match_enabled: true,
      sscat_id: sscat,
    });
    const pid = dup?.data?.duplicate_pid;
    if (!pid) {
      return { status: 200, body: { imageUrl: upload.image, shippingCharges: null } };
    }

    // API 3
    await wait();
    const price = await call(creds, 'API 3', '/api/cataloging/singleCatalogUpload/getTransferPrice', {
      sscat_id: sscat,
      gst_percentage: Number(process.env.MEESHO_GST_PERCENTAGE || 5),
      price: Number(process.env.MEESHO_PRICE || 100),
      supplier_id: Number(process.env.MEESHO_PRICE_SUPPLIER_ID || creds.supplierId),
      duplicate_pid: Number(pid),
      gst_type: process.env.MEESHO_GST_TYPE || 'GSTIN',
    });
    return {
      status: 200,
      body: { imageUrl: upload.image, duplicatePid: pid, shippingCharges: price?.shipping_charges ?? null },
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Meesho request fail';
    console.error('[Meesho]', message);
    return { status: err instanceof MeeshoError ? err.status : 502, body: { message } };
  }
}
