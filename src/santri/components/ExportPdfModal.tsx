import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  X,
  FileDown,
  Printer,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  SlidersHorizontal,
  StickyNote,
  Hash,
  Sparkles,
  RotateCcw,
} from 'lucide-react';
import type { SantriProjectItem, PresentationSlide } from '../projectPresentationTypes';
import { SlideRenderer } from './SlideRenderer';

export type ExportSlideScope = 'all' | 'current' | 'range';
export type ExportPageSize = '16:9' | 'a4';
export type ExportQuality = 'standard' | 'hd';

interface ExportPdfModalProps {
  project: SantriProjectItem | null;
  currentSlideIndex?: number;
  open: boolean;
  onClose: () => void;
}

export function sanitizePdfFilename(projectTitle: string): string {
  const now = new Date();
  const yyyy = now.getFullYear();
  const mm = String(now.getMonth() + 1).padStart(2, '0');
  const dd = String(now.getDate()).padStart(2, '0');

  const clean = projectTitle
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '')
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .trim()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 68);

  const base = clean || 'Project-Santri';
  return `${base}-Presentasi-${yyyy}-${mm}-${dd}.pdf`;
}

export function parseSlideRangeInput(
  input: string,
  totalSlides: number
): { indices: number[]; error: string | null } {
  if (totalSlides <= 0) {
    return { indices: [], error: 'Project belum memiliki slide untuk diexport.' };
  }
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      indices: [],
      error: `Masukkan rentang slide (contoh: 1-${Math.min(5, totalSlides)}).`,
    };
  }

  const parts = trimmed.split(',').map((p) => p.trim()).filter(Boolean);
  const selectedSet = new Set<number>();

  for (const part of parts) {
    if (/^\d+$/.test(part)) {
      const n = Number(part);
      if (n < 1 || n > totalSlides) {
        return {
          indices: [],
          error: `Nomor slide ${n} di luar batas (1–${totalSlides}).`,
        };
      }
      selectedSet.add(n - 1);
    } else if (/^\d+\s*-\s*\d+$/.test(part)) {
      const [startStr, endStr] = part.split('-').map((s) => s.trim());
      const start = Number(startStr);
      const end = Number(endStr);
      if (start < 1 || end < 1 || start > totalSlides || end > totalSlides) {
        return {
          indices: [],
          error: `Rentang ${start}-${end} di luar batas slide (1–${totalSlides}).`,
        };
      }
      if (start > end) {
        return {
          indices: [],
          error: `Slide awal (${start}) tidak boleh lebih besar dari slide akhir (${end}).`,
        };
      }
      for (let i = start; i <= end; i += 1) {
        selectedSet.add(i - 1);
      }
    } else {
      return {
        indices: [],
        error: 'Format tidak dikenali. Gunakan contoh seperti 2-5 atau 1-3, 6.',
      };
    }
  }

  const sorted = Array.from(selectedSet).sort((a, b) => a - b);
  if (sorted.length === 0) {
    return { indices: [], error: 'Pilih minimal 1 slide.' };
  }
  return { indices: sorted, error: null };
}

async function waitForImagesInContainer(container: HTMLElement): Promise<void> {
  const imgs = Array.from(container.querySelectorAll('img'));
  await Promise.all(
    imgs.map((img) => {
      if (img.complete && img.naturalWidth > 0) return Promise.resolve();
      return new Promise<void>((resolve) => {
        const timeout = window.setTimeout(() => {
          cleanup();
          resolve();
        }, 3500);
        const cleanup = () => {
          window.clearTimeout(timeout);
          img.removeEventListener('load', onDone);
          img.removeEventListener('error', onDone);
        };
        const onDone = () => {
          cleanup();
          resolve();
        };
        img.addEventListener('load', onDone, { once: true });
        img.addEventListener('error', onDone, { once: true });
      });
    })
  );
}

function waitAnimationFrames(count = 2): Promise<void> {
  return new Promise((resolve) => {
    let remaining = count;
    const step = () => {
      remaining -= 1;
      if (remaining <= 0) resolve();
      else window.requestAnimationFrame(step);
    };
    window.requestAnimationFrame(step);
  });
}

export const ExportPdfModal: React.FC<ExportPdfModalProps> = ({
  project,
  currentSlideIndex = 0,
  open,
  onClose,
}) => {
  const totalSlides = project?.slides.length || 0;
  const clampedCurrent = totalSlides > 0 ? Math.min(Math.max(0, currentSlideIndex), totalSlides - 1) : 0;

  const [scope, setScope] = useState<ExportSlideScope>('all');
  const [rangeText, setRangeText] = useState<string>('1-5');
  const [pageSize, setPageSize] = useState<ExportPageSize>('16:9');
  const [includePageNumbers, setIncludePageNumbers] = useState<boolean>(true);
  const [includeNotes, setIncludeNotes] = useState<boolean>(false);
  const [quality, setQuality] = useState<ExportQuality>('hd');

  // Export execution state
  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState<{ current: number; total: number }>({
    current: 0,
    total: 0,
  });
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportSuccess, setExportSuccess] = useState<string | null>(null);
  const [captureSlideIdx, setCaptureSlideIdx] = useState<number | null>(null);

  const cancelledRef = useRef(false);
  const captureContainerRef = useRef<HTMLDivElement | null>(null);

  // Sync defaults when opening for a project
  useEffect(() => {
    if (!open || !project) return;
    setExportError(null);
    setExportSuccess(null);
    setProgress({ current: 0, total: 0 });
    setRangeText(totalSlides > 1 ? `1-${Math.min(5, totalSlides)}` : '1');
    setScope('all');
  }, [open, project?.id, totalSlides]);

  // Close on Escape (only when not actively exporting)
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isExporting) {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, isExporting, onClose]);

  const { selectedIndices, rangeError } = useMemo(() => {
    if (totalSlides === 0) {
      return { selectedIndices: [] as number[], rangeError: 'Project belum memiliki slide.' };
    }
    if (scope === 'all') {
      return {
        selectedIndices: Array.from({ length: totalSlides }, (_, i) => i),
        rangeError: null,
      };
    }
    if (scope === 'current') {
      return { selectedIndices: [clampedCurrent], rangeError: null };
    }
    const parsed = parseSlideRangeInput(rangeText, totalSlides);
    return { selectedIndices: parsed.indices, rangeError: parsed.error };
  }, [scope, rangeText, totalSlides, clampedCurrent]);

  const fileName = useMemo(
    () => (project ? sanitizePdfFilename(project.title) : 'Presentasi.pdf'),
    [project]
  );

  if (!open || !project) return null;

  const estimatedPages = selectedIndices.length;
  const canStartExport = !isExporting && totalSlides > 0 && estimatedPages > 0 && !rangeError;

  const activeCaptureSlide: PresentationSlide | null =
    captureSlideIdx !== null && project.slides[captureSlideIdx]
      ? project.slides[captureSlideIdx]
      : null;

  const handleCancelExport = () => {
    cancelledRef.current = true;
    setIsExporting(false);
    setCaptureSlideIdx(null);
    setProgress({ current: 0, total: 0 });
    setExportError('Proses export PDF dibatalkan. Tidak ada file yang diunduh.');
  };

  const handleStartExport = async () => {
    if (!canStartExport) return;

    cancelledRef.current = false;
    setIsExporting(true);
    setExportError(null);
    setExportSuccess(null);
    setProgress({ current: 0, total: selectedIndices.length });

    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import('html2canvas'),
        import('jspdf'),
      ]);

      if (cancelledRef.current) return;

      // Wait for webfonts before capturing any slide
      if (document.fonts && document.fonts.ready) {
        await document.fonts.ready;
      }

      const stageW = 1280;
      const stageH = includeNotes ? 880 : 720;
      const renderScale = quality === 'hd' ? 2.1 : 1.3;
      const jpegQuality = quality === 'hd' ? 0.95 : 0.86;

      let pdf: InstanceType<typeof jsPDF> | null = null;
      let addedPages = 0;

      for (let i = 0; i < selectedIndices.length; i += 1) {
        if (cancelledRef.current) return;

        const slideIndex = selectedIndices[i];
        setProgress({ current: i + 1, total: selectedIndices.length });
        setCaptureSlideIdx(slideIndex);

        // Allow React to mount the target slide inside the offscreen capture host
        await waitAnimationFrames(3);
        if (cancelledRef.current) return;

        const hostEl = captureContainerRef.current;
        if (!hostEl) {
          throw new Error('Wadah render slide tidak tersedia.');
        }

        await waitForImagesInContainer(hostEl);
        await waitAnimationFrames(2);
        if (cancelledRef.current) return;

        const canvas = await html2canvas(hostEl, {
          scale: renderScale,
          useCORS: true,
          allowTaint: false,
          backgroundColor: '#0B1220',
          logging: false,
          width: stageW,
          height: stageH,
          windowWidth: stageW,
          windowHeight: stageH,
        });

        if (cancelledRef.current) return;

        const imgData = canvas.toDataURL('image/jpeg', jpegQuality);
        if (!imgData || imgData.length < 100) {
          throw new Error(`Gagal merender gambar slide ${slideIndex + 1}.`);
        }

        if (pageSize === '16:9') {
          if (!pdf) {
            pdf = new jsPDF({
              orientation: 'landscape',
              unit: 'px',
              format: [stageW, stageH],
              hotfixes: ['px_scaling'],
              compress: true,
            });
          } else {
            pdf.addPage([stageW, stageH], 'landscape');
          }
          pdf.addImage(imgData, 'JPEG', 0, 0, stageW, stageH, undefined, 'FAST');
        } else {
          // A4 Landscape: 297mm × 210mm, fit proportionally with crisp margins
          const a4W = 297;
          const a4H = 210;
          const margin = 6;
          const maxW = a4W - margin * 2;
          const maxH = a4H - margin * 2;
          const ratio = stageW / stageH;

          let drawW = maxW;
          let drawH = drawW / ratio;
          if (drawH > maxH) {
            drawH = maxH;
            drawW = drawH * ratio;
          }
          const offsetX = (a4W - drawW) / 2;
          const offsetY = (a4H - drawH) / 2;

          if (!pdf) {
            pdf = new jsPDF({
              orientation: 'landscape',
              unit: 'mm',
              format: 'a4',
              compress: true,
            });
          } else {
            pdf.addPage('a4', 'landscape');
          }

          // Clean neutral backdrop on A4 margins
          pdf.setFillColor(15, 23, 42);
          pdf.rect(0, 0, a4W, a4H, 'F');
          pdf.addImage(imgData, 'JPEG', offsetX, offsetY, drawW, drawH, undefined, 'FAST');
        }

        addedPages += 1;
      }

      if (cancelledRef.current) return;

      if (!pdf || addedPages === 0) {
        throw new Error('Tidak ada halaman yang berhasil dirender ke PDF.');
      }

      pdf.save(fileName);
      setExportSuccess(
        `Berhasil mengexport ${addedPages} halaman ke "${fileName}".`
      );
    } catch (err) {
      if (!cancelledRef.current) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Terjadi kendala saat membuat PDF. Silakan coba lagi.';
        setExportError(msg);
      }
    } finally {
      setCaptureSlideIdx(null);
      setIsExporting(false);
    }
  };

  const handleOpenBrowserPrint = () => {
    const params = new URLSearchParams();
    if (scope === 'current') {
      params.set('range', String(clampedCurrent + 1));
    } else if (scope === 'range' && !rangeError && rangeText.trim()) {
      params.set('range', rangeText.trim());
    }
    params.set('size', pageSize);
    params.set('notes', includeNotes ? '1' : '0');
    params.set('pageNumbers', includePageNumbers ? '1' : '0');

    const url = `/santri/project/${encodeURIComponent(project.id)}/print?${params.toString()}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const progressPct =
    progress.total > 0 ? Math.round((progress.current / progress.total) * 100) : 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Opsi Export PDF Presentasi"
      onClick={(e) => {
        e.stopPropagation();
        if (!isExporting) onClose();
      }}
      className="fixed inset-0 z-[70] bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl rounded-2xl border border-slate-200 bg-white text-slate-900 shadow-2xl overflow-hidden my-auto"
      >
        {/* Header */}
        <div className="bg-[#1E3A5F] text-white px-5 py-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/20 grid place-items-center shrink-0">
              <FileDown className="w-5 h-5 text-amber-300" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-sky-200">
                Export PDF Presentasi
              </div>
              <h2 className="text-sm sm:text-base font-bold truncate">{project.title}</h2>
            </div>
          </div>

          <button
            type="button"
            disabled={isExporting}
            onClick={onClose}
            aria-label="Tutup modal export PDF"
            className="w-9 h-9 rounded-lg grid place-items-center text-sky-100 hover:text-white hover:bg-white/15 disabled:opacity-40 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 max-h-[calc(100dvh-160px)] overflow-y-auto">
          {/* 1. Pilihan Slide */}
          <fieldset disabled={isExporting} className="space-y-2">
            <legend className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#1E3A5F]" />
              <span>Pilihan Slide</span>
            </legend>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {(
                [
                  { id: 'all', label: 'Semua Slide', sub: `${totalSlides} slide` },
                  {
                    id: 'current',
                    label: 'Slide Saat Ini',
                    sub: `Slide ${clampedCurrent + 1}`,
                  },
                  { id: 'range', label: 'Rentang Slide', sub: 'Contoh: 2-5' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setScope(opt.id)}
                  className={`min-h-[46px] px-3 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                    scope === opt.id
                      ? 'border-[#1E3A5F] bg-[#1E3A5F]/5 ring-1 ring-[#1E3A5F]'
                      : 'border-slate-200 bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-900">{opt.label}</div>
                  <div className="text-[11px] text-slate-500">{opt.sub}</div>
                </button>
              ))}
            </div>

            {scope === 'range' && (
              <div className="pt-1 space-y-1">
                <label
                  htmlFor="export-slide-range"
                  className="block text-[11.5px] font-semibold text-slate-700"
                >
                  Masukkan Rentang Slide (1–{totalSlides})
                </label>
                <input
                  id="export-slide-range"
                  type="text"
                  value={rangeText}
                  onChange={(e) => setRangeText(e.target.value)}
                  placeholder={`Contoh: 2-${Math.min(5, totalSlides)} atau 1-3, 6`}
                  className={`w-full px-3 py-2 rounded-lg border text-xs font-medium focus:outline-none ${
                    rangeError
                      ? 'border-rose-400 bg-rose-50/40 focus:border-rose-500'
                      : 'border-slate-300 focus:border-[#1E3A5F]'
                  }`}
                />
                {rangeError && (
                  <p className="text-[11px] font-medium text-rose-600">{rangeError}</p>
                )}
              </div>
            )}
          </fieldset>

          {/* 2. Ukuran Halaman & Kualitas */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <fieldset disabled={isExporting} className="space-y-1.5">
              <legend className="text-xs font-bold text-slate-800">Ukuran Halaman</legend>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setPageSize('16:9')}
                  className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                    pageSize === '16:9'
                      ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-bold">16:9 Slide</div>
                  <div
                    className={`text-[10px] ${
                      pageSize === '16:9' ? 'text-sky-200' : 'text-slate-500'
                    }`}
                  >
                    Landscape (Default)
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setPageSize('a4')}
                  className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                    pageSize === 'a4'
                      ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-bold">A4 Landscape</div>
                  <div
                    className={`text-[10px] ${
                      pageSize === 'a4' ? 'text-sky-200' : 'text-slate-500'
                    }`}
                  >
                    Siap cetak kertas
                  </div>
                </button>
              </div>
            </fieldset>

            <fieldset disabled={isExporting} className="space-y-1.5">
              <legend className="text-xs font-bold text-slate-800 flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-[#1E3A5F]" />
                <span>Kualitas Gambar</span>
              </legend>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setQuality('standard')}
                  className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                    quality === 'standard'
                      ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-bold">Standar</div>
                  <div
                    className={`text-[10px] ${
                      quality === 'standard' ? 'text-sky-200' : 'text-slate-500'
                    }`}
                  >
                    Ringan &amp; cepat
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setQuality('hd')}
                  className={`min-h-[44px] px-2.5 py-2 rounded-xl border text-left transition-all cursor-pointer ${
                    quality === 'hd'
                      ? 'border-[#1E3A5F] bg-[#1E3A5F] text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="text-xs font-bold">HD (Tajam)</div>
                  <div
                    className={`text-[10px] ${
                      quality === 'hd' ? 'text-sky-200' : 'text-slate-500'
                    }`}
                  >
                    Resolusi tinggi
                  </div>
                </button>
              </div>
            </fieldset>
          </div>

          {/* 3. Opsi Tambahan */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="flex items-center justify-between gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/60 cursor-pointer">
              <div className="flex items-center gap-2 min-w-0">
                <Hash className="w-4 h-4 text-[#1E3A5F] shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-800">Nomor Halaman</div>
                  <div className="text-[10.5px] text-slate-500">Tampilkan 1 / {totalSlides}</div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={includePageNumbers}
                disabled={isExporting}
                onChange={(e) => setIncludePageNumbers(e.target.checked)}
                className="w-4 h-4 accent-[#1E3A5F] rounded cursor-pointer shrink-0"
              />
            </label>

            <label className="flex items-center justify-between gap-2.5 p-3 rounded-xl border border-slate-200 bg-slate-50/60 cursor-pointer">
              <div className="flex items-center gap-2 min-w-0">
                <StickyNote className="w-4 h-4 text-[#1E3A5F] shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-800">Catatan Pembicara</div>
                  <div className="text-[10.5px] text-slate-500">Di bawah tiap slide</div>
                </div>
              </div>
              <input
                type="checkbox"
                checked={includeNotes}
                disabled={isExporting}
                onChange={(e) => setIncludeNotes(e.target.checked)}
                className="w-4 h-4 accent-[#1E3A5F] rounded cursor-pointer shrink-0"
              />
            </label>
          </div>

          {/* 4. Ringkasan Estimasi & Nama File */}
          <div className="rounded-xl border border-[#1E3A5F]/20 bg-[#1E3A5F]/[0.04] p-3.5 space-y-1.5 text-xs">
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-600 font-medium">Estimasi Halaman PDF</span>
              <span className="font-bold text-[#1E3A5F]">
                {estimatedPages} halaman ({pageSize === '16:9' ? '16:9 Landscape' : 'A4 Landscape'})
              </span>
            </div>
            <div className="flex items-start justify-between gap-3">
              <span className="text-slate-600 font-medium shrink-0">Nama File</span>
              <span className="font-mono text-[11px] font-semibold text-slate-800 text-right break-all">
                {fileName}
              </span>
            </div>
          </div>

          {/* Progress Bar saat Export Berjalan */}
          {isExporting && (
            <div
              role="status"
              aria-live="polite"
              className="rounded-xl border border-[#1E3A5F]/25 bg-slate-50 p-3.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#1E3A5F]">
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>
                    Mengexport {progress.current} / {progress.total} slide...
                  </span>
                </span>
                <span className="font-mono">{progressPct}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-slate-200 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#1E3A5F] transition-all duration-200"
                  style={{ width: `${Math.max(5, progressPct)}%` }}
                />
              </div>
            </div>
          )}

          {/* Error State + Retry */}
          {exportError && !isExporting && (
            <div
              role="alert"
              className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 flex items-start justify-between gap-3 text-xs text-rose-800"
            >
              <div className="flex items-start gap-2 min-w-0">
                <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                <p className="leading-relaxed">{exportError}</p>
              </div>
              <button
                type="button"
                onClick={handleStartExport}
                disabled={!canStartExport}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Coba Lagi</span>
              </button>
            </div>
          )}

          {/* Success Banner */}
          {exportSuccess && !isExporting && (
            <div
              role="status"
              className="rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 flex items-start gap-2 text-xs text-emerald-900"
            >
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <p className="font-medium leading-relaxed">{exportSuccess}</p>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            disabled={isExporting || estimatedPages === 0 || Boolean(rangeError)}
            onClick={handleOpenBrowserPrint}
            title="Buka tampilan cetak bersih untuk window.print()"
            className="min-h-[40px] px-3 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 disabled:opacity-40 text-xs font-semibold text-slate-700 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5 text-[#1E3A5F]" />
            <span>Cetak via Browser</span>
          </button>

          <div className="flex items-center gap-2">
            {isExporting ? (
              <button
                type="button"
                onClick={handleCancelExport}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-xs font-bold text-rose-700 cursor-pointer"
              >
                Batal
              </button>
            ) : (
              <button
                type="button"
                onClick={onClose}
                className="min-h-[40px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
              >
                Tutup
              </button>
            )}

            <button
              type="button"
              disabled={!canStartExport}
              onClick={handleStartExport}
              className="min-h-[40px] px-5 py-2 rounded-xl bg-[#1E3A5F] hover:bg-[#274C7C] disabled:opacity-45 disabled:cursor-not-allowed text-xs font-bold text-white inline-flex items-center gap-2 transition-colors cursor-pointer shadow-xs"
            >
              {isExporting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Mengexport...</span>
                </>
              ) : (
                <>
                  <FileDown className="w-4 h-4 text-amber-300" />
                  <span>Download PDF</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Offscreen WYSIWYG Capture Stage (1280×720 or 1280×880 with notes — 1 slide = 1 page) */}
      {isExporting && activeCaptureSlide !== null && captureSlideIdx !== null && (
        <div
          aria-hidden="true"
          style={{
            position: 'fixed',
            left: '-99999px',
            top: 0,
            width: '1280px',
            height: includeNotes ? '880px' : '720px',
            pointerEvents: 'none',
            zIndex: -1,
            overflow: 'hidden',
          }}
        >
          <div
            ref={captureContainerRef}
            style={{
              width: '1280px',
              height: includeNotes ? '880px' : '720px',
              display: 'flex',
              flexDirection: 'column',
              backgroundColor: '#0B1220',
              overflow: 'hidden',
            }}
          >
            <div style={{ width: '1280px', height: '720px', flexShrink: 0, overflow: 'hidden' }}>
              <SlideRenderer
                slide={activeCaptureSlide}
                slideIndex={captureSlideIdx}
                totalSlides={totalSlides}
                staticExport
                showPageNumber={includePageNumbers}
                renderOwnBackground
              />
            </div>

            {includeNotes && (
              <div
                style={{
                  width: '1280px',
                  height: '160px',
                  flexShrink: 0,
                  backgroundColor: '#F8FAFC',
                  borderTop: '3px solid #1E3A5F',
                  padding: '18px 40px',
                  color: '#0F172A',
                  fontFamily: '"Plus Jakarta Sans", Inter, system-ui, sans-serif',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  overflow: 'hidden',
                }}
              >
                <div
                  style={{
                    fontSize: '12px',
                    fontWeight: 800,
                    textTransform: 'uppercase',
                    letterSpacing: '0.08em',
                    color: '#1E3A5F',
                    marginBottom: '6px',
                  }}
                >
                  Catatan Pembicara — Slide {captureSlideIdx + 1} / {totalSlides}
                </div>
                <p
                  style={{
                    fontSize: '16px',
                    lineHeight: 1.5,
                    color: '#334155',
                    margin: 0,
                    overflow: 'hidden',
                    display: '-webkit-box',
                    WebkitLineClamp: 3,
                    WebkitBoxOrient: 'vertical',
                  }}
                >
                  {activeCaptureSlide.speakerNotes ||
                    'Tidak ada catatan pembicara untuk slide ini.'}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default ExportPdfModal;
