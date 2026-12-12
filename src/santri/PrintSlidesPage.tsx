import React, { useMemo, useEffect } from 'react';
import { useParams, useSearchParams, Link } from 'react-router-dom';
import { Printer, ArrowLeft, Presentation } from 'lucide-react';
import { useSantriProjects } from './useSantriProjects';
import { SlideRenderer } from './components/SlideRenderer';
import { parseSlideRangeInput, sanitizePdfFilename } from './components/ExportPdfModal';

export const PrintSlidesPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const { projects, loading } = useSantriProjects();

  const project = projects.find((p) => p.id === id) || null;
  const totalSlides = project?.slides.length || 0;

  const rangeParam = searchParams.get('range') || '';
  const includeNotes = searchParams.get('notes') === '1';
  const includePageNumbers = searchParams.get('pageNumbers') !== '0';
  const pageSize = searchParams.get('size') === 'a4' ? 'a4' : '16:9';

  const slideIndices = useMemo(() => {
    if (totalSlides === 0) return [];
    if (!rangeParam.trim()) {
      return Array.from({ length: totalSlides }, (_, i) => i);
    }
    const parsed = parseSlideRangeInput(rangeParam, totalSlides);
    return parsed.error ? Array.from({ length: totalSlides }, (_, i) => i) : parsed.indices;
  }, [rangeParam, totalSlides]);

  useEffect(() => {
    if (project) {
      document.title = sanitizePdfFilename(project.title).replace(/\.pdf$/i, '');
    }
  }, [project]);

  if (loading && !project) {
    return (
      <div className="min-h-screen bg-slate-950 text-white grid place-items-center p-6">
        <p className="text-sm text-slate-300">Menyiapkan halaman cetak presentasi...</p>
      </div>
    );
  }

  if (!project || totalSlides === 0) {
    return (
      <div className="min-h-screen bg-slate-950 text-white grid place-items-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-white/10 bg-slate-900 p-7 text-center space-y-4">
          <Presentation className="w-10 h-10 text-amber-300 mx-auto" />
          <h1 className="text-lg font-bold">Slide Tidak Tersedia untuk Dicetak</h1>
          <p className="text-xs text-slate-400">
            Project tidak ditemukan atau belum memiliki slide presentasi.
          </p>
          <Link
            to="/santri/project"
            className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-xl bg-[#1E3A5F] hover:bg-[#274C7C] px-4 py-2 text-xs font-bold text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Daftar Project</span>
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-900 text-white">
      {/* Screen-Only Print Toolbar (Hidden when printing) */}
      <header className="no-print sticky top-0 z-30 bg-slate-950/90 backdrop-blur-md border-b border-white/10 px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            to={`/santri/project/${encodeURIComponent(project.id)}/presentasi`}
            className="min-h-[38px] px-3 py-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali</span>
          </Link>
          <div className="min-w-0">
            <h1 className="text-sm font-bold truncate">{project.title}</h1>
            <p className="text-[11px] text-slate-400">
              Mode Cetak / Simpan PDF • {slideIndices.length} slide •{' '}
              {pageSize === 'a4' ? 'A4 Landscape' : '16:9 Landscape'}
              {includeNotes ? ' • + Catatan Pembicara' : ''}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="min-h-[40px] px-4 py-2 rounded-xl bg-[#1E3A5F] hover:bg-[#274C7C] text-xs font-bold text-white inline-flex items-center gap-2 cursor-pointer"
        >
          <Printer className="w-4 h-4 text-amber-300" />
          <span>Cetak / Simpan PDF (Ctrl+P)</span>
        </button>
      </header>

      {/* Print Slides Stream (1 slide = 1 page, final animation state, exact background colors) */}
      <main className="mx-auto max-w-[1280px] p-4 sm:p-8 space-y-8 print:p-0 print:space-y-0 print:max-w-none">
        {slideIndices.map((idx) => {
          const slide = project.slides[idx];
          return (
            <section
              key={slide.id || idx}
              aria-label={`Slide ${idx + 1}`}
              className="print-slide-page rounded-2xl overflow-hidden shadow-2xl border border-white/10 print:rounded-none print:shadow-none print:border-0 bg-[#0B1220]"
            >
              <div className={`w-full aspect-video ${includeNotes ? 'print:h-[82vh]' : 'print:h-[100vh]'} print:aspect-auto`}>
                <SlideRenderer
                  slide={slide}
                  slideIndex={idx}
                  totalSlides={totalSlides}
                  staticExport
                  showPageNumber={includePageNumbers}
                  renderOwnBackground
                />
              </div>

              {includeNotes && (
                <div className="bg-slate-50 text-slate-900 border-t-4 border-[#1E3A5F] px-6 sm:px-10 py-4 print:h-[18vh] print:overflow-hidden">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#1E3A5F] mb-1">
                    Catatan Pembicara — Slide {idx + 1} / {totalSlides}
                  </div>
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                    {slide.speakerNotes || 'Tidak ada catatan pembicara untuk slide ini.'}
                  </p>
                </div>
              )}
            </section>
          );
        })}
      </main>
    </div>
  );
};

export default PrintSlidesPage;
