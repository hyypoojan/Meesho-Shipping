import { CategorySelect } from './CategorySelect';
import { MeeshoCreds } from '../engine/shipping';

interface Props {
  creds: MeeshoCreds;
  onCredsChange: (v: MeeshoCreds) => void;
  sscatId: string;
  parallel: number;
  onParallelChange: (v: number) => void;
  onSscatChange: (v: string) => void;
  target: string;
  onTargetChange: (v: string) => void;
  running: boolean;
  status: string;
  pendingCount: number;
  pricedCount: number;
  onCheck: () => void;
  onStop: () => void;
  onDownloadBest: () => void;
}

export function ShippingBar(p: Props) {
  const input = 'w-24 px-2 py-2 bg-white border border-[#E5E0D8] rounded-lg text-sm';
  const button = 'px-4 py-2 text-sm font-medium rounded-lg cursor-pointer disabled:opacity-50';
  return (
    <div className="mb-6 p-4 bg-white border border-[#E5E0D8] rounded-xl flex flex-wrap items-center gap-3 text-sm">
      <strong>Meesho Shipping</strong>
      <div className="w-full grid gap-3 sm:grid-cols-3">
        {(
          [
            { key: 'cookie', label: 'MEESHO_COOKIE', type: 'password' },
            { key: 'supplierId', label: 'MEESHO_SUPPLIER_ID', type: 'text' },
            { key: 'identifier', label: 'MEESHO_IDENTIFIER', type: 'text' },
          ] as const
        ).map((f) => (
          <label key={f.key} className="flex flex-col gap-1">
            <span className="text-xs text-[#57534E]">{f.label}</span>
            <input
              type={f.type}
              autoComplete="off"
              spellCheck={false}
              className="w-full px-2 py-2 bg-white border border-[#E5E0D8] rounded-lg text-sm"
              value={p.creds[f.key]}
              disabled={p.running}
              onChange={(e) => p.onCredsChange({ ...p.creds, [f.key]: e.target.value })}
            />
          </label>
        ))}
      </div>
      <CategorySelect value={p.sscatId} onChange={p.onSscatChange} disabled={p.running} />
      <label>
        Target ₹ <input className={input} value={p.target} onChange={(e) => p.onTargetChange(e.target.value)} />
      </label>
      <label>
        Ek sathe{' '}
        <select
          className={input}
          value={p.parallel}
          disabled={p.running}
          onChange={(e) => p.onParallelChange(Number(e.target.value))}
        >
          {[1, 3, 5, 10].map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
          <option value={1000}>Badhi</option>
        </select>
      </label>
      {p.running ? (
        <button type="button" className={`${button} bg-[#B91C1C] text-white`} onClick={p.onStop}>
          Stop
        </button>
      ) : (
        <button
          type="button"
          className={`${button} bg-[#1F4E5F] text-white`}
          disabled={p.pendingCount === 0 || Object.values(p.creds).some((v) => !v.trim())}
          onClick={p.onCheck}
        >
          Check Shipping ({p.pendingCount})
        </button>
      )}
      <button
        type="button"
        className={`${button} bg-white border border-[#1C1917]`}
        disabled={p.pricedCount === 0}
        onClick={p.onDownloadBest}
      >
        Download Best {Math.min(10, p.pricedCount)} ZIP
      </button>
      <span className="text-[#57534E]">{p.status}</span>
    </div>
  );
}
