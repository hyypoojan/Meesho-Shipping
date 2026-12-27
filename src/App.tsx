/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DEFAULT_SETTINGS,
  GalleryFilter,
  GeneratedVariation,
  GenerationProgress,
  GenerationSettings,
  NavTab,
  ShippingCostRecord,
  ShippingExperimentRecord,
  StudioHistoryStats,
  UploadedImage,
} from './types/studio';
import {
  downloadVariationsAsZip,
  inspectUploadedFile,
  isSupportedImageFile,
  loadImageElement,
  renderSingleVariation,
  revokeVariationUrls,
  triggerBlobDownload,
} from './engine/imageProcessor';
import { analyzeProductImageWithAI } from './services/aiClient';
import { checkShipping, MeeshoCreds } from './engine/shipping';
import { ShippingBar } from './components/ShippingBar';
import { TopBar } from './components/TopBar';
import { DashboardSection } from './components/DashboardSection';
import { UploadSection } from './components/UploadSection';
import { SettingsPanel } from './components/SettingsPanel';
import { GallerySection, matchesGalleryFilter } from './components/GallerySection';
import { DownloadCenter } from './components/DownloadCenter';
import { ShippingLab } from './components/ShippingLab';
import { PreviewModal } from './components/PreviewModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { ProgressBanner } from './components/ProgressBanner';

const INITIAL_PROGRESS: GenerationProgress = {
  active: false,
  completed: 0,
  total: 0,
  failed: 0,
  currentLabel: '',
  cancelled: false,
};

const STORAGE_KEYS = {
  stats: 'ibs_stats_v1',
  experiments: 'ibs_shipping_experiments_v1',
  costHistory: 'ibs_shipping_costs_v1',
};

const DEFAULT_STATS: StudioHistoryStats = {
  totalUploadedLifetime: 0,
  totalGeneratedLifetime: 0,
  totalDownloadedLifetime: 0,
  styleUsageCounts: {},
};

function readStorageJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('upload');
  const [galleryView, setGalleryView] = useState<'grid' | 'download'>('grid');
  const [settings, setSettings] = useState<GenerationSettings>(DEFAULT_SETTINGS);
  const [uploadedImages, setUploadedImages] = useState<UploadedImage[]>([]);
  const [variations, setVariations] = useState<GeneratedVariation[]>([]);
  const [galleryFilter, setGalleryFilter] = useState<GalleryFilter>('all');
  const [sourceFilter, setSourceFilter] = useState<string>('all');
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [progress, setProgress] = useState<GenerationProgress>(INITIAL_PROGRESS);
  const [regeneratingId, setRegeneratingId] = useState<string | null>(null);
  const [analyzingBatch, setAnalyzingBatch] = useState(false);
  const [zipBusy, setZipBusy] = useState(false);
  const [zipPercent, setZipPercent] = useState(0);
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const [clearTarget, setClearTarget] = useState<'uploads' | 'outputs' | null>(null);
  const [notice, setNotice] = useState<{ text: string; tone: 'info' | 'error' } | null>(null);

  const [stats, setStats] = useState<StudioHistoryStats>(() =>
    readStorageJson<StudioHistoryStats>(STORAGE_KEYS.stats, DEFAULT_STATS)
  );
  const [experiments, setExperiments] = useState<ShippingExperimentRecord[]>(() =>
    readStorageJson<ShippingExperimentRecord[]>(STORAGE_KEYS.experiments, [])
  );
  const [costHistory, setCostHistory] = useState<ShippingCostRecord[]>(() =>
    readStorageJson<ShippingCostRecord[]>(STORAGE_KEYS.costHistory, [])
  );

  const [sscatId, setSscatId] = useState('13547');
  const [parallel, setParallel] = useState(3);
  // sessionStorage: tab bandh karo etle cookie bhusai jay
  const [creds, setCreds] = useState<MeeshoCreds>(() => {
    const empty = { cookie: '', supplierId: '', identifier: '' };
    try {
      return { ...empty, ...JSON.parse(sessionStorage.getItem('meeshoCreds') || '{}') };
    } catch {
      return empty;
    }
  });
  const updateCreds = (next: MeeshoCreds) => {
    setCreds(next);
    try {
      sessionStorage.setItem('meeshoCreds', JSON.stringify(next));
    } catch {
      // storage band hoy to pn app chale
    }
  };
  const credsReady = Boolean(creds.cookie.trim() && creds.supplierId.trim() && creds.identifier.trim());
  const [target, setTarget] = useState('');
  const [checking, setChecking] = useState(false);
  const [checkStatus, setCheckStatus] = useState('');
  const stopCheckRef = useRef(false);
  const nextImageIndexRef = useRef(1);
  const isGeneratingRef = useRef(false);
  const cancelRequestedRef = useRef(false);
  const uploadedRef = useRef<UploadedImage[]>([]);
  const variationsRef = useRef<GeneratedVariation[]>([]);
  const noticeTimerRef = useRef<number | null>(null);

  uploadedRef.current = uploadedImages;
  variationsRef.current = variations;

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.stats, JSON.stringify(stats));
    } catch {
      // Ignore storage quota errors
    }
  }, [stats]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.experiments, JSON.stringify(experiments));
    } catch {
      // Ignore storage quota errors
    }
  }, [experiments]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.costHistory, JSON.stringify(costHistory));
    } catch {
      // Ignore storage quota errors
    }
  }, [costHistory]);

  const showNotice = useCallback((text: string, tone: 'info' | 'error' = 'info') => {
    setNotice({ text, tone });
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => {
      setNotice(null);
      noticeTimerRef.current = null;
    }, 3800);
  }, []);

  // Revoke object URLs on unmount only
  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
      uploadedRef.current.forEach((img) => URL.revokeObjectURL(img.previewUrl));
      variationsRef.current.forEach((v) => revokeVariationUrls(v));
    };
  }, []);

  const handleFilesSelected = useCallback(async (fileList: FileList | File[]) => {
    const incoming = Array.from(fileList);
    if (incoming.length === 0) return;

    const validFiles: File[] = [];
    const rejectedNames: string[] = [];

    for (const file of incoming) {
      if (isSupportedImageFile(file)) {
        validFiles.push(file);
      } else {
        rejectedNames.push(file.name);
      }
    }

    if (rejectedNames.length > 0) {
      setUploadNotice(
        `Skipped ${rejectedNames.length} unsupported ${
          rejectedNames.length === 1 ? 'file' : 'files'
        } (${rejectedNames.slice(0, 3).join(', ')}${
          rejectedNames.length > 3 ? '…' : ''
        }). Please upload JPG, JPEG, PNG, or WEBP images.`
      );
    } else {
      setUploadNotice(null);
    }

    if (validFiles.length === 0) return;

    const startIdx = nextImageIndexRef.current;
    nextImageIndexRef.current += validFiles.length;

    const inspected = await Promise.all(
      validFiles.map((file, i) => inspectUploadedFile(file, startIdx + i))
    );

    setUploadedImages((prev) => [...prev, ...inspected]);
    const validAdded = inspected.filter((i) => !i.loadError).length;
    if (validAdded > 0) {
      setStats((prev) => ({
        ...prev,
        totalUploadedLifetime: prev.totalUploadedLifetime + validAdded,
      }));
    }
  }, []);

  const handleRemoveImage = useCallback((id: string) => {
    setUploadedImages((prev) => {
      const target = prev.find((img) => img.id === id);
      const stillReferenced = variationsRef.current.some((v) => v.sourceImageId === id);
      if (target && !stillReferenced) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((img) => img.id !== id);
    });
    setSourceFilter((curr) => (curr === id ? 'all' : curr));
  }, []);

  const handleConfirmClear = useCallback(() => {
    if (clearTarget === 'uploads') {
      const activeSourceIds = new Set(variationsRef.current.map((v) => v.sourceImageId));
      uploadedRef.current.forEach((img) => {
        if (!activeSourceIds.has(img.id)) {
          URL.revokeObjectURL(img.previewUrl);
        }
      });
      setUploadedImages([]);
      nextImageIndexRef.current = 1;
      setUploadNotice(null);
      setSourceFilter('all');
      showNotice('Cleared all uploaded images.');
    } else if (clearTarget === 'outputs') {
      const keptUploadUrls = new Set(uploadedRef.current.map((img) => img.previewUrl));
      const revokedSourceUrls = new Set<string>();
      variationsRef.current.forEach((v) => {
        revokeVariationUrls(v);
        if (!keptUploadUrls.has(v.sourcePreviewUrl) && !revokedSourceUrls.has(v.sourcePreviewUrl)) {
          URL.revokeObjectURL(v.sourcePreviewUrl);
          revokedSourceUrls.add(v.sourcePreviewUrl);
        }
      });
      setVariations([]);
      setPreviewId(null);
      setGalleryFilter('all');
      setSourceFilter('all');
      showNotice('Cleared all generated variations.');
    }
    setClearTarget(null);
  }, [clearTarget, showNotice]);

  // --- AI Image Analysis Handlers ---
  const handleAnalyzeImage = useCallback(
    async (id: string) => {
      const target = uploadedRef.current.find((img) => img.id === id);
      if (!target || target.loadError || target.aiAnalyzing) return;

      setUploadedImages((prev) =>
        prev.map((img) =>
          img.id === id ? { ...img, aiAnalyzing: true, aiError: undefined } : img
        )
      );

      try {
        const analysis = await analyzeProductImageWithAI(target);
        setUploadedImages((prev) =>
          prev.map((img) =>
            img.id === id
              ? { ...img, aiAnalyzing: false, aiAnalysis: analysis, aiError: undefined }
              : img
          )
        );
        // Auto-switch into Meesho Smart mode smoothly after analysis? Leave user in control, just notify clearly
        showNotice(`AI analysis ready for ${target.name}.`);
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'AI analysis failed.';
        setUploadedImages((prev) =>
          prev.map((img) =>
            img.id === id ? { ...img, aiAnalyzing: false, aiError: msg } : img
          )
        );
        showNotice(msg, 'error');
      }
    },
    [showNotice]
  );

  const handleAnalyzeAll = useCallback(async () => {
    if (analyzingBatch) return;
    const valid = uploadedRef.current.filter((img) => !img.loadError);
    if (valid.length === 0) return;

    setAnalyzingBatch(true);
    let succeeded = 0;
    let failed = 0;
    try {
      for (const img of valid) {
        setUploadedImages((prev) =>
          prev.map((item) =>
            item.id === img.id ? { ...item, aiAnalyzing: true, aiError: undefined } : item
          )
        );
        try {
          const analysis = await analyzeProductImageWithAI(img);
          succeeded += 1;
          setUploadedImages((prev) =>
            prev.map((item) =>
              item.id === img.id
                ? { ...item, aiAnalyzing: false, aiAnalysis: analysis, aiError: undefined }
                : item
            )
          );
        } catch (err) {
          failed += 1;
          const msg = err instanceof Error ? err.message : 'AI analysis failed.';
          setUploadedImages((prev) =>
            prev.map((item) =>
              item.id === img.id ? { ...item, aiAnalyzing: false, aiError: msg } : item
            )
          );
          // Stop batch immediately on missing key or auth errors to avoid repeated failures
          if (msg.includes('GEMINI_API_KEY') || msg.includes('rejected')) {
            showNotice(msg, 'error');
            return;
          }
        }
      }

      if (failed > 0) {
        showNotice(
          `Analyzed ${succeeded} ${succeeded === 1 ? 'image' : 'images'} (${failed} failed).`,
          'error'
        );
      } else {
        showNotice(`AI analysis completed for ${succeeded} ${succeeded === 1 ? 'image' : 'images'}.`);
      }
    } finally {
      setAnalyzingBatch(false);
    }
  }, [analyzingBatch, showNotice]);

  // --- Batch Variation Generator ---
  const runGeneration = useCallback(
    async (effectiveSettings: GenerationSettings) => {
      if (isGeneratingRef.current) return;

      const validSources = uploadedRef.current.filter((img) => !img.loadError);
      if (validSources.length === 0) {
        showNotice('Upload at least one valid image before generating.', 'error');
        return;
      }

      isGeneratingRef.current = true;
      cancelRequestedRef.current = false;

      const variationsPerImage = Math.max(1, Math.min(50, effectiveSettings.variationsPerImage));
      const total = validSources.length * variationsPerImage;

      const previousUrls = [...variationsRef.current];
      const keptUploadUrls = new Set(uploadedRef.current.map((img) => img.previewUrl));
      const revokedSourceUrls = new Set<string>();
      setVariations([]);
      setPreviewId(null);
      setGalleryFilter('all');
      setSourceFilter('all');
      setGalleryView('grid');
      previousUrls.forEach((v) => {
        revokeVariationUrls(v);
        if (!keptUploadUrls.has(v.sourcePreviewUrl) && !revokedSourceUrls.has(v.sourcePreviewUrl)) {
          URL.revokeObjectURL(v.sourcePreviewUrl);
          revokedSourceUrls.add(v.sourcePreviewUrl);
        }
      });

      setActiveTab('gallery');
      setProgress({
        active: true,
        completed: 0,
        total,
        failed: 0,
        currentLabel: 'Preparing images…',
        cancelled: false,
      });

      const created: GeneratedVariation[] = [];
      let completed = 0;
      let failed = 0;
      const styleDelta: Record<string, number> = {};

      try {
        for (const source of validSources) {
          if (cancelRequestedRef.current) break;

          let loadedImg: HTMLImageElement | undefined;
          try {
            loadedImg = await loadImageElement(source.previewUrl);
          } catch {
            loadedImg = undefined;
          }

          const usedSignatures = new Set<string>();

          for (let varNum = 1; varNum <= variationsPerImage; varNum++) {
            if (cancelRequestedRef.current) break;

            setProgress({
              active: true,
              completed,
              total,
              failed,
              currentLabel: `${source.name} — variation ${varNum} of ${variationsPerImage}`,
              cancelled: false,
            });

            const result = await renderSingleVariation(
              source,
              varNum,
              validSources.length,
              variationsPerImage,
              effectiveSettings,
              usedSignatures,
              loadedImg
            );

            created.push(result);
            completed += 1;
            if (result.status === 'error') {
              failed += 1;
            } else {
              const key = result.recipeGroup
                ? `${result.recipeGroup} (${result.border.fillMode})`
                : `${result.border.weightCategory} ${result.border.fillMode}`;
              styleDelta[key] = (styleDelta[key] ?? 0) + 1;
            }

            if (completed % 2 === 0 || completed === total) {
              setVariations([...created]);
            }

            await new Promise((resolve) => setTimeout(resolve, 0));
          }
        }

        setVariations([...created]);

        const successCount = completed - failed;
        if (successCount > 0) {
          setStats((prev) => {
            const nextCounts = { ...prev.styleUsageCounts };
            for (const [k, v] of Object.entries(styleDelta)) {
              nextCounts[k] = (nextCounts[k] ?? 0) + v;
            }
            return {
              ...prev,
              totalGeneratedLifetime: prev.totalGeneratedLifetime + successCount,
              styleUsageCounts: nextCounts,
            };
          });
        }

        if (cancelRequestedRef.current) {
          showNotice(`Stopped generation after ${completed} of ${total} variations.`);
        } else if (failed > 0) {
          showNotice(
            `Generated ${successCount} variations (${failed} failed). You can retry failed cards.`,
            'error'
          );
        } else {
          showNotice(
            effectiveSettings.optimizationMode === 'meesho-smart'
              ? `Generated ${completed} Meesho Smart variations.`
              : `Generated ${completed} unique variations.`
          );
        }
      } finally {
        isGeneratingRef.current = false;
        cancelRequestedRef.current = false;
        setProgress(INITIAL_PROGRESS);
      }
    },
    [showNotice]
  );

  const handleGenerateAll = useCallback(() => {
    runGeneration(settings);
  }, [runGeneration, settings]);

  const handleGenerate25Meesho = useCallback(() => {
    const nextSettings: GenerationSettings = {
      ...settings,
      optimizationMode: 'meesho-smart',
      variationsPerImage: 25,
      enableBorders: true,
      enableStickers: true,
    };
    setSettings(nextSettings);
    runGeneration(nextSettings);
  }, [runGeneration, settings]);

  const handleStopGeneration = useCallback(() => {
    cancelRequestedRef.current = true;
  }, []);

  const handleRegenerateOne = useCallback(
    async (target: GeneratedVariation) => {
      if (regeneratingId) return;
      const source =
        uploadedRef.current.find((img) => img.id === target.sourceImageId) ??
        ({
          id: target.sourceImageId,
          index: target.sourceImageIndex,
          file: new File([], target.sourceName),
          name: target.sourceName,
          size: 0,
          mimeType: 'image/jpeg',
          width: target.sourceWidth,
          height: target.sourceHeight,
          previewUrl: target.sourcePreviewUrl,
        } satisfies UploadedImage);

      setRegeneratingId(target.id);
      try {
        const usedSignatures = new Set(
          variationsRef.current
            .filter((v) => v.sourceImageId === target.sourceImageId)
            .map((v) => v.signature)
        );
        const totalImages = Math.max(1, uploadedRef.current.length);
        const totalVars = Math.max(
          target.variationNumber,
          variationsRef.current.filter((v) => v.sourceImageId === target.sourceImageId).length
        );

        const fresh = await renderSingleVariation(
          source,
          target.variationNumber,
          totalImages,
          totalVars,
          settings,
          usedSignatures
        );

        fresh.id = target.id;
        fresh.selected = target.selected;

        setVariations((prev) =>
          prev.map((item) => {
            if (item.id !== target.id) return item;
            revokeVariationUrls(item);
            return fresh;
          })
        );

        if (fresh.status === 'error') {
          showNotice(fresh.errorMessage ?? 'Could not regenerate this variation.', 'error');
        } else {
          showNotice(`Regenerated ${fresh.filename}.`);
        }
      } finally {
        setRegeneratingId(null);
      }
    },
    [regeneratingId, settings, showNotice]
  );

  const handleDeleteVariation = useCallback((id: string) => {
    setVariations((prev) => {
      const target = prev.find((v) => v.id === id);
      if (target) revokeVariationUrls(target);
      return prev.filter((v) => v.id !== id);
    });
    setPreviewId((curr) => (curr === id ? null : curr));
  }, []);

  const handleToggleSelect = useCallback((id: string) => {
    setVariations((prev) =>
      prev.map((v) => (v.id === id ? { ...v, selected: !v.selected } : v))
    );
  }, []);

  const handleSelectAll = useCallback((ids: string[]) => {
    const idSet = new Set(ids);
    setVariations((prev) =>
      prev.map((v) => (idSet.has(v.id) ? { ...v, selected: true } : v))
    );
  }, []);

  const handleDeselectAll = useCallback(() => {
    setVariations((prev) => prev.map((v) => (v.selected ? { ...v, selected: false } : v)));
  }, []);

  const recordDownloads = useCallback((count: number) => {
    if (count <= 0) return;
    setStats((prev) => ({
      ...prev,
      totalDownloadedLifetime: prev.totalDownloadedLifetime + count,
    }));
  }, []);

  const handleDownloadOne = useCallback(
    (v: GeneratedVariation) => {
      if (v.status !== 'ready' || !v.blob) {
        showNotice('This variation is not ready to download.', 'error');
        return;
      }
      triggerBlobDownload(v.blob, v.filename);
      recordDownloads(1);
    },
    [showNotice, recordDownloads]
  );

  const handleDownloadZip = useCallback(
    async (items: GeneratedVariation[], zipName: string) => {
      const ready = items.filter((v) => v.status === 'ready' && v.blob);
      if (ready.length === 0 || zipBusy) return;

      setZipBusy(true);
      setZipPercent(0);
      try {
        await downloadVariationsAsZip(ready, zipName, (pct) => setZipPercent(pct));
        recordDownloads(ready.length);
        showNotice(`Downloaded ${ready.length} images in ${zipName}.`);
      } catch (err) {
        showNotice(
          err instanceof Error ? err.message : 'Failed to create ZIP archive.',
          'error'
        );
      } finally {
        setZipBusy(false);
        setZipPercent(0);
      }
    },
    [zipBusy, showNotice, recordDownloads]
  );

  const handleDownloadAll = useCallback(() => {
    handleDownloadZip(variationsRef.current, 'image_border_studio_all.zip');
  }, [handleDownloadZip]);

  const handleDownloadSelected = useCallback(() => {
    const selected = variationsRef.current.filter((v) => v.selected && v.status === 'ready');
    handleDownloadZip(selected, 'image_border_studio_selected.zip');
  }, [handleDownloadZip]);

  const setShipping = (id: string, shipping: GeneratedVariation['shipping']) =>
    setVariations((prev) => prev.map((v) => (v.id === id ? { ...v, shipping } : v)));

  // Ek sathe `parallel` image check thay; darek image ni 3 API server par line ma chale
  const handleCheckShipping = async (only?: GeneratedVariation) => {
    if (checking) return;
    if (!credsReady) {
      setCheckStatus('Pehla Cookie, Supplier ID ane Identifier nakho');
      return;
    }
    const all = variationsRef.current.filter((v) => v.status === 'ready' && v.blob);
    const picked = all.filter((v) => v.selected);
    const queue = only
      ? [only]
      : (picked.length ? picked : all).filter((v) => v.shipping?.status !== 'done');

    setChecking(true);
    stopCheckRef.current = false;
    const originals = new Map<string, string>();
    let message = '';
    let halted = false; // block ke target pachi navi request na moklvi
    let done = 0;

    const originalJobs = [...new Map(queue.map((v) => [v.sourceImageId, v])).values()].map(
      (item) => async () => {
        const file = await fetch(item.sourcePreviewUrl).then((r) => r.blob());
        const base = await checkShipping(file, sscatId, creds);
        if (base.blocked) {
          halted = true;
          message = base.message ?? 'Meesho e block karyu';
          return;
        }
        originals.set(
          item.sourceImageId,
          `${item.sourceName}: ${base.status === 'done' ? `₹${base.charge}` : base.message}`
        );
      }
    );
    const variationJobs = queue.map((item) => async () => {
      setShipping(item.id, { status: 'checking' });
      const { blocked, ...result } = await checkShipping(item.blob!, sscatId, creds);
      setShipping(item.id, result);
      setCheckStatus(`Checked ${++done}/${queue.length}`);
      if (blocked) {
        halted = true;
        message = result.message ?? 'Meesho e block karyu';
      } else if (Number(target) && result.status === 'done' && result.charge! <= Number(target)) {
        halted = true;
        message ||= `Target malyo: ₹${result.charge}`;
      }
    });

    const jobs = [...originalJobs, ...variationJobs];
    let next = 0;
    const worker = async (slot: number) => {
      // badhi request ek j milisecond par na jay
      await new Promise((r) => setTimeout(r, parallel > 10 ? 0 : slot * 300));
      while (next < jobs.length && !halted && !stopCheckRef.current) {
        await jobs[next++]();
        await new Promise((r) => setTimeout(r, 500));
      }
    };

    setCheckStatus(`Checking 0/${queue.length}`);
    try {
      await Promise.all(Array.from({ length: Math.min(parallel, jobs.length) }, (_, i) => worker(i)));
    } finally {
      const base = [...originals.values()].join(', ');
      setCheckStatus([message || 'Completed', base && `Original ${base}`].filter(Boolean).join(' · '));
      setChecking(false);
    }
  };

  const priced = variations
    .filter((v) => v.shipping?.status === 'done')
    .sort((x, y) => x.shipping!.charge! - y.shipping!.charge!);
  const sortedVariations = [...priced, ...variations.filter((v) => v.shipping?.status !== 'done')];
  const readyList = variations.filter((v) => v.status === 'ready');
  const selectedList = readyList.filter((v) => v.selected);
  const pendingCount = (selectedList.length ? selectedList : readyList).filter(
    (v) => v.shipping?.status !== 'done'
  ).length;

  const filteredForModal = useMemo(() => {
    const scoped =
      sourceFilter === 'all'
        ? variations
        : variations.filter((v) => v.sourceImageId === sourceFilter);
    return scoped.filter((v) => matchesGalleryFilter(v, galleryFilter) && v.status === 'ready');
  }, [variations, sourceFilter, galleryFilter]);

  const previewIndex = useMemo(
    () => (previewId ? filteredForModal.findIndex((v) => v.id === previewId) : -1),
    [previewId, filteredForModal]
  );

  const previewVariation =
    previewIndex >= 0
      ? filteredForModal[previewIndex]
      : previewId
        ? variations.find((v) => v.id === previewId) ?? null
        : null;

  const validUploadCount = uploadedImages.filter((i) => !i.loadError).length;
  const readyVariationCount = variations.filter((v) => v.status === 'ready').length;

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F4F0] text-[#1C1917]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        uploadedCount={uploadedImages.length}
        generatedCount={readyVariationCount}
        progress={progress}
        onGenerateAll={handleGenerateAll}
      />

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <ProgressBanner progress={progress} onCancel={handleStopGeneration} />

        {activeTab === 'dashboard' && (
          <DashboardSection
            uploadedImages={uploadedImages}
            variations={variations}
            stats={stats}
            progress={progress}
            experiments={experiments}
            costHistory={costHistory}
            onNavigate={setActiveTab}
          />
        )}

        {activeTab === 'upload' && (
          <UploadSection
            images={uploadedImages}
            settings={settings}
            uploadNotice={uploadNotice}
            analyzingBatch={analyzingBatch}
            onDismissNotice={() => setUploadNotice(null)}
            onFilesSelected={handleFilesSelected}
            onRemoveImage={handleRemoveImage}
            onRequestClearAll={() => setClearTarget('uploads')}
            onAnalyzeImage={handleAnalyzeImage}
            onAnalyzeAll={handleAnalyzeAll}
            onGoToSettings={() => setActiveTab('settings')}
            onGenerateAll={handleGenerateAll}
            onGenerate25Meesho={handleGenerate25Meesho}
            isGenerating={progress.active}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsPanel
            settings={settings}
            onChange={setSettings}
            uploadedValidCount={validUploadCount}
            generatedCount={readyVariationCount}
            isGenerating={progress.active}
            onGenerateAll={handleGenerateAll}
            onGoToUpload={() => setActiveTab('upload')}
          />
        )}

        {activeTab === 'gallery' && (
          <div className="space-y-6">
            <div className="inline-flex items-center gap-1 p-1 bg-[#EAE6DF] rounded-lg">
              <button
                type="button"
                onClick={() => setGalleryView('grid')}
                className={`px-4 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  galleryView === 'grid'
                    ? 'bg-white text-[#1C1917] shadow-sm'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                Gallery Grid
              </button>
              <button
                type="button"
                onClick={() => setGalleryView('download')}
                className={`px-4 py-1.5 text-xs sm:text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap tabular-nums ${
                  galleryView === 'download'
                    ? 'bg-white text-[#1C1917] shadow-sm'
                    : 'text-[#57534E] hover:text-[#1C1917]'
                }`}
              >
                Download Center ({readyVariationCount})
              </button>
            </div>

            {galleryView === 'grid' && variations.length > 0 && !progress.active && (
              <ShippingBar
                sscatId={sscatId}
                creds={creds}
                onCredsChange={updateCreds}
                parallel={parallel}
                onParallelChange={setParallel}
                onSscatChange={(id) => {
                  if (id === sscatId) return;
                  setSscatId(id);
                  // juni category na price khota pade
                  setVariations((prev) => prev.map((v) => ({ ...v, shipping: undefined })));
                  setCheckStatus('');
                }}
                target={target}
                onTargetChange={setTarget}
                running={checking}
                status={checkStatus}
                pendingCount={pendingCount}
                pricedCount={priced.length}
                onCheck={() => handleCheckShipping()}
                onStop={() => (stopCheckRef.current = true)}
                onDownloadBest={() => handleDownloadZip(priced.slice(0, 10), 'best_shipping_images.zip')}
              />
            )}

            {galleryView === 'grid' ? (
              <GallerySection
                variations={sortedVariations}
                onCheckShipping={handleCheckShipping}
                checkingShipping={checking}
                uploadedImages={uploadedImages}
                filter={galleryFilter}
                onFilterChange={setGalleryFilter}
                sourceFilter={sourceFilter}
                onSourceFilterChange={setSourceFilter}
                regeneratingId={regeneratingId}
                zipBusy={zipBusy}
                onDownloadOne={handleDownloadOne}
                onDownloadAll={handleDownloadAll}
                onDownloadSelected={handleDownloadSelected}
                onSelectAll={handleSelectAll}
                onDeselectAll={handleDeselectAll}
                onToggleSelect={handleToggleSelect}
                onPreview={(v) => setPreviewId(v.id)}
                onRegenerate={handleRegenerateOne}
                onDelete={handleDeleteVariation}
                onRequestClearAll={() => setClearTarget('outputs')}
                onGoToUpload={() => setActiveTab('upload')}
                onGenerateAll={handleGenerateAll}
              />
            ) : (
              <DownloadCenter
                variations={variations}
                zipBusy={zipBusy}
                zipPercent={zipPercent}
                onDownloadAll={handleDownloadAll}
                onDownloadSelected={handleDownloadSelected}
                onDownloadOne={handleDownloadOne}
                onToggleSelect={handleToggleSelect}
                onSelectAll={handleSelectAll}
                onDeselectAll={handleDeselectAll}
                onRequestClearAll={() => setClearTarget('outputs')}
                onGoToGallery={() => setGalleryView('grid')}
                onGoToUpload={() => setActiveTab('upload')}
              />
            )}
          </div>
        )}

        {activeTab === 'shipping' && (
          <ShippingLab
            uploadedImages={uploadedImages}
            variations={variations}
            experiments={experiments}
            costHistory={costHistory}
            onAddExperiment={(rec) => {
              setExperiments((prev) => [rec, ...prev]);
              showNotice('Saved shipping image observation.');
            }}
            onDeleteExperiment={(id) =>
              setExperiments((prev) => prev.filter((e) => e.id !== id))
            }
            onClearExperiments={() => {
              setExperiments([]);
              showNotice('Cleared experiment log.');
            }}
            onAddCostRecord={(rec) => {
              setCostHistory((prev) => [rec, ...prev]);
              showNotice(
                rec.insight ? 'AI shipping assessment saved.' : 'Saved parcel entry locally.'
              );
            }}
            onDeleteCostRecord={(id) =>
              setCostHistory((prev) => prev.filter((c) => c.id !== id))
            }
            onClearCostHistory={() => {
              setCostHistory([]);
              showNotice('Cleared shipping analysis history.');
            }}
          />
        )}
      </main>

      <footer className="border-t border-[#E5E0D8] py-5 px-4 sm:px-6 lg:px-8">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#78716C]">
          <span>Image Border Studio — Canvas rendering runs locally; AI analysis is optional.</span>
          <span>Original image pixels and resolution remain preserved.</span>
        </div>
      </footer>

      <PreviewModal
        variation={previewVariation}
        hasPrev={previewIndex > 0}
        hasNext={previewIndex >= 0 && previewIndex < filteredForModal.length - 1}
        regenerating={previewVariation ? regeneratingId === previewVariation.id : false}
        onClose={() => setPreviewId(null)}
        onPrev={() => {
          if (previewIndex > 0) setPreviewId(filteredForModal[previewIndex - 1].id);
        }}
        onNext={() => {
          if (previewIndex >= 0 && previewIndex < filteredForModal.length - 1) {
            setPreviewId(filteredForModal[previewIndex + 1].id);
          }
        }}
        onDownload={handleDownloadOne}
        onRegenerate={handleRegenerateOne}
        onDelete={handleDeleteVariation}
      />

      <ConfirmDialog
        open={clearTarget !== null}
        title={
          clearTarget === 'uploads'
            ? 'Clear all uploaded images?'
            : 'Clear all generated variations?'
        }
        description={
          clearTarget === 'uploads'
            ? 'This removes every uploaded source image from the current session. Any variations already generated in the gallery will remain available.'
            : 'This permanently removes every generated image from your gallery and download center. Your uploaded source images will remain available so you can regenerate anytime.'
        }
        confirmLabel={clearTarget === 'uploads' ? 'Clear Uploaded Images' : 'Clear All Outputs'}
        onConfirm={handleConfirmClear}
        onCancel={() => setClearTarget(null)}
      />

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-40 max-w-sm px-4 py-3 rounded-lg shadow-lg text-sm border ${
            notice.tone === 'error'
              ? 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]'
              : 'bg-[#1C1917] text-white border-[#1C1917]'
          }`}
        >
          {notice.text}
        </div>
      )}
    </div>
  );
}
