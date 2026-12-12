import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useParams, useNavigate, useSearchParams, Link } from 'react-router-dom';
import { motion, AnimatePresence, useReducedMotion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  LayoutGrid,
  RotateCcw,
  Maximize2,
  Minimize2,
  X,
  StickyNote,
  Timer,
  EyeOff,
  Presentation,
  Plus,
  ArrowLeft,
  Keyboard,
  FileDown,
  Monitor,
  Copy,
  Check,
  ExternalLink,
  AlertTriangle,
  Columns2,
} from 'lucide-react';
import { useSantriProjects } from './useSantriProjects';
import { SlideRenderer, getSlideBackdrop } from './components/SlideRenderer';
import { ExportPdfModal } from './components/ExportPdfModal';
import { PresenterDashboardView } from './components/PresenterDashboardView';
import { usePresentationSync, type SyncWindowRole } from './usePresentationSync';
import type { PresentationSlide, SlideLayout } from './projectPresentationTypes';

export const SantriProjectPresentationPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const prefersReducedMotion = useReducedMotion();

  const { projects, loading, saveProjectSlides } = useSantriProjects();
  const project = projects.find((p) => p.id === id) || null;
  const slides = project?.slides || [];
  const totalSlides = slides.length;

  const rawView = searchParams.get('view');
  const viewRole: SyncWindowRole =
    rawView === 'audience'
      ? 'audience'
      : rawView === 'presenter'
      ? 'presenter'
      : rawView === 'split'
      ? 'split'
      : 'single';

  const isAudience = viewRole === 'audience';
  const isPresenter = viewRole === 'presenter';
  const isSplit = viewRole === 'split';
  const isPresenterDashboard = isPresenter || isSplit;

  // Audience popup window reference (kept in Presenter tab)
  const audienceWinRef = useRef<Window | null>(null);

  // Realtime 2-screen sync (BroadcastChannel + localStorage fallback + persisted refresh state)
  const handleRemoteEndOrClose = useCallback(() => {
    if (viewRole === 'audience') {
      // Auto-recover to single presentation mode (never stuck blank)
      setSearchParams({}, { replace: true });
    }
  }, [viewRole, setSearchParams]);

  const sync = usePresentationSync({
    projectId: project?.id || id || '',
    role: viewRole,
    totalSlides,
    onRemoteEnd: handleRemoteEndOrClose,
    onPresenterClosed: handleRemoteEndOrClose,
  });

  // Presenter UI controls (for Single Presentation Mode)
  const [controlsVisible, setControlsVisible] = useState(true);
  const [hoveringControls, setHoveringControls] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showOverview, setShowOverview] = useState(false);
  const [showNotes, setShowNotes] = useState(false);
  const [showTimer, setShowTimer] = useState(true);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [showShortcutHint, setShowShortcutHint] = useState(false);

  // Export PDF Modal & Popup Blocked Modal
  const [showExportModal, setShowExportModal] = useState(false);
  const [showPopupBlockedModal, setShowPopupBlockedModal] = useState(false);
  const [copiedAudienceUrl, setCopiedAudienceUrl] = useState(false);

  // Empty-state "Buat Slide Pertama" quick composer modal
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newText, setNewText] = useState('');
  const [newLayout, setNewLayout] = useState<SlideLayout>('centered');
  const [newTheme, setNewTheme] = useState<'navy' | 'emerald' | 'light'>('navy');
  const [newNotes, setNewNotes] = useState('');

  // Touch swipe tracking
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const idleTimerRef = useRef<number | null>(null);
  const [bgImgError, setBgImgError] = useState(false);

  const safeIndex = totalSlides > 0 ? Math.min(sync.currentSlide, totalSlides - 1) : 0;
  const currentSlide = totalSlides > 0 ? slides[safeIndex] : null;
  const nextSlide = totalSlides > 1 && safeIndex < totalSlides - 1 ? slides[safeIndex + 1] : null;

  const audienceUrl =
    typeof window !== 'undefined' && project
      ? `${window.location.origin}/santri/project/${encodeURIComponent(project.id)}/presentasi?view=audience`
      : '';

  // Set clear browser window title: `[Nama Project] - Presentasi`
  useEffect(() => {
    if (!project) return;
    const prevTitle = document.title;
    document.title = isPresenter
      ? `${project.title} - Presenter`
      : `${project.title} - Presentasi`;
    return () => {
      document.title = prevTitle;
    };
  }, [project, isPresenter]);

  useEffect(() => {
    setBgImgError(false);
  }, [currentSlide?.id]);

  // Presentation stopwatch timer (Single Mode)
  useEffect(() => {
    if (totalSlides === 0 || showCreateModal || isPresenterDashboard || isAudience) return;
    const t = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [totalSlides, showCreateModal, isPresenterDashboard, isAudience]);

  // Auto-hide controls & cursor after 2.5s of mouse inactivity (Single Mode)
  const bumpActivity = useCallback(() => {
    if (isAudience) return;
    setControlsVisible(true);
    if (idleTimerRef.current !== null) {
      window.clearTimeout(idleTimerRef.current);
    }
    idleTimerRef.current = window.setTimeout(() => {
      if (
        !hoveringControls &&
        !showOverview &&
        !showNotes &&
        !showCreateModal &&
        !showShortcutHint &&
        !showExportModal &&
        !showPopupBlockedModal
      ) {
        setControlsVisible(false);
      }
    }, 2500);
  }, [
    isAudience,
    hoveringControls,
    showOverview,
    showNotes,
    showCreateModal,
    showShortcutHint,
    showExportModal,
    showPopupBlockedModal,
  ]);

  useEffect(() => {
    bumpActivity();
    return () => {
      if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
    };
  }, [bumpActivity]);

  // Keep controls visible when modals/panels open
  useEffect(() => {
    if (
      showOverview ||
      showNotes ||
      showCreateModal ||
      showShortcutHint ||
      showExportModal ||
      showPopupBlockedModal ||
      hoveringControls
    ) {
      setControlsVisible(true);
      if (idleTimerRef.current !== null) window.clearTimeout(idleTimerRef.current);
    } else {
      bumpActivity();
    }
  }, [
    showOverview,
    showNotes,
    showCreateModal,
    showShortcutHint,
    showExportModal,
    showPopupBlockedModal,
    hoveringControls,
    bumpActivity,
  ]);

  // Sync browser Fullscreen API state
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Browser may block fullscreen outside direct gesture; ignore gracefully
    }
  }, []);

  const goToSlide = useCallback(
    (targetIdx: number, manual = true) => {
      if (totalSlides <= 0) return;
      sync.gotoSlide(targetIdx, manual);
      bumpActivity();
    },
    [totalSlides, sync, bumpActivity]
  );

  const goNext = useCallback(
    (manual = true) => {
      if (totalSlides <= 1) return;
      sync.nextSlide(manual);
      bumpActivity();
    },
    [totalSlides, sync, bumpActivity]
  );

  const goPrev = useCallback(
    (manual = true) => {
      if (totalSlides <= 1) return;
      sync.prevSlide(manual);
      bumpActivity();
    },
    [totalSlides, sync, bumpActivity]
  );

  const handleRestart = useCallback(() => {
    setElapsedSec(0);
    sync.clearBlank();
    goToSlide(0, true);
  }, [sync, goToSlide]);

  const handleExit = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      }
    } catch {
      // ignore
    }
    if (isPresenter) {
      sync.notifyClosing();
      sync.endPresentation();
    }
    navigate('/santri/project');
  }, [navigate, isPresenter, sync]);

  // Launch 2-Screen Mode Presenter (Desktop) or Split View (Mobile < 768px)
  const openAudiencePopup = useCallback((): boolean => {
    if (!project || !audienceUrl) return false;
    try {
      const w = window.open(
        audienceUrl,
        `ppjm_audience_${project.id}`,
        'popup=yes,width=1280,height=740,menubar=no,toolbar=no,location=no,status=no'
      );
      if (!w || w.closed || typeof w.closed === 'undefined') {
        return false;
      }
      audienceWinRef.current = w;
      w.focus();
      return true;
    } catch {
      return false;
    }
  }, [project, audienceUrl]);

  const handleLaunchPresenterMode = useCallback(() => {
    if (!project || totalSlides === 0) return;
    // On mobile (<768px), automatically use 1-screen Split Presenter View
    if (window.innerWidth < 768) {
      setSearchParams({ view: 'split' }, { replace: true });
      return;
    }
    const opened = openAudiencePopup();
    if (opened) {
      setShowPopupBlockedModal(false);
      setSearchParams({ view: 'presenter' }, { replace: true });
    } else {
      setShowPopupBlockedModal(true);
    }
  }, [project, totalSlides, openAudiencePopup, setSearchParams]);

  const handleReconnectAudience = useCallback(() => {
    sync.requestSync();
    if (!audienceWinRef.current || audienceWinRef.current.closed) {
      const opened = openAudiencePopup();
      if (!opened) {
        setShowPopupBlockedModal(true);
      }
    } else {
      audienceWinRef.current.focus();
    }
  }, [sync, openAudiencePopup]);

  const handleSwapView = useCallback(() => {
    if (isPresenter) {
      if (audienceWinRef.current && !audienceWinRef.current.closed) {
        try {
          audienceWinRef.current.location.search = '?view=presenter';
          setSearchParams({ view: 'audience' }, { replace: true });
          return;
        } catch {
          // fallback to split view if cross-window navigation is restricted
        }
      }
      setSearchParams({ view: 'split' }, { replace: true });
    } else if (isSplit) {
      const opened = openAudiencePopup();
      if (opened) {
        setSearchParams({ view: 'presenter' }, { replace: true });
      } else {
        setShowPopupBlockedModal(true);
      }
    }
  }, [isPresenter, isSplit, openAudiencePopup, setSearchParams]);

  const handleClosePresenterMode = useCallback(() => {
    if (isPresenter) {
      sync.notifyClosing();
      sync.endPresentation();
    }
    setSearchParams({}, { replace: true });
  }, [isPresenter, sync, setSearchParams]);

  const handleCopyAudienceUrl = async () => {
    if (!audienceUrl) return;
    try {
      await navigator.clipboard.writeText(audienceUrl);
      setCopiedAudienceUrl(true);
      window.setTimeout(() => setCopiedAudienceUrl(false), 2000);
    } catch {
      // ignore
    }
  };

  // Autoplay loop honoring per-slide `duration` (seconds) + prefers-reduced-motion
  // Only drive autoplay timer from Single, Presenter, or Split (Audience follows synced commands)
  useEffect(() => {
    if (
      isAudience ||
      !sync.isPlaying ||
      totalSlides <= 1 ||
      showOverview ||
      showCreateModal ||
      showExportModal ||
      prefersReducedMotion
    ) {
      return;
    }
    const sec = currentSlide?.duration && currentSlide.duration >= 2 ? currentSlide.duration : 6;
    const timer = window.setTimeout(() => {
      if (safeIndex < totalSlides - 1) {
        goNext(false);
      } else {
        sync.setPlaying(false);
      }
    }, sec * 1000);
    return () => window.clearTimeout(timer);
  }, [
    isAudience,
    sync.isPlaying,
    totalSlides,
    safeIndex,
    currentSlide?.duration,
    showOverview,
    showCreateModal,
    showExportModal,
    prefersReducedMotion,
    goNext,
    sync,
  ]);

  // Keyboard shortcuts across Single, Audience, Presenter, and Split modes
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        if (e.key === 'Escape' && showCreateModal) {
          setShowCreateModal(false);
        }
        return;
      }

      if (showExportModal) return;

      bumpActivity();

      if (e.key === 'Escape') {
        e.preventDefault();
        if (showPopupBlockedModal) setShowPopupBlockedModal(false);
        else if (showCreateModal) setShowCreateModal(false);
        else if (showShortcutHint) setShowShortcutHint(false);
        else if (showOverview) setShowOverview(false);
        else if (showNotes) setShowNotes(false);
        else if (sync.isBlank) sync.clearBlank();
        else if (isPresenterDashboard) handleClosePresenterMode();
        else handleExit();
        return;
      }

      if (showCreateModal || showPopupBlockedModal) return;

      if (e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        sync.toggleBlank('black');
        return;
      }
      if (e.key === 'w' || e.key === 'W') {
        e.preventDefault();
        sync.toggleBlank('white');
        return;
      }

      if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        toggleFullscreen();
      } else if ((e.key === 's' || e.key === 'S') && !isAudience && !isPresenterDashboard) {
        e.preventDefault();
        setShowNotes((v) => !v);
      } else if (
        (e.key === 'o' || e.key === 'O' || e.key === 'g' || e.key === 'G') &&
        !isAudience &&
        !isPresenterDashboard
      ) {
        e.preventDefault();
        setShowOverview((v) => !v);
      } else if (e.key === 'p' || e.key === 'P') {
        e.preventDefault();
        if (totalSlides > 1) sync.setPlaying(!sync.isPlaying);
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        handleRestart();
      } else if (!showOverview) {
        if (e.key === 'ArrowRight' || e.key === 'PageDown' || e.key === ' ') {
          e.preventDefault();
          goNext(true);
        } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
          e.preventDefault();
          goPrev(true);
        } else if (e.key === 'Home') {
          e.preventDefault();
          goToSlide(0, true);
        } else if (e.key === 'End') {
          e.preventDefault();
          goToSlide(totalSlides - 1, true);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    bumpActivity,
    showExportModal,
    showPopupBlockedModal,
    showCreateModal,
    showShortcutHint,
    showOverview,
    showNotes,
    isAudience,
    isPresenterDashboard,
    sync,
    handleClosePresenterMode,
    handleExit,
    toggleFullscreen,
    handleRestart,
    goNext,
    goPrev,
    goToSlide,
    totalSlides,
  ]);

  const handleStageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (showOverview || showCreateModal || showExportModal || showPopupBlockedModal || totalSlides <= 1) {
      return;
    }
    const target = e.target as HTMLElement;
    if (target.closest('button, a, video, iframe, input, textarea, select, pre')) return;

    const rect = e.currentTarget.getBoundingClientRect();
    const clickXRatio = (e.clientX - rect.left) / rect.width;
    if (clickXRatio <= 0.35) {
      goPrev(true);
    } else {
      goNext(true);
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    bumpActivity();
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!touchStartRef.current || showOverview || totalSlides <= 1) return;
    const t = e.changedTouches[0];
    const dx = touchStartRef.current.x - t.clientX;
    const dy = touchStartRef.current.y - t.clientY;
    touchStartRef.current = null;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy)) {
      if (dx > 0) goNext(true);
      else goPrev(true);
    }
  };

  const handleCreateFirstSlide = (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !newTitle.trim()) return;

    const bgMap = {
      navy: {
        background: {
          type: 'gradient' as const,
          gradient: 'linear-gradient(135deg, #0D223A 0%, #1E3A5F 55%, #115E59 100%)',
        },
        textColor: '#FFFFFF',
        mutedColor: 'rgba(226, 232, 240, 0.88)',
        accentColor: '#F0C24B',
      },
      emerald: {
        background: {
          type: 'gradient' as const,
          gradient: 'linear-gradient(135deg, #0B3D39 0%, #115E59 60%, #15803D 100%)',
        },
        textColor: '#FFFFFF',
        mutedColor: 'rgba(226, 232, 240, 0.9)',
        accentColor: '#F0C24B',
      },
      light: {
        background: {
          type: 'solid' as const,
          color: '#FAF8F5',
        },
        textColor: '#0F172A',
        mutedColor: '#475569',
        accentColor: '#1E3A5F',
      },
    };
    const chosen = bgMap[newTheme];

    const lines = newText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    const createdSlide: PresentationSlide = {
      id: `${project.id}-custom-${Date.now()}`,
      tag: `Slide 0${slides.length + 1} • Karya Santri`,
      layout: newLayout,
      background: chosen.background,
      style: {
        textColor: chosen.textColor,
        mutedColor: chosen.mutedColor,
        accentColor: chosen.accentColor,
        alignment: newLayout === 'centered' ? 'center' : 'left',
      },
      transition: 'fade-scale',
      duration: 7,
      speakerNotes: newNotes.trim() || 'Sampaikan poin utama slide ini dengan jelas dan tenang.',
      blocks: [
        {
          id: `b-h-${Date.now()}`,
          type: 'heading',
          level: 1,
          content: newTitle.trim(),
          column: newLayout === 'image-right' ? 'left' : 'full',
          animation: { type: 'slide-up', delay: 0.05, duration: 0.38 },
        },
        ...(lines.length > 1
          ? [
              {
                id: `b-list-${Date.now()}`,
                type: 'list' as const,
                items: lines,
                column: (newLayout === 'image-right' ? 'left' : 'full') as 'left' | 'full',
                animation: { type: 'slide-up' as const, delay: 0.16, duration: 0.38, stagger: 0.07 },
              },
            ]
          : lines.length === 1
          ? [
              {
                id: `b-txt-${Date.now()}`,
                type: 'text' as const,
                content: lines[0],
                column: (newLayout === 'image-right' ? 'left' : 'full') as 'left' | 'full',
                animation: { type: 'fade' as const, delay: 0.16, duration: 0.36 },
              },
            ]
          : []),
        ...(newLayout === 'image-right' && project.thumbnail
          ? [
              {
                id: `b-img-${Date.now()}`,
                type: 'image' as const,
                url: project.thumbnail,
                alt: project.title,
                objectFit: 'contain' as const,
                column: 'right' as const,
                animation: { type: 'zoom' as const, delay: 0.18, duration: 0.4 },
              },
            ]
          : []),
      ],
    };

    const nextSlides = [...slides, createdSlide];
    saveProjectSlides(project.id, nextSlides);
    setShowCreateModal(false);
    setNewTitle('');
    setNewText('');
    setNewNotes('');
    sync.gotoSlide(nextSlides.length - 1, true);
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Popup Blocked Modal (Reusable across Single & Presenter modes)
  const popupBlockedModal = showPopupBlockedModal && (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Popup Diblokir Browser"
      onClick={(e) => {
        e.stopPropagation();
        setShowPopupBlockedModal(false);
      }}
      className="fixed inset-0 z-[75] bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-2xl border border-white/15 bg-slate-900 text-white p-5 sm:p-6 space-y-4 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 border border-amber-400/30 text-amber-300 grid place-items-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm sm:text-base font-bold">Jendela Audience Diblokir</h2>
              <p className="text-[11px] text-slate-400">Mode Presenter 2 Layar</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowPopupBlockedModal(false)}
            aria-label="Tutup peringatan popup"
            className="w-8 h-8 rounded-lg grid place-items-center text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
          Izinkan popup untuk situs ini, lalu coba lagi. Atau buka tautan layar Audience secara manual di jendela/proyektor kedua.
        </p>

        {/* Manual Audience Link Box */}
        <div className="rounded-xl border border-white/10 bg-slate-950 p-3 space-y-2">
          <div className="text-[10.5px] font-bold uppercase tracking-wider text-sky-300">
            Tautan Layar Audience (Buka Manual)
          </div>
          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={audienceUrl}
              aria-label="Tautan layar audience"
              onFocus={(e) => e.currentTarget.select()}
              className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-white/10 text-[11px] font-mono text-slate-200 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleCopyAudienceUrl}
              className="min-h-[34px] px-2.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              {copiedAudienceUrl ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Salin</span>
                </>
              )}
            </button>
          </div>
          <div className="flex items-center gap-2 pt-0.5">
            <a
              href={audienceUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                setShowPopupBlockedModal(false);
                setSearchParams({ view: 'presenter' }, { replace: true });
              }}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-300 hover:underline"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Buka Manual di Tab Baru &amp; Masuk Dashboard Presenter</span>
            </a>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              setShowPopupBlockedModal(false);
              setSearchParams({ view: 'split' }, { replace: true });
            }}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Columns2 className="w-3.5 h-3.5 text-sky-300" />
            <span>Presenter 1 Layar (Split)</span>
          </button>

          <button
            type="button"
            onClick={handleLaunchPresenterMode}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1E3A5F] hover:bg-[#274C7C] text-xs font-bold text-white cursor-pointer"
          >
            Coba Lagi
          </button>
        </div>
      </div>
    </div>
  );

  // ── 1. LOADING SKELETON STATE ──
  if (loading && !project) {
    return (
      <div className="h-[100dvh] w-screen bg-[#0B1220] text-white flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-4xl aspect-video rounded-2xl bg-slate-900/90 border border-white/10 p-8 sm:p-12 flex flex-col justify-between animate-pulse">
          <div className="flex items-center justify-between">
            <div className="h-6 w-40 rounded-full bg-white/10" />
            <div className="h-5 w-14 rounded bg-white/10" />
          </div>
          <div className="space-y-4 max-w-xl">
            <div className="h-10 w-3/4 rounded-lg bg-white/15" />
            <div className="h-4 w-full rounded bg-white/10" />
            <div className="h-4 w-5/6 rounded bg-white/10" />
          </div>
          <div className="h-2 w-1/3 rounded-full bg-[#1E3A5F]" />
        </div>
        <p className="mt-4 text-xs text-slate-400 font-medium">
          Memuat slide presentasi proyek...
        </p>
      </div>
    );
  }

  // ── 2. PROJECT NOT FOUND STATE ──
  if (!project) {
    return (
      <div className="h-[100dvh] w-screen bg-[#0B1220] text-white flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-white/10 bg-slate-900/90 p-7 text-center space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-[#1E3A5F]/40 border border-sky-400/20 text-sky-300 grid place-items-center mx-auto">
            <Presentation className="w-7 h-7" />
          </div>
          <h1 className="text-lg font-bold">Project Tidak Ditemukan</h1>
          <p className="text-xs sm:text-sm text-slate-400">
            Data proyek dengan ID tersebut tidak ditemukan atau sudah dipindahkan.
          </p>
          <Link
            to="/santri/project"
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#1E3A5F] hover:bg-[#264B7A] px-5 py-2.5 text-xs font-bold text-white transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Daftar Project</span>
          </Link>
        </div>
      </div>
    );
  }

  // ── 3. EMPTY STATE (PROJECT HAS 0 SLIDES) ──
  if (totalSlides === 0 || !currentSlide) {
    return (
      <div className="h-[100dvh] w-screen bg-gradient-to-br from-[#0B1220] via-[#10233B] to-[#0B1726] text-white flex flex-col items-center justify-center p-6">
        <div className="max-w-lg w-full rounded-2xl border border-white/10 bg-slate-900/80 backdrop-blur-md p-7 sm:p-9 text-center space-y-5 shadow-2xl">
          <div className="w-16 h-16 rounded-2xl bg-[#1E3A5F] border border-sky-300/25 text-amber-300 grid place-items-center mx-auto shadow-lg">
            <Presentation className="w-8 h-8" />
          </div>
          <div className="space-y-1.5">
            <span className="inline-block px-3 py-0.5 rounded-full bg-white/10 text-[11px] font-semibold text-sky-200">
              {project.category}
            </span>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">{project.title}</h1>
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed pt-1">
              Project ini belum memiliki slide presentasi. Buat slide pertama Anda sekarang agar langsung siap dipresentasikan di kelas.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => {
                setNewTitle(project.title);
                setNewText(project.summary);
                setShowCreateModal(true);
              }}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E3A5F] hover:bg-[#274C7C] border border-sky-400/30 px-5 py-2.5 text-sm font-bold text-white transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4 text-amber-300" />
              <span>Buat Slide Pertama</span>
            </button>

            <button
              type="button"
              onClick={handleExit}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-white/5 hover:bg-white/10 px-5 py-2.5 text-sm font-semibold text-slate-200 transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Kembali ke Daftar Project</span>
            </button>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-center gap-2 border-t border-white/10">
            <button
              type="button"
              disabled
              title="Buat slide dulu untuk export"
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-white/10 bg-white/5 text-xs font-semibold text-slate-400 opacity-50 cursor-not-allowed inline-flex items-center gap-1.5"
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>Export PDF</span>
            </button>
            <button
              type="button"
              disabled
              title="Buat slide dulu untuk mode presenter"
              className="min-h-[38px] px-3.5 py-1.5 rounded-lg border border-white/10 bg-white/5 text-xs font-semibold text-slate-400 opacity-50 cursor-not-allowed inline-flex items-center gap-1.5"
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>Mode Presenter (2 Layar)</span>
            </button>
          </div>
        </div>

        {/* Create First Slide Modal */}
        {showCreateModal && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Buat Slide Pertama"
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-slate-900 text-white p-5 sm:p-6 space-y-4 shadow-2xl">
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h2 className="text-base font-bold">Buat Slide Pertama</h2>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  aria-label="Tutup form buat slide"
                  className="w-9 h-9 rounded-lg grid place-items-center text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleCreateFirstSlide} className="space-y-3.5 text-left">
                <div>
                  <label
                    htmlFor="first-slide-title"
                    className="block text-xs font-semibold text-slate-300 mb-1"
                  >
                    Judul Slide
                  </label>
                  <input
                    id="first-slide-title"
                    type="text"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-white/15 bg-slate-950 text-sm text-white focus:outline-none focus:border-sky-400"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="first-slide-layout"
                      className="block text-xs font-semibold text-slate-300 mb-1"
                    >
                      Layout Slide
                    </label>
                    <select
                      id="first-slide-layout"
                      value={newLayout}
                      onChange={(e) => setNewLayout(e.target.value as SlideLayout)}
                      className="w-full px-3 py-2.5 rounded-lg border border-white/15 bg-slate-950 text-xs text-white focus:outline-none focus:border-sky-400"
                    >
                      <option value="centered">Tengah (Centered)</option>
                      <option value="image-right">Teks Kiri + Gambar Kanan</option>
                      <option value="single">1 Kolom Rapi</option>
                    </select>
                  </div>
                  <div>
                    <label
                      htmlFor="first-slide-theme"
                      className="block text-xs font-semibold text-slate-300 mb-1"
                    >
                      Tema Latar
                    </label>
                    <select
                      id="first-slide-theme"
                      value={newTheme}
                      onChange={(e) => setNewTheme(e.target.value as 'navy' | 'emerald' | 'light')}
                      className="w-full px-3 py-2.5 rounded-lg border border-white/15 bg-slate-950 text-xs text-white focus:outline-none focus:border-sky-400"
                    >
                      <option value="navy">Navy Blue Profesional</option>
                      <option value="emerald">Emerald Pesantren</option>
                      <option value="light">Kertas Krem Terang</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="first-slide-body"
                    className="block text-xs font-semibold text-slate-300 mb-1"
                  >
                    Isi / Poin Utama (1 baris = 1 poin)
                  </label>
                  <textarea
                    id="first-slide-body"
                    rows={3}
                    value={newText}
                    onChange={(e) => setNewText(e.target.value)}
                    placeholder="Tuliskan deskripsi singkat atau daftar poin utama proyek..."
                    className="w-full px-3.5 py-2.5 rounded-lg border border-white/15 bg-slate-950 text-xs text-white focus:outline-none focus:border-sky-400"
                  />
                </div>

                <div>
                  <label
                    htmlFor="first-slide-notes"
                    className="block text-xs font-semibold text-slate-300 mb-1"
                  >
                    Catatan Pembicara (Opsional)
                  </label>
                  <input
                    id="first-slide-notes"
                    type="text"
                    value={newNotes}
                    onChange={(e) => setNewNotes(e.target.value)}
                    placeholder="Pengingat pembukaan atau poin penting untuk presenter..."
                    className="w-full px-3.5 py-2 rounded-lg border border-white/15 bg-slate-950 text-xs text-white focus:outline-none focus:border-sky-400"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowCreateModal(false)}
                    className="min-h-[40px] px-4 py-2 rounded-lg border border-white/15 text-xs font-semibold text-slate-300 hover:bg-white/10 cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="min-h-[40px] px-5 py-2 rounded-lg bg-[#1E3A5F] hover:bg-[#274C7C] text-xs font-bold text-white cursor-pointer"
                  >
                    Simpan &amp; Presentasikan
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ── 4. PRESENTER DASHBOARD VIEW (?view=presenter or ?view=split) ──
  if (isPresenterDashboard) {
    return (
      <>
        <PresenterDashboardView
          project={project}
          viewMode={isPresenter ? 'presenter' : 'split'}
          currentIndex={safeIndex}
          replayKey={sync.replayKey}
          isBlank={sync.isBlank}
          blankColor={sync.blankColor}
          isPlaying={sync.isPlaying}
          peerConnected={sync.peerConnected}
          isFullscreen={isFullscreen}
          onNext={() => goNext(true)}
          onPrev={() => goPrev(true)}
          onGotoSlide={(idx) => goToSlide(idx, true)}
          onRestart={handleRestart}
          onToggleBlank={(color) => sync.toggleBlank(color)}
          onTogglePlay={() => sync.setPlaying(!sync.isPlaying)}
          onToggleFullscreen={toggleFullscreen}
          onSwapView={handleSwapView}
          onReconnectAudience={handleReconnectAudience}
          onOpenExportPdf={() => setShowExportModal(true)}
          onClosePresenterMode={handleClosePresenterMode}
        />

        <ExportPdfModal
          project={project}
          currentSlideIndex={safeIndex}
          open={showExportModal}
          onClose={() => setShowExportModal(false)}
        />
        {popupBlockedModal}
      </>
    );
  }

  // ── 5. FULLSCREEN STAGE (SINGLE PRESENTATION MODE & CLEAN AUDIENCE WINDOW) ──
  const backdrop = getSlideBackdrop(currentSlide);
  const progressPct = totalSlides > 0 ? ((safeIndex + 1) / totalSlides) * 100 : 0;

  const slideTransitionType = currentSlide.transition || 'fade-scale';
  const stageVariants = prefersReducedMotion
    ? {
        enter: { opacity: 1, x: 0, scale: 1 },
        center: { opacity: 1, x: 0, scale: 1 },
        exit: { opacity: 1, x: 0, scale: 1 },
      }
    : slideTransitionType === 'slide'
    ? {
        enter: (dir: number) => ({ opacity: 0, x: dir > 0 ? 48 : -48 }),
        center: { opacity: 1, x: 0 },
        exit: (dir: number) => ({ opacity: 0, x: dir > 0 ? -48 : 48 }),
      }
    : slideTransitionType === 'fade'
    ? {
        enter: { opacity: 0 },
        center: { opacity: 1 },
        exit: { opacity: 0 },
      }
    : {
        enter: { opacity: 0, scale: 0.975 },
        center: { opacity: 1, scale: 1 },
        exit: { opacity: 0, scale: 1.015 },
      };

  return (
    <div
      onMouseMove={bumpActivity}
      onClick={handleStageClick}
      onTouchStart={handleTouchStart}
      onTouchEnd={handleTouchEnd}
      style={backdrop.backgroundStyle}
      className={`relative h-[100dvh] w-screen overflow-hidden flex items-center justify-center select-none transition-colors duration-300 ${
        isAudience || !controlsVisible ? 'cursor-none' : 'cursor-default'
      }`}
    >
      {/* Full-Bleed Background Image Layer across ENTIRE Presentation Viewport */}
      {backdrop.bgImageUrl && !bgImgError && (
        <>
          <img
            src={backdrop.bgImageUrl}
            alt=""
            aria-hidden="true"
            onError={() => setBgImgError(true)}
            className={`absolute inset-0 w-full h-full pointer-events-none ${
              backdrop.bgImageSize === 'contain' ? 'object-contain' : 'object-cover'
            }`}
          />
          {backdrop.overlayStyle && (
            <div
              aria-hidden="true"
              style={{ background: backdrop.overlayStyle }}
              className="absolute inset-0 pointer-events-none"
            />
          )}
        </>
      )}

      {/* Blank Screen Overlay (Black `B` / White `W`) */}
      {sync.isBlank && (
        <div
          aria-label={sync.blankColor === 'white' ? 'Layar putih aktif' : 'Layar hitam aktif'}
          className={`fixed inset-0 z-50 transition-opacity duration-200 ${
            sync.blankColor === 'white' ? 'bg-white' : 'bg-black'
          }`}
        />
      )}

      {/* Subtle Top Floating Title Bar (Hidden completely in Audience mode) */}
      {!isAudience && (
        <div
          onMouseEnter={() => setHoveringControls(true)}
          onMouseLeave={() => setHoveringControls(false)}
          onClick={(e) => e.stopPropagation()}
          className={`fixed top-3 inset-x-3 sm:top-4 sm:inset-x-5 z-30 flex items-center justify-between gap-3 pointer-events-none transition-opacity duration-200 ${
            controlsVisible ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <div className="pointer-events-auto inline-flex items-center gap-2.5 max-w-[70%] rounded-full bg-slate-950/75 backdrop-blur-md border border-white/15 px-3.5 py-1.5 text-white shadow-lg">
            <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
            <span className="text-xs font-semibold truncate">{project.title}</span>
          </div>

          <div className="pointer-events-auto flex items-center gap-1.5">
            {showTimer && (
              <button
                type="button"
                onClick={() => setShowTimer(false)}
                title="Klik untuk menyembunyikan timer"
                className="min-h-[40px] px-3 rounded-full bg-slate-950/75 backdrop-blur-md border border-white/15 text-xs font-mono font-bold text-white inline-flex items-center gap-1.5 hover:bg-slate-900 cursor-pointer"
              >
                <Timer className="w-3.5 h-3.5 text-amber-300" />
                <span>{formatTimer(elapsedSec)}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowShortcutHint((v) => !v)}
              aria-label="Pintasan keyboard"
              title="Pintasan keyboard"
              className="hidden sm:grid w-10 h-10 rounded-full bg-slate-950/75 backdrop-blur-md border border-white/15 text-slate-200 hover:text-white hover:bg-[#1E3A5F] place-items-center transition-colors cursor-pointer"
            >
              <Keyboard className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleExit}
              aria-label="Keluar dari presentasi (Esc)"
              title="Keluar (Esc)"
              className="min-w-[40px] min-h-[40px] px-3 rounded-full bg-slate-950/75 backdrop-blur-md border border-white/15 text-slate-200 hover:text-white hover:bg-rose-600/90 inline-flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
              <span className="hidden sm:inline">Keluar</span>
            </button>
          </div>
        </div>
      )}

      {/* Centered 16:9 Presentation Stage (Clean Letterbox, Zero Overflow) */}
      <main
        aria-live="polite"
        className={`relative z-10 w-full flex items-center justify-center transition-all duration-200 ${
          isAudience
            ? 'p-2 sm:p-4'
            : showNotes
            ? 'pb-36 sm:pb-40 pt-10 sm:pt-12 px-2 sm:px-6'
            : 'pb-14 sm:pb-16 pt-10 sm:pt-12 px-2 sm:px-6'
        }`}
      >
        <div
          className={`relative w-full max-w-[1280px] aspect-[16/9] flex items-center justify-center overflow-hidden ${
            isAudience ? 'max-h-[96dvh]' : 'max-h-[calc(100dvh-110px)]'
          }`}
          style={{
            minHeight: isAudience ? 'min(82dvh, 520px)' : 'min(70dvh, 460px)',
          }}
        >
          <AnimatePresence mode="wait" custom={sync.direction} initial={false}>
            <motion.div
              key={`${currentSlide.id}-${safeIndex}`}
              custom={sync.direction}
              variants={stageVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{
                duration: prefersReducedMotion ? 0 : 0.35,
                ease: [0.22, 1, 0.36, 1],
              }}
              className="w-full h-full"
            >
              <SlideRenderer
                slide={currentSlide}
                slideIndex={safeIndex}
                totalSlides={totalSlides}
                replayKey={sync.replayKey}
                renderOwnBackground={false}
              />
            </motion.div>
          </AnimatePresence>
        </div>
      </main>

      {/* Presenter-Only Speaker Notes Drawer (Hidden in Audience mode) */}
      {!isAudience && (
        <AnimatePresence>
          {showNotes && (
            <motion.aside
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 24 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
              onClick={(e) => e.stopPropagation()}
              onMouseEnter={() => setHoveringControls(true)}
              onMouseLeave={() => setHoveringControls(false)}
              aria-label="Catatan Pembicara (Mode Presenter)"
              className="fixed bottom-[76px] sm:bottom-[82px] left-1/2 -translate-x-1/2 z-30 w-[calc(100vw-1.5rem)] max-w-3xl rounded-2xl bg-slate-950/90 backdrop-blur-xl border border-white/15 px-4 sm:px-5 py-3.5 text-white shadow-2xl"
            >
              <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-white/10">
                <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                  <StickyNote className="w-3.5 h-3.5" />
                  <span>Speaker Notes — Slide {safeIndex + 1}</span>
                </div>
                <div className="flex items-center gap-3">
                  {nextSlide && (
                    <span className="hidden sm:inline text-[11px] text-slate-400 truncate max-w-[260px]">
                      Berikutnya: {nextSlide.tag || nextSlide.title || `Slide ${safeIndex + 2}`}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowNotes(false)}
                    aria-label="Tutup speaker notes"
                    className="text-slate-400 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <p className="text-xs sm:text-sm text-slate-200 leading-relaxed max-h-24 overflow-y-auto">
                {currentSlide.speakerNotes ||
                  'Tidak ada catatan untuk slide ini.'}
              </p>
            </motion.aside>
          )}
        </AnimatePresence>
      )}

      {/* Bottom Minimal Presenter Controls Bar (Hidden completely in Audience mode) */}
      {!isAudience && (
        <div
          onMouseEnter={() => setHoveringControls(true)}
          onMouseLeave={() => setHoveringControls(false)}
          onClick={(e) => e.stopPropagation()}
          className={`fixed bottom-3 sm:bottom-4 left-1/2 -translate-x-1/2 z-30 max-w-[calc(100vw-1rem)] transition-all duration-200 ${
            controlsVisible
              ? 'opacity-100 translate-y-0'
              : 'opacity-0 translate-y-3 pointer-events-none'
          }`}
        >
          <div className="flex items-center gap-1 sm:gap-1.5 rounded-2xl bg-slate-950/85 backdrop-blur-xl border border-white/15 px-2 sm:px-2.5 py-1.5 text-white shadow-2xl overflow-x-auto">
            {/* Prev */}
            <button
              type="button"
              onClick={() => goPrev(true)}
              disabled={safeIndex === 0}
              aria-label="Slide sebelumnya"
              title="Sebelumnya (←)"
              className="min-w-[42px] min-h-[42px] sm:min-w-[40px] sm:min-h-[40px] rounded-xl grid place-items-center text-white hover:bg-white/15 disabled:opacity-35 disabled:hover:bg-transparent transition-colors cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>

            {/* Slide Number Indicator */}
            <span className="px-2 sm:px-2.5 text-xs sm:text-sm font-mono font-bold text-slate-100 whitespace-nowrap shrink-0">
              {safeIndex + 1} / {totalSlides}
            </span>

            {/* Next */}
            <button
              type="button"
              onClick={() => goNext(true)}
              disabled={safeIndex >= totalSlides - 1}
              aria-label="Slide berikutnya"
              title="Berikutnya (→ / Space)"
              className="min-w-[42px] min-h-[42px] sm:min-w-[40px] sm:min-h-[40px] rounded-xl grid place-items-center bg-[#1E3A5F] hover:bg-[#274C7C] text-white disabled:opacity-35 disabled:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              <ChevronRight className="w-5 h-5" />
            </button>

            <span className="w-px h-6 bg-white/15 mx-0.5 shrink-0" aria-hidden="true" />

            {/* Autoplay Play/Pause */}
            {totalSlides > 1 && (
              <button
                type="button"
                onClick={() => sync.setPlaying(!sync.isPlaying)}
                aria-label={sync.isPlaying ? 'Jeda autoplay' : 'Mulai autoplay'}
                title={
                  sync.isPlaying
                    ? 'Jeda Autoplay (P)'
                    : `Autoplay (${currentSlide.duration || 6}d/slide) (P)`
                }
                className={`min-w-[42px] min-h-[42px] sm:min-w-[40px] sm:min-h-[40px] px-2.5 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                  sync.isPlaying
                    ? 'bg-[#1E3A5F] text-amber-300 border border-sky-400/30'
                    : 'text-slate-200 hover:bg-white/15'
                }`}
              >
                {sync.isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span className="hidden xl:inline">{sync.isPlaying ? 'Jeda' : 'Auto'}</span>
              </button>
            )}

            {/* Overview Mode */}
            <button
              type="button"
              onClick={() => setShowOverview((v) => !v)}
              aria-label="Mode overview semua slide"
              title="Overview Semua Slide (O)"
              className={`min-w-[42px] min-h-[42px] sm:min-w-[40px] sm:min-h-[40px] px-2.5 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                showOverview
                  ? 'bg-[#1E3A5F] text-white border border-sky-400/30'
                  : 'text-slate-200 hover:bg-white/15'
              }`}
            >
              <LayoutGrid className="w-4 h-4" />
              <span className="hidden xl:inline">Overview</span>
            </button>

            {/* Speaker Notes Toggle */}
            <button
              type="button"
              onClick={() => setShowNotes((v) => !v)}
              aria-label="Tampilkan atau sembunyikan catatan pembicara"
              title="Speaker Notes (S)"
              className={`min-w-[42px] min-h-[42px] sm:min-w-[40px] sm:min-h-[40px] px-2.5 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                showNotes
                  ? 'bg-[#1E3A5F] text-amber-300 border border-sky-400/30'
                  : 'text-slate-200 hover:bg-white/15'
              }`}
            >
              <StickyNote className="w-4 h-4" />
              <span className="hidden xl:inline">Notes</span>
            </button>

            {/* Restart */}
            <button
              type="button"
              onClick={handleRestart}
              aria-label="Ulangi dari slide pertama"
              title="Mulai Ulang (R)"
              className="min-w-[42px] min-h-[42px] sm:min-w-[40px] sm:min-h-[40px] rounded-xl grid place-items-center text-slate-200 hover:bg-white/15 transition-colors cursor-pointer shrink-0"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <span className="w-px h-6 bg-white/15 mx-0.5 shrink-0" aria-hidden="true" />

            {/* Export PDF */}
            <button
              type="button"
              disabled={totalSlides === 0}
              onClick={() => setShowExportModal(true)}
              aria-label="Export slide ke PDF"
              title={totalSlides === 0 ? 'Buat slide dulu untuk export' : 'Export PDF'}
              className="min-w-[42px] min-h-[42px] sm:min-w-[40px] sm:min-h-[40px] px-2.5 rounded-xl inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-slate-200 hover:bg-[#1E3A5F] hover:text-white disabled:opacity-40 transition-colors cursor-pointer shrink-0"
            >
              <FileDown className="w-4 h-4 text-amber-300" />
              <span className="hidden md:inline">Export PDF</span>
            </button>

            {/* Mode Presenter (2 Layar) — right beside Export PDF */}
            <button
              type="button"
              disabled={totalSlides === 0}
              onClick={handleLaunchPresenterMode}
              aria-label="Mode Presenter 2 Layar"
              title={
                totalSlides === 0
                  ? 'Buat slide dulu untuk mode presenter'
                  : 'Buka Mode Presenter (2 Layar)'
              }
              className="min-w-[42px] min-h-[42px] sm:min-w-[40px] sm:min-h-[40px] px-2.5 rounded-xl bg-[#1E3A5F] hover:bg-[#274C7C] border border-sky-400/30 inline-flex items-center justify-center gap-1.5 text-xs font-semibold text-white disabled:opacity-40 transition-colors cursor-pointer shrink-0"
            >
              <Monitor className="w-4 h-4 text-sky-300" />
              <span className="hidden md:inline whitespace-nowrap">Mode Presenter (2 Layar)</span>
            </button>

            {/* Timer Toggle */}
            {!showTimer && (
              <button
                type="button"
                onClick={() => setShowTimer(true)}
                aria-label="Tampilkan timer presentasi"
                title="Tampilkan Timer"
                className="min-w-[42px] min-h-[42px] sm:min-w-[40px] sm:min-h-[40px] rounded-xl grid place-items-center text-slate-200 hover:bg-white/15 transition-colors cursor-pointer shrink-0"
              >
                <Timer className="w-4 h-4" />
              </button>
            )}
            {showTimer && (
              <button
                type="button"
                onClick={() => setShowTimer(false)}
                aria-label="Sembunyikan timer presentasi"
                title="Sembunyikan Timer"
                className="hidden sm:grid min-w-[40px] min-h-[40px] rounded-xl place-items-center text-slate-400 hover:text-white hover:bg-white/15 transition-colors cursor-pointer shrink-0"
              >
                <EyeOff className="w-4 h-4" />
              </button>
            )}

            {/* Fullscreen Toggle */}
            <button
              type="button"
              onClick={toggleFullscreen}
              aria-label={isFullscreen ? 'Keluar layar penuh' : 'Layar penuh'}
              title="Fullscreen (F)"
              className={`min-w-[42px] min-h-[42px] sm:min-w-[40px] sm:min-h-[40px] rounded-xl grid place-items-center transition-colors cursor-pointer shrink-0 ${
                isFullscreen
                  ? 'bg-[#1E3A5F] text-white'
                  : 'text-slate-200 hover:bg-white/15'
              }`}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
          </div>
        </div>
      )}

      {/* Ultra-Thin Bottom Progress Bar (Hidden in Audience mode) */}
      {!isAudience && (
        <div aria-hidden="true" className="fixed bottom-0 inset-x-0 z-40 h-1 bg-white/15">
          <div
            className="h-full bg-gradient-to-r from-[#1E3A5F] via-sky-400 to-emerald-400 transition-all duration-300"
            style={{ width: `${progressPct}%` }}
          />
        </div>
      )}

      {/* ── OVERVIEW MODE (Grid Thumbnail Semua Slide, 2 Kolom di Mobile) ── */}
      {!isAudience && (
        <AnimatePresence>
          {showOverview && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: prefersReducedMotion ? 0 : 0.2 }}
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label="Overview Semua Slide"
              className="fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-xl flex flex-col p-4 sm:p-7"
            >
              <div className="flex items-center justify-between gap-3 max-w-6xl w-full mx-auto pb-4 border-b border-white/10">
                <div>
                  <h2 className="text-base sm:text-lg font-bold text-white">
                    Overview Slide ({totalSlides})
                  </h2>
                  <p className="text-xs text-slate-400">
                    Klik thumbnail untuk langsung lompat ke slide tersebut • Tekan Esc untuk kembali
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowOverview(false)}
                  aria-label="Tutup overview"
                  className="min-w-[44px] min-h-[44px] rounded-xl bg-white/10 hover:bg-[#1E3A5F] text-white grid place-items-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto max-w-6xl w-full mx-auto py-5">
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3 sm:gap-4">
                  {slides.map((sl, idx) => {
                    const isActive = idx === safeIndex;
                    return (
                      <button
                        key={sl.id || idx}
                        type="button"
                        onClick={() => {
                          goToSlide(idx, true);
                          setShowOverview(false);
                        }}
                        className={`group rounded-xl overflow-hidden text-left transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                          isActive
                            ? 'ring-2 ring-sky-400 shadow-[0_0_24px_rgba(30,58,95,0.65)] scale-[1.01]'
                            : 'ring-1 ring-white/15 hover:ring-white/40'
                        }`}
                      >
                        <div className="aspect-video w-full overflow-hidden">
                          <SlideRenderer
                            slide={sl}
                            slideIndex={idx}
                            totalSlides={totalSlides}
                            thumbnail
                            renderOwnBackground
                          />
                        </div>
                        <div
                          className={`px-2.5 py-2 flex items-center justify-between gap-2 text-[11px] font-semibold ${
                            isActive
                              ? 'bg-[#1E3A5F] text-white'
                              : 'bg-slate-900 text-slate-300 group-hover:bg-slate-800'
                          }`}
                        >
                          <span className="truncate">
                            {sl.tag || sl.title || `Slide ${idx + 1}`}
                          </span>
                          <span className="font-mono shrink-0">#{idx + 1}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      )}

      {/* Keyboard Shortcuts Cheat Sheet Modal */}
      {!isAudience && showShortcutHint && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            setShowShortcutHint(false);
          }}
          role="dialog"
          aria-modal="true"
          aria-label="Pintasan Keyboard Presentasi"
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl border border-white/15 bg-slate-900 text-white p-5 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <h3 className="text-sm font-bold">Pintasan Keyboard Presenter</h3>
              <button
                type="button"
                onClick={() => setShowShortcutHint(false)}
                aria-label="Tutup pintasan"
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              {[
                ['→ / Space / PageDown', 'Slide berikutnya'],
                ['← / PageUp', 'Slide sebelumnya'],
                ['Home / End', 'Slide pertama / terakhir'],
                ['B / W', 'Layar hitam / putih (Blank)'],
                ['F', 'Toggle layar penuh'],
                ['O / G', 'Overview semua slide'],
                ['S', 'Toggle Speaker Notes'],
                ['P', 'Play / Pause autoplay'],
                ['R', 'Mulai ulang presentasi'],
                ['Esc', 'Tutup panel / keluar'],
              ].map(([k, desc]) => (
                <div key={k} className="flex items-center justify-between gap-2">
                  <kbd className="px-2 py-0.5 rounded bg-white/10 font-mono text-[11px] text-sky-200">
                    {k}
                  </kbd>
                  <span className="text-slate-300">{desc}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Export PDF Modal & Popup Blocked Modal */}
      <ExportPdfModal
        project={project}
        currentSlideIndex={safeIndex}
        open={showExportModal}
        onClose={() => setShowExportModal(false)}
      />
      {popupBlockedModal}
    </div>
  );
};

export default SantriProjectPresentationPage;
