import React, { useState, useEffect, useMemo } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  Maximize2,
  Minimize2,
  Play,
  Pause,
  Monitor,
  MonitorOff,
  ArrowLeftRight,
  StickyNote,
  FileDown,
  X,
  Timer,
  RefreshCw,
  Wifi,
  WifiOff,
  Square,
  Columns2,
} from 'lucide-react';
import type { SantriProjectItem } from '../projectPresentationTypes';
import { SlideRenderer } from './SlideRenderer';

interface PresenterDashboardViewProps {
  project: SantriProjectItem;
  viewMode: 'presenter' | 'split';
  currentIndex: number;
  replayKey: number;
  isBlank: boolean;
  blankColor: 'black' | 'white';
  isPlaying: boolean;
  peerConnected: boolean;
  isFullscreen: boolean;
  onNext: () => void;
  onPrev: () => void;
  onGotoSlide: (idx: number) => void;
  onRestart: () => void;
  onToggleBlank: (color: 'black' | 'white') => void;
  onTogglePlay: () => void;
  onToggleFullscreen: () => void;
  onSwapView: () => void;
  onReconnectAudience: () => void;
  onOpenExportPdf: () => void;
  onClosePresenterMode: () => void;
}

function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const PresenterDashboardView: React.FC<PresenterDashboardViewProps> = ({
  project,
  viewMode,
  currentIndex,
  replayKey,
  isBlank,
  blankColor,
  isPlaying,
  peerConnected,
  isFullscreen,
  onNext,
  onPrev,
  onGotoSlide,
  onRestart,
  onToggleBlank,
  onTogglePlay,
  onToggleFullscreen,
  onSwapView,
  onReconnectAudience,
  onOpenExportPdf,
  onClosePresenterMode,
}) => {
  const slides = project.slides;
  const totalSlides = slides.length;
  const safeIndex = totalSlides > 0 ? Math.min(Math.max(0, currentIndex), totalSlides - 1) : 0;
  const currentSlide = slides[safeIndex];
  const nextSlide = safeIndex < totalSlides - 1 ? slides[safeIndex + 1] : null;

  // Presenter timer (MM:SS) with Pause / Reset
  const [elapsedSec, setElapsedSec] = useState(0);
  const [timerPaused, setTimerPaused] = useState(false);

  useEffect(() => {
    if (timerPaused) return;
    const t = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [timerPaused]);

  // Estimate remaining duration from remaining slides' `duration` (if provided)
  const estimatedRemainingSec = useMemo(() => {
    const hasCustomDurations = slides.some((s) => typeof s.duration === 'number' && s.duration > 0);
    if (!hasCustomDurations) return null;
    return slides
      .slice(safeIndex)
      .reduce((acc, sl) => acc + (typeof sl.duration === 'number' && sl.duration > 0 ? sl.duration : 0), 0);
  }, [slides, safeIndex]);

  const progressPct = totalSlides > 0 ? ((safeIndex + 1) / totalSlides) * 100 : 0;
  const isTwoScreen = viewMode === 'presenter';

  return (
    <div className="h-[100dvh] w-screen bg-[#0B1220] text-slate-100 flex flex-col overflow-hidden select-none">
      {/* ── TOP PRESENTER HEADER BAR ── */}
      <header className="shrink-0 bg-[#0F172A] border-b border-white/10 px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-[#1E3A5F] border border-sky-400/30 grid place-items-center shrink-0">
            {isTwoScreen ? (
              <Monitor className="w-4 h-4 text-amber-300" />
            ) : (
              <Columns2 className="w-4 h-4 text-amber-300" />
            )}
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-[10.5px] font-bold uppercase tracking-wider text-sky-300">
                {isTwoScreen ? 'Mode Presenter • 2 Layar' : 'Mode Presenter • 1 Layar (Split)'}
              </span>
              {isTwoScreen && (
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                    peerConnected
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/25'
                      : 'bg-amber-500/15 text-amber-300 border border-amber-400/25'
                  }`}
                >
                  {peerConnected ? (
                    <>
                      <Wifi className="w-3 h-3" />
                      <span>Audience Terhubung</span>
                    </>
                  ) : (
                    <>
                      <WifiOff className="w-3 h-3" />
                      <span>Terputus</span>
                    </>
                  )}
                </span>
              )}
            </div>
            <h1 className="text-xs sm:text-sm font-bold text-white truncate max-w-[220px] sm:max-w-[360px]">
              {project.title}
            </h1>
          </div>
        </div>

        {/* Center/Right: Timer + Actions */}
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {/* Timer Widget */}
          <div className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 border border-white/10 px-2.5 py-1.5">
            <Timer className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span
              className="font-mono text-xs sm:text-sm font-bold text-white tabular-nums"
              aria-label="Waktu presentasi berjalan"
            >
              {formatClock(elapsedSec)}
            </span>
            {estimatedRemainingSec !== null && (
              <span
                className="hidden md:inline text-[10.5px] text-slate-400 border-l border-white/10 pl-1.5 ml-0.5 tabular-nums"
                title="Estimasi sisa durasi berdasarkan durasi tiap slide"
              >
                Sisa ~{formatClock(estimatedRemainingSec)}
              </span>
            )}
            <button
              type="button"
              onClick={() => setTimerPaused((p) => !p)}
              aria-label={timerPaused ? 'Lanjutkan timer' : 'Jeda timer'}
              title={timerPaused ? 'Lanjutkan Timer' : 'Jeda Timer'}
              className="w-7 h-7 rounded-lg bg-white/5 hover:bg-[#1E3A5F] text-slate-200 grid place-items-center cursor-pointer"
            >
              {timerPaused ? <Play className="w-3 h-3" /> : <Pause className="w-3 h-3" />}
            </button>
            <button
              type="button"
              onClick={() => setElapsedSec(0)}
              aria-label="Reset timer"
              title="Reset Timer"
              className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/15 text-slate-300 grid place-items-center cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          </div>

          <button
            type="button"
            onClick={onSwapView}
            title={
              isTwoScreen
                ? 'Tukar ke tampilan Audience di layar ini'
                : 'Buka jendela Audience terpisah (2 Layar)'
            }
            className="min-h-[38px] px-2.5 sm:px-3 rounded-xl bg-white/5 hover:bg-[#1E3A5F] border border-white/10 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <ArrowLeftRight className="w-3.5 h-3.5 text-sky-300" />
            <span className="hidden lg:inline">Tukar Tampilan</span>
          </button>

          <button
            type="button"
            onClick={onOpenExportPdf}
            title="Export PDF"
            className="min-h-[38px] px-2.5 sm:px-3 rounded-xl bg-white/5 hover:bg-[#1E3A5F] border border-white/10 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <FileDown className="w-3.5 h-3.5 text-amber-300" />
            <span className="hidden xl:inline">Export PDF</span>
          </button>

          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
            title="Fullscreen (F)"
            className={`min-w-[38px] min-h-[38px] rounded-xl border border-white/10 grid place-items-center transition-colors cursor-pointer ${
              isFullscreen ? 'bg-[#1E3A5F] text-white' : 'bg-white/5 hover:bg-white/15 text-slate-200'
            }`}
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onClosePresenterMode}
            className="min-h-[38px] px-3 rounded-xl bg-rose-600/85 hover:bg-rose-600 text-xs font-bold text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Tutup Mode Presenter</span>
            <span className="sm:hidden">Tutup</span>
          </button>
        </div>
      </header>

      {/* ── DISCONNECT RECONNECT BANNER (2-Screen Mode Only) ── */}
      {isTwoScreen && !peerConnected && (
        <div
          role="status"
          className="shrink-0 bg-amber-500/15 border-b border-amber-400/30 px-4 py-2 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-200"
        >
          <div className="flex items-center gap-2">
            <WifiOff className="w-4 h-4 text-amber-300 shrink-0" />
            <span className="font-medium">
              Koneksi ke layar audience terputus - Klik untuk hubungkan ulang
            </span>
          </div>
          <button
            type="button"
            onClick={onReconnectAudience}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[11px] cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Hubungkan Ulang</span>
          </button>
        </div>
      )}

      {/* ── MAIN WORKSPACE: 3 AREAS (Current Slide + Next Slide + Speaker Notes) + THUMBNAILS ── */}
      <main className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 lg:p-5">
        <div className="lg:h-full max-w-[1600px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-3.5 lg:gap-4">
          {/* LEFT 8 COLS: Current Slide (Large Live Preview) + Speaker Notes */}
          <div className="lg:col-span-8 flex flex-col gap-3.5 min-h-0">
            {/* Area 1: Current Slide */}
            <section
              aria-label="Slide Saat Ini"
              className="rounded-2xl border border-white/10 bg-[#0F172A] p-3 flex flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-md bg-[#1E3A5F] text-white font-bold text-[11px]">
                    Sedang Tayang • Slide {safeIndex + 1} / {totalSlides}
                  </span>
                  {currentSlide?.tag && (
                    <span className="text-slate-400 truncate max-w-[260px] hidden sm:inline">
                      {currentSlide.tag}
                    </span>
                  )}
                </div>
                {isBlank && (
                  <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 font-bold text-[10.5px]">
                    Layar Audience: {blankColor === 'white' ? 'Putih (W)' : 'Hitam (B)'}
                  </span>
                )}
              </div>

              <div className="relative w-full aspect-video rounded-xl overflow-hidden border border-white/15 bg-black shadow-2xl">
                {currentSlide && (
                  <SlideRenderer
                    slide={currentSlide}
                    slideIndex={safeIndex}
                    totalSlides={totalSlides}
                    replayKey={replayKey}
                    renderOwnBackground
                  />
                )}
                {isBlank && (
                  <div
                    className={`absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 ${
                      blankColor === 'white'
                        ? 'bg-white/95 text-slate-900'
                        : 'bg-black/90 text-white'
                    }`}
                  >
                    <MonitorOff className="w-8 h-8 opacity-75" />
                    <span className="text-sm font-bold">
                      Layar Audience Dikosongkan ({blankColor === 'white' ? 'Putih' : 'Hitam'})
                    </span>
                    <button
                      type="button"
                      onClick={() => onToggleBlank(blankColor)}
                      className="mt-1 px-3 py-1.5 rounded-lg bg-[#1E3A5F] text-white text-xs font-semibold cursor-pointer"
                    >
                      Tampilkan Slide Kembali
                    </button>
                  </div>
                )}
              </div>
            </section>

            {/* Area 3: Speaker Notes (Large Readable Font, Scrollable) */}
            <section
              aria-label="Catatan Pembicara"
              className="lg:flex-1 min-h-[150px] rounded-2xl border border-white/10 bg-[#0F172A] p-4 flex flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2 shrink-0">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                  <StickyNote className="w-4 h-4" />
                  <span>Catatan Pembicara — Slide {safeIndex + 1}</span>
                </div>
                {currentSlide?.duration && (
                  <span className="text-[11px] font-mono text-slate-400">
                    Target durasi: {currentSlide.duration} detik
                  </span>
                )}
              </div>

              <div className="flex-1 overflow-y-auto pr-1 select-text">
                {currentSlide?.speakerNotes?.trim() ? (
                  <p className="text-sm sm:text-base lg:text-[17px] text-slate-100 leading-[1.7] whitespace-pre-line">
                    {currentSlide.speakerNotes}
                  </p>
                ) : (
                  <div className="h-full min-h-[84px] flex items-center justify-center rounded-xl border border-dashed border-white/10 bg-white/[0.02] px-4 py-5 text-center">
                    <p className="text-xs sm:text-sm text-slate-400 italic">
                      Tidak ada catatan untuk slide ini
                    </p>
                  </div>
                )}
              </div>
            </section>
          </div>

          {/* RIGHT 4 COLS: Next Slide Preview + Thumbnail Grid */}
          <div className="lg:col-span-4 flex flex-col gap-3.5 min-h-0">
            {/* Area 2: Next Slide Preview */}
            <section
              aria-label="Slide Berikutnya"
              className="shrink-0 rounded-2xl border border-white/10 bg-[#0F172A] p-3 space-y-2"
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-200">
                  {nextSlide ? `Berikutnya: Slide ${safeIndex + 2}` : 'Akhir Presentasi'}
                </span>
                {nextSlide?.tag && (
                  <span className="text-[11px] text-slate-400 truncate max-w-[160px]">
                    {nextSlide.tag}
                  </span>
                )}
              </div>

              {nextSlide ? (
                <button
                  type="button"
                  onClick={onNext}
                  title="Klik untuk lanjut ke slide berikutnya"
                  className="w-full aspect-video rounded-xl overflow-hidden border border-white/15 hover:border-sky-400/60 transition-colors cursor-pointer block text-left"
                >
                  <SlideRenderer
                    slide={nextSlide}
                    slideIndex={safeIndex + 1}
                    totalSlides={totalSlides}
                    thumbnail
                    renderOwnBackground
                  />
                </button>
              ) : (
                <div className="w-full aspect-video rounded-xl border border-dashed border-white/15 bg-slate-950/60 flex flex-col items-center justify-center text-center p-4 gap-1.5">
                  <span className="text-xs font-bold text-slate-300">Slide Terakhir</span>
                  <span className="text-[11px] text-slate-400">
                    Tidak ada slide berikutnya. Anda dapat menutup presentasi atau memulai ulang.
                  </span>
                </div>
              )}
            </section>

            {/* Thumbnail Navigation Grid */}
            <section
              aria-label="Daftar Thumbnail Slide"
              className="lg:flex-1 min-h-[220px] max-h-[340px] lg:max-h-none rounded-2xl border border-white/10 bg-[#0F172A] p-3 flex flex-col gap-2 overflow-hidden"
            >
              <div className="flex items-center justify-between text-xs shrink-0">
                <span className="font-bold text-slate-200">Daftar Slide ({totalSlides})</span>
                <span className="text-[11px] text-slate-400">Klik untuk lompat</span>
              </div>

              <div className="flex-1 overflow-y-auto pr-1 grid grid-cols-2 gap-2 content-start">
                {slides.map((sl, idx) => {
                  const active = idx === safeIndex;
                  return (
                    <button
                      key={sl.id || idx}
                      type="button"
                      onClick={() => onGotoSlide(idx)}
                      className={`group rounded-xl overflow-hidden text-left transition-all cursor-pointer ${
                        active
                          ? 'ring-2 ring-sky-400 shadow-[0_0_16px_rgba(30,58,95,0.85)]'
                          : 'ring-1 ring-white/10 hover:ring-white/35'
                      }`}
                    >
                      <div className="aspect-video w-full overflow-hidden bg-slate-950">
                        <SlideRenderer
                          slide={sl}
                          slideIndex={idx}
                          totalSlides={totalSlides}
                          thumbnail
                          renderOwnBackground
                        />
                      </div>
                      <div
                        className={`px-2 py-1.5 flex items-center justify-between gap-1 text-[10.5px] font-semibold ${
                          active
                            ? 'bg-[#1E3A5F] text-white'
                            : 'bg-slate-950 text-slate-300 group-hover:bg-slate-800'
                        }`}
                      >
                        <span className="truncate">{sl.tag || sl.title || `Slide ${idx + 1}`}</span>
                        <span className="font-mono shrink-0">#{idx + 1}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      </main>

      {/* ── BOTTOM PRESENTER CONTROL BAR + PROGRESS ── */}
      <footer className="shrink-0 bg-[#0F172A] border-t border-white/10">
        {/* Progress Track */}
        <div className="h-1 w-full bg-white/10">
          <div
            className="h-full bg-gradient-to-r from-[#1E3A5F] via-sky-400 to-emerald-400 transition-all duration-200"
            style={{ width: `${progressPct}%` }}
          />
        </div>

        <div className="px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
          {/* Primary Big Prev / Next Controls */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safeIndex === 0}
              onClick={onPrev}
              aria-label="Slide sebelumnya"
              className="min-h-[44px] px-4 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-35 text-xs sm:text-sm font-bold text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-5 h-5" />
              <span>Prev</span>
            </button>

            <span className="px-2.5 font-mono text-xs sm:text-sm font-bold text-slate-100 tabular-nums">
              Slide {safeIndex + 1} / {totalSlides}
            </span>

            <button
              type="button"
              disabled={safeIndex >= totalSlides - 1}
              onClick={onNext}
              aria-label="Slide berikutnya"
              className="min-h-[44px] px-5 rounded-xl bg-[#1E3A5F] hover:bg-[#274C7C] disabled:opacity-35 text-xs sm:text-sm font-bold text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer shadow-sm"
            >
              <span>Next</span>
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>

          {/* Secondary Presenter Utilities */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onRestart}
              title="Mulai Ulang dari Slide 1 (R)"
              className="min-h-[40px] px-3 rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Restart</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleBlank('black')}
              title="Layar Hitam di Audience (B)"
              className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                isBlank && blankColor === 'black'
                  ? 'bg-[#1E3A5F] border-sky-400/50 text-amber-300'
                  : 'bg-white/5 hover:bg-white/15 border-white/10 text-slate-200'
              }`}
            >
              <Square className="w-3.5 h-3.5 fill-current" />
              <span>Blank (B)</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleBlank('white')}
              title="Layar Putih di Audience (W)"
              className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                isBlank && blankColor === 'white'
                  ? 'bg-white text-slate-900 border-white'
                  : 'bg-white/5 hover:bg-white/15 border-white/10 text-slate-200'
              }`}
            >
              <Square className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Putih (W)</span>
            </button>

            {totalSlides > 1 && (
              <button
                type="button"
                onClick={onTogglePlay}
                title="Autoplay (P)"
                className={`min-h-[40px] px-3 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  isPlaying
                    ? 'bg-[#1E3A5F] border-sky-400/50 text-amber-300'
                    : 'bg-white/5 hover:bg-white/15 border-white/10 text-slate-200'
                }`}
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span className="hidden md:inline">{isPlaying ? 'Jeda Auto' : 'Autoplay'}</span>
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
};

export default PresenterDashboardView;
