import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Info,
  Loader2,
  Scale,
  Trash2,
} from 'lucide-react';
import {
  GeneratedVariation,
  ShippingCostRecord,
  ShippingExperimentRecord,
  UploadedImage,
} from '../types/studio';
import { formatBytes } from '../engine/imageProcessor';
import { analyzeShippingCostWithAI } from '../services/aiClient';

interface ShippingLabProps {
  uploadedImages: UploadedImage[];
  variations: GeneratedVariation[];
  experiments: ShippingExperimentRecord[];
  costHistory: ShippingCostRecord[];
  onAddExperiment: (record: ShippingExperimentRecord) => void;
  onDeleteExperiment: (id: string) => void;
  onClearExperiments: () => void;
  onAddCostRecord: (record: ShippingCostRecord) => void;
  onDeleteCostRecord: (id: string) => void;
  onClearCostHistory: () => void;
}

type ShippingSubTab = 'image-experiment' | 'cost-analyzer';

const ZONES = ['Unspecified', 'Local', 'Zonal', 'National', 'Remote / Special'];

export function ShippingLab({
  uploadedImages,
  variations,
  experiments,
  costHistory,
  onAddExperiment,
  onDeleteExperiment,
  onClearExperiments,
  onAddCostRecord,
  onDeleteCostRecord,
  onClearCostHistory,
}: ShippingLabProps) {
  const [subTab, setSubTab] = useState<ShippingSubTab>('image-experiment');

  // --- Experiment Form State ---
  const validUploads = useMemo(() => uploadedImages.filter((i) => !i.loadError), [uploadedImages]);
  const readyVariations = useMemo(
    () => variations.filter((v) => v.status === 'ready'),
    [variations]
  );

  const [selectedSourceId, setSelectedSourceId] = useState<string>('');
  const [selectedVariationId, setSelectedVariationId] = useState<string>('');
  const [productLabel, setProductLabel] = useState('');
  const [priceBefore, setPriceBefore] = useState('');
  const [priceAfter, setPriceAfter] = useState('');
  const [expNotes, setExpNotes] = useState('');
  const [expError, setExpError] = useState<string | null>(null);

  const activeSource =
    validUploads.find((u) => u.id === selectedSourceId) ?? validUploads[0] ?? null;
  const matchingVariations = useMemo(() => {
    if (!activeSource) return readyVariations;
    const forSource = readyVariations.filter((v) => v.sourceImageId === activeSource.id);
    return forSource.length > 0 ? forSource : readyVariations;
  }, [activeSource, readyVariations]);
  const activeVariation =
    matchingVariations.find((v) => v.id === selectedVariationId) ?? matchingVariations[0] ?? null;

  const handleRecordExperiment = (e: React.FormEvent) => {
    e.preventDefault();
    setExpError(null);
    const beforeNum = Number(priceBefore);
    const afterNum = Number(priceAfter);
    if (!Number.isFinite(beforeNum) || beforeNum <= 0 || !Number.isFinite(afterNum) || afterNum <= 0) {
      setExpError('Enter valid positive Meesho shipping prices (before and after).');
      return;
    }

    const label =
      productLabel.trim() || activeSource?.name || 'Manual listing observation';
    const record: ShippingExperimentRecord = {
      id: `exp_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: Date.now(),
      productLabel: label,
      variationLabel: activeVariation?.filename || 'No variation linked',
      originalWidth: activeSource?.width || 0,
      originalHeight: activeSource?.height || 0,
      originalSizeBytes: activeSource?.size || 0,
      variationWidth: activeVariation?.width || 0,
      variationHeight: activeVariation?.height || 0,
      variationSizeBytes: activeVariation?.fileSizeBytes || 0,
      variationFormat: activeVariation?.format || 'jpg',
      borderSummary: activeVariation
        ? `${activeVariation.border.colorLabel} (${activeVariation.border.weightCategory})`
        : 'Manual test',
      priceBeforeInr: beforeNum,
      priceAfterInr: afterNum,
      priceDeltaInr: Number((afterNum - beforeNum).toFixed(2)),
      notes: expNotes.trim(),
    };

    onAddExperiment(record);
    setPriceBefore('');
    setPriceAfter('');
    setExpNotes('');
  };

  // Experiment aggregate metrics
  const unchangedCount = experiments.filter((e) => Math.abs(e.priceDeltaInr) < 0.01).length;
  const avgDelta =
    experiments.length > 0
      ? experiments.reduce((s, e) => s + e.priceDeltaInr, 0) / experiments.length
      : 0;

  // --- Shipping Cost Analyzer State ---
  const [weightGrams, setWeightGrams] = useState('350');
  const [lengthCm, setLengthCm] = useState('22');
  const [widthCm, setWidthCm] = useState('16');
  const [heightCm, setHeightCm] = useState('6');
  const [category, setCategory] = useState('Apparel / Kurtis');
  const [displayedPrice, setDisplayedPrice] = useState('72');
  const [zone, setZone] = useState('Unspecified');
  const [analyzingShipping, setAnalyzingShipping] = useState(false);
  const [costError, setCostError] = useState<string | null>(null);
  const [latestCostId, setLatestCostId] = useState<string | null>(null);

  const wNum = Number(weightGrams);
  const lNum = Number(lengthCm);
  const wdNum = Number(widthCm);
  const hNum = Number(heightCm);
  const pNum = Number(displayedPrice);

  const liveVolumetric =
    Number.isFinite(lNum) && lNum > 0 && Number.isFinite(wdNum) && wdNum > 0 && Number.isFinite(hNum) && hNum > 0
      ? Math.round(((lNum * wdNum * hNum) / 5000) * 1000)
      : 0;
  const liveActual = Number.isFinite(wNum) && wNum > 0 ? Math.round(wNum) : 0;
  const liveChargeable = Math.max(liveActual, liveVolumetric);

  const handleSaveLocalCostOnly = () => {
    setCostError(null);
    if (liveActual <= 0 || liveVolumetric <= 0 || !Number.isFinite(pNum) || pNum <= 0 || !category.trim()) {
      setCostError('Please enter valid positive weight, package dimensions, shipping price, and category.');
      return;
    }
    const rec: ShippingCostRecord = {
      id: `ship_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: Date.now(),
      category: category.trim(),
      actualWeightGrams: liveActual,
      lengthCm: lNum,
      widthCm: wdNum,
      heightCm: hNum,
      volumetricWeightGrams: liveVolumetric,
      chargeableWeightGrams: liveChargeable,
      displayedShippingInr: pNum,
      zone,
    };
    onAddCostRecord(rec);
    setLatestCostId(rec.id);
  };

  const handleAnalyzeShippingWithAI = async (e: React.FormEvent) => {
    e.preventDefault();
    setCostError(null);
    if (liveActual <= 0 || liveVolumetric <= 0 || !Number.isFinite(pNum) || pNum <= 0 || !category.trim()) {
      setCostError('Please enter valid positive weight, package dimensions, shipping price, and category.');
      return;
    }
    setAnalyzingShipping(true);
    try {
      const response = await analyzeShippingCostWithAI({
        weightGrams: liveActual,
        lengthCm: lNum,
        widthCm: wdNum,
        heightCm: hNum,
        category: category.trim(),
        displayedShippingInr: pNum,
        destinationZone: zone,
        previousOrders: costHistory.slice(0, 10),
      });

      const rec: ShippingCostRecord = {
        id: `ship_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        createdAt: Date.now(),
        category: category.trim(),
        actualWeightGrams: liveActual,
        lengthCm: lNum,
        widthCm: wdNum,
        heightCm: hNum,
        volumetricWeightGrams: response.computed.volumetricWeightGrams,
        chargeableWeightGrams: response.computed.chargeableWeightGrams,
        displayedShippingInr: pNum,
        zone,
        insight: response.insight,
      };
      onAddCostRecord(rec);
      setLatestCostId(rec.id);
    } catch (err) {
      setCostError(
        err instanceof Error ? err.message : 'Unable to complete AI shipping analysis.'
      );
    } finally {
      setAnalyzingShipping(false);
    }
  };

  const selectedInsightRecord =
    costHistory.find((r) => r.id === latestCostId) ?? costHistory.find((r) => r.insight) ?? null;

  return (
    <section aria-labelledby="shipping-heading" className="space-y-8">
      {/* Header + Sub-tabs */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1
            id="shipping-heading"
            className="font-display text-3xl font-semibold tracking-tight text-[#1C1917]"
          >
            Shipping Lab
          </h1>
          <p className="mt-1.5 text-[15px] text-[#57534E]">
            Measure real listing observations objectively and analyze legitimate packaging weight
            and dimension factors.
          </p>
        </div>

        <div className="inline-flex items-center gap-1 p-1 bg-[#EAE6DF] rounded-lg self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setSubTab('image-experiment')}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'image-experiment'
                ? 'bg-white text-[#1C1917] shadow-sm'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            AI Shipping Image Analyzer
          </button>
          <button
            type="button"
            onClick={() => setSubTab('cost-analyzer')}
            className={`px-4 py-2 text-xs sm:text-sm font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              subTab === 'cost-analyzer'
                ? 'bg-white text-[#1C1917] shadow-sm'
                : 'text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            AI Shipping Cost Analyzer
          </button>
        </div>
      </div>

      {/* Clear honest explanation */}
      <div className="flex items-start gap-3 px-4 py-3.5 rounded-xl bg-white border border-[#E5E0D8] text-sm text-[#57534E]">
        <Info className="w-4 h-4 mt-0.5 text-[#1F4E5F] shrink-0" />
        <p className="leading-relaxed">
          <strong className="font-medium text-[#1C1917]">Important:</strong> Marketplace shipping
          prices are determined by actual packed weight, volumetric parcel dimensions, courier rate
          cards, and destination zones—<strong className="font-medium text-[#1C1917]">not</strong> by
          decorative borders, stickers, or image edits. Never enter false weights or dimensions.
        </p>
      </div>

      {subTab === 'image-experiment' ? (
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Experiment Logger Form */}
            <form
              onSubmit={handleRecordExperiment}
              className="lg:col-span-5 bg-white rounded-xl border border-[#E5E0D8] p-6 space-y-4 shadow-[0_1px_2px_rgba(24,22,18,0.03)]"
            >
              <div>
                <h2 className="font-display text-base font-semibold text-[#1C1917]">
                  Log Before &amp; After Observation
                </h2>
                <p className="mt-0.5 text-xs text-[#78716C]">
                  Link a source image and variation to capture exact resolution and file size
                  alongside the shipping price Meesho displays.
                </p>
              </div>

              {validUploads.length > 0 && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#1C1917]">
                    Original Image
                  </label>
                  <select
                    value={activeSource?.id ?? ''}
                    onChange={(e) => {
                      setSelectedSourceId(e.target.value);
                      setSelectedVariationId('');
                    }}
                    className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E5E0D8] rounded-lg text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1F4E5F]"
                  >
                    {validUploads.map((img) => (
                      <option key={img.id} value={img.id}>
                        {img.name} ({img.width}×{img.height} · {formatBytes(img.size)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {matchingVariations.length > 0 && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#1C1917]">
                    Generated Variation
                  </label>
                  <select
                    value={activeVariation?.id ?? ''}
                    onChange={(e) => setSelectedVariationId(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E5E0D8] rounded-lg text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1F4E5F]"
                  >
                    {matchingVariations.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.filename} — {v.border.colorLabel} ({formatBytes(v.fileSizeBytes)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#1C1917]">
                  Product / Listing Label
                </label>
                <input
                  type="text"
                  value={productLabel}
                  onChange={(e) => setProductLabel(e.target.value)}
                  placeholder={activeSource?.name || 'e.g., Cotton Printed Kurti'}
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E5E0D8] rounded-lg text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1F4E5F]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#1C1917]">
                    Shipping Price Before (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={priceBefore}
                    onChange={(e) => setPriceBefore(e.target.value)}
                    placeholder="72"
                    className="w-full px-3 py-2 text-sm font-mono-num bg-[#FAF9F6] border border-[#E5E0D8] rounded-lg text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1F4E5F]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#1C1917]">
                    Shipping Price After (₹)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={priceAfter}
                    onChange={(e) => setPriceAfter(e.target.value)}
                    placeholder="72"
                    className="w-full px-3 py-2 text-sm font-mono-num bg-[#FAF9F6] border border-[#E5E0D8] rounded-lg text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1F4E5F]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#1C1917]">Notes (optional)</label>
                <input
                  type="text"
                  value={expNotes}
                  onChange={(e) => setExpNotes(e.target.value)}
                  placeholder="e.g., Same SKU weight & box size"
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E5E0D8] rounded-lg text-[#1C1917] focus:outline-none focus:ring-2 focus:ring-[#1F4E5F]"
                />
              </div>

              {expError && (
                <p className="text-xs text-[#B91C1C] flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {expError}
                </p>
              )}

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-[#1C1917] text-white hover:bg-[#322E2A] transition-colors cursor-pointer"
              >
                Save Experiment Comparison
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            {/* Results Summary & Table */}
            <div className="lg:col-span-7 space-y-5">
              <div className="grid grid-cols-3 border border-[#E5E0D8] bg-white rounded-xl divide-x divide-[#E5E0D8]">
                <div className="p-4">
                  <p className="text-xs text-[#78716C]">Recorded Tests</p>
                  <p className="mt-1 font-display text-2xl font-semibold text-[#1C1917] tabular-nums">
                    {experiments.length}
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-xs text-[#78716C]">No Price Change</p>
                  <p className="mt-1 font-display text-2xl font-semibold text-[#1C1917] tabular-nums">
                    {unchangedCount} / {experiments.length}
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-xs text-[#78716C]">Average Delta</p>
                  <p className="mt-1 font-display text-2xl font-semibold text-[#1C1917] font-mono-num">
                    {avgDelta >= 0 ? '+' : ''}₹{avgDelta.toFixed(2)}
                  </p>
                </div>
              </div>

              <div className="bg-white rounded-xl border border-[#E5E0D8] overflow-hidden">
                <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E5E0D8]">
                  <h2 className="font-display text-sm font-semibold text-[#1C1917]">
                    Experiment Comparison Log
                  </h2>
                  {experiments.length > 0 && (
                    <button
                      type="button"
                      onClick={onClearExperiments}
                      className="text-xs font-medium text-[#B91C1C] hover:underline cursor-pointer"
                    >
                      Clear Log
                    </button>
                  )}
                </div>

                {experiments.length === 0 ? (
                  <div className="py-12 px-6 text-center text-sm text-[#78716C]">
                    No shipping image observations recorded yet. Save a before-and-after entry to
                    track whether any measurable price difference occurred.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#F0ECE5] bg-[#FAF9F6] text-[#57534E]">
                          <th className="py-2.5 px-4 font-medium">Listing &amp; Specs</th>
                          <th className="py-2.5 px-3 font-medium text-right">Before</th>
                          <th className="py-2.5 px-3 font-medium text-right">After</th>
                          <th className="py-2.5 px-3 font-medium text-right">Difference</th>
                          <th className="py-2.5 px-3 w-10"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0ECE5]">
                        {experiments.map((exp) => (
                          <tr key={exp.id} className="hover:bg-[#FAF9F6]">
                            <td className="py-3 px-4">
                              <p className="font-medium text-[#1C1917]">{exp.productLabel}</p>
                              <p className="text-[11px] font-mono-num text-[#78716C] mt-0.5">
                                {exp.originalWidth > 0
                                  ? `${exp.originalWidth}×${exp.originalHeight} (${formatBytes(exp.originalSizeBytes)}) → ${exp.variationWidth}×${exp.variationHeight} (${formatBytes(exp.variationSizeBytes)})`
                                  : exp.borderSummary}
                              </p>
                              {exp.notes && (
                                <p className="text-[11px] text-[#78716C] mt-0.5">{exp.notes}</p>
                              )}
                            </td>
                            <td className="py-3 px-3 text-right font-mono-num text-[#57534E] whitespace-nowrap">
                              ₹{exp.priceBeforeInr.toFixed(2)}
                            </td>
                            <td className="py-3 px-3 text-right font-mono-num text-[#1C1917] whitespace-nowrap">
                              ₹{exp.priceAfterInr.toFixed(2)}
                            </td>
                            <td className="py-3 px-3 text-right font-mono-num font-medium whitespace-nowrap text-[#1C1917]">
                              {Math.abs(exp.priceDeltaInr) < 0.01
                                ? '₹0.00 (no change)'
                                : `${exp.priceDeltaInr > 0 ? '+' : ''}₹${exp.priceDeltaInr.toFixed(2)}`}
                            </td>
                            <td className="py-3 px-3 text-right">
                              <button
                                type="button"
                                onClick={() => onDeleteExperiment(exp.id)}
                                aria-label="Delete experiment record"
                                className="p-1 text-[#78716C] hover:text-[#B91C1C] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Shipping Cost Analyzer */
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <form
              onSubmit={handleAnalyzeShippingWithAI}
              className="lg:col-span-5 bg-white rounded-xl border border-[#E5E0D8] p-6 space-y-4 shadow-[0_1px_2px_rgba(24,22,18,0.03)]"
            >
              <div>
                <h2 className="font-display text-base font-semibold text-[#1C1917]">
                  Package &amp; Shipping Details
                </h2>
                <p className="mt-0.5 text-xs text-[#78716C]">
                  Enter accurate packed measurements to evaluate volumetric weight, packaging
                  efficiency, and potential courier discrepancies.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#1C1917]">
                    Actual Packed Weight (g)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={weightGrams}
                    onChange={(e) => setWeightGrams(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num bg-[#FAF9F6] border border-[#E5E0D8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1F4E5F]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#1C1917]">
                    Displayed Shipping (₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    value={displayedPrice}
                    onChange={(e) => setDisplayedPrice(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num bg-[#FAF9F6] border border-[#E5E0D8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1F4E5F]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#1C1917]">Length (cm)</label>
                  <input
                    type="number"
                    min="1"
                    step="0.1"
                    value={lengthCm}
                    onChange={(e) => setLengthCm(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num bg-[#FAF9F6] border border-[#E5E0D8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1F4E5F]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#1C1917]">Width (cm)</label>
                  <input
                    type="number"
                    min="1"
                    step="0.1"
                    value={widthCm}
                    onChange={(e) => setWidthCm(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num bg-[#FAF9F6] border border-[#E5E0D8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1F4E5F]"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#1C1917]">Height (cm)</label>
                  <input
                    type="number"
                    min="1"
                    step="0.1"
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono-num bg-[#FAF9F6] border border-[#E5E0D8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1F4E5F]"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#1C1917]">Product Category</label>
                <input
                  type="text"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="e.g., Home Decor, Apparel, Accessories"
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E5E0D8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1F4E5F]"
                />
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#1C1917]">
                  Destination Zone (optional)
                </label>
                <select
                  value={zone}
                  onChange={(e) => setZone(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#FAF9F6] border border-[#E5E0D8] rounded-lg focus:outline-none focus:ring-2 focus:ring-[#1F4E5F]"
                >
                  {ZONES.map((z) => (
                    <option key={z} value={z}>
                      {z}
                    </option>
                  ))}
                </select>
              </div>

              {/* Live deterministic volumetric readout */}
              <div className="rounded-lg bg-[#FAF9F6] border border-[#E5E0D8] p-3.5 text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-[#57534E]">Volumetric weight (L×W×H ÷ 5000)</span>
                  <span className="font-mono-num font-medium text-[#1C1917]">
                    {liveVolumetric} g
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#57534E]">Estimated chargeable weight</span>
                  <span className="font-mono-num font-semibold text-[#1F4E5F]">
                    {liveChargeable} g
                  </span>
                </div>
                <p className="text-[11px] text-[#78716C] pt-1">
                  {liveVolumetric > liveActual && liveActual > 0
                    ? `Volumetric weight exceeds actual weight by ${liveVolumetric - liveActual} g. Tighter packaging may legitimately lower dimensional slab.`
                    : 'Chargeable weight is governed by actual packed weight.'}
                </p>
              </div>

              {costError && (
                <p className="text-xs text-[#B91C1C] flex items-start gap-1.5 leading-snug">
                  <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                  <span>{costError}</span>
                </p>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                <button
                  type="submit"
                  disabled={analyzingShipping}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg bg-[#1F4E5F] text-white hover:bg-[#173D4A] disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {analyzingShipping ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Scale className="w-4 h-4" />
                  )}
                  {analyzingShipping ? 'Analyzing…' : 'AI Analyze Factors'}
                </button>
                <button
                  type="button"
                  onClick={handleSaveLocalCostOnly}
                  className="px-4 py-2.5 text-sm font-medium rounded-lg bg-white border border-[#E5E0D8] text-[#1C1917] hover:bg-[#FAF9F6] transition-colors cursor-pointer whitespace-nowrap"
                >
                  Save Entry
                </button>
              </div>
              <p className="text-[11px] text-[#78716C]">
                Privacy note: Package inputs are only sent to AI when you click AI Analyze Factors.
              </p>
            </form>

            {/* Right: AI Report + History */}
            <div className="lg:col-span-7 space-y-6">
              {selectedInsightRecord && selectedInsightRecord.insight && (
                <div className="bg-white rounded-xl border border-[#E5E0D8] p-6 space-y-5 shadow-[0_1px_2px_rgba(24,22,18,0.03)]">
                  <div className="flex items-start justify-between gap-4 border-b border-[#F0ECE5] pb-3.5">
                    <div>
                      <h2 className="font-display text-base font-semibold text-[#1C1917]">
                        AI Shipping Assessment — {selectedInsightRecord.category}
                      </h2>
                      <p className="text-xs font-mono-num text-[#78716C] mt-0.5">
                        Actual {selectedInsightRecord.actualWeightGrams}g · Volumetric{' '}
                        {selectedInsightRecord.volumetricWeightGrams}g · Displayed ₹
                        {selectedInsightRecord.displayedShippingInr}
                      </p>
                    </div>
                    <span className="text-xs font-medium text-[#1F4E5F] shrink-0 capitalize">
                      {selectedInsightRecord.insight.chargeableFactor.replace('-', ' ')}
                    </span>
                  </div>

                  <p className="text-sm leading-relaxed text-[#57534E]">
                    {selectedInsightRecord.insight.summary}
                  </p>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 text-xs">
                    {selectedInsightRecord.insight.applicableFactors.length > 0 && (
                      <div>
                        <h3 className="font-semibold text-[#1C1917] mb-1.5">Applicable Factors</h3>
                        <ul className="space-y-1 text-[#57534E] list-disc pl-4">
                          {selectedInsightRecord.insight.applicableFactors.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {selectedInsightRecord.insight.packagingInefficiencies.length > 0 && (
                      <div>
                        <h3 className="font-semibold text-[#1C1917] mb-1.5">
                          Packaging Inefficiencies
                        </h3>
                        <ul className="space-y-1 text-[#57534E] list-disc pl-4">
                          {selectedInsightRecord.insight.packagingInefficiencies.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {selectedInsightRecord.insight.legitimateSuggestions.length > 0 && (
                      <div>
                        <h3 className="font-semibold text-[#1C1917] mb-1.5">
                          Legitimate Packaging Improvements
                        </h3>
                        <ul className="space-y-1 text-[#57534E] list-disc pl-4">
                          {selectedInsightRecord.insight.legitimateSuggestions.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    )}

                    {selectedInsightRecord.insight.anomaliesToVerify.length > 0 && (
                      <div>
                        <h3 className="font-semibold text-[#1C1917] mb-1.5">Items to Verify</h3>
                        <ul className="space-y-1 text-[#57534E] list-disc pl-4">
                          {selectedInsightRecord.insight.anomaliesToVerify.map((item, i) => (
                            <li key={i}>{item}</li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  <p className="text-[11px] text-[#78716C] border-t border-[#F0ECE5] pt-3">
                    {selectedInsightRecord.insight.disclaimer}
                  </p>
                </div>
              )}

              {/* History Table */}
              <div className="bg-white rounded-xl border border-[#E5E0D8] overflow-hidden">
                <div className="flex items-center justify-between px-5 py-3.5 border-b border-[#E5E0D8]">
                  <h2 className="font-display text-sm font-semibold text-[#1C1917]">
                    Recorded Orders &amp; Analyses ({costHistory.length})
                  </h2>
                  {costHistory.length > 0 && (
                    <button
                      type="button"
                      onClick={onClearCostHistory}
                      className="text-xs font-medium text-[#B91C1C] hover:underline cursor-pointer"
                    >
                      Clear History
                    </button>
                  )}
                </div>

                {costHistory.length === 0 ? (
                  <div className="py-12 px-6 text-center text-sm text-[#78716C]">
                    No parcel entries recorded yet. Save an entry or run AI Analyze Factors to build
                    a comparison baseline across your products.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-[#F0ECE5] bg-[#FAF9F6] text-[#57534E]">
                          <th className="py-2.5 px-4 font-medium">Category &amp; Zone</th>
                          <th className="py-2.5 px-3 font-medium text-right">Actual / Vol.</th>
                          <th className="py-2.5 px-3 font-medium text-right">Dimensions</th>
                          <th className="py-2.5 px-3 font-medium text-right">Shipping</th>
                          <th className="py-2.5 px-3 text-right">Report</th>
                          <th className="py-2.5 px-2 w-9"></th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F0ECE5]">
                        {costHistory.map((rec) => (
                          <tr key={rec.id} className="hover:bg-[#FAF9F6]">
                            <td className="py-3 px-4">
                              <p className="font-medium text-[#1C1917]">{rec.category}</p>
                              <p className="text-[11px] text-[#78716C]">{rec.zone}</p>
                            </td>
                            <td className="py-3 px-3 text-right font-mono-num text-[#57534E] whitespace-nowrap">
                              {rec.actualWeightGrams}g / {rec.volumetricWeightGrams}g
                            </td>
                            <td className="py-3 px-3 text-right font-mono-num text-[#78716C] whitespace-nowrap">
                              {rec.lengthCm}×{rec.widthCm}×{rec.heightCm} cm
                            </td>
                            <td className="py-3 px-3 text-right font-mono-num font-medium text-[#1C1917] whitespace-nowrap">
                              ₹{rec.displayedShippingInr.toFixed(2)}
                            </td>
                            <td className="py-3 px-3 text-right whitespace-nowrap">
                              {rec.insight ? (
                                <button
                                  type="button"
                                  onClick={() => setLatestCostId(rec.id)}
                                  className="font-medium text-[#1F4E5F] hover:underline cursor-pointer"
                                >
                                  View AI
                                </button>
                              ) : (
                                <span className="text-[#78716C]">Local only</span>
                              )}
                            </td>
                            <td className="py-3 px-2 text-right">
                              <button
                                type="button"
                                onClick={() => onDeleteCostRecord(rec.id)}
                                aria-label="Delete shipping entry"
                                className="p-1 text-[#78716C] hover:text-[#B91C1C] cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
