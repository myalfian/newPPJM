import React, { useState, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FolderKanban,
  Presentation,
  Rocket,
  CheckCircle2,
  Clock,
  Search,
  Play,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  X,
  FileText,
  ExternalLink,
  Upload,
  Award,
  Layers,
  Users,
  BookOpen,
  ArrowUpRight,
  ArrowLeft,
  ClipboardList,
  MessageSquare,
  Link2,
  FileDown,
} from 'lucide-react';
import { useSantri } from './SantriContext';
import { useSantriProjects } from './useSantriProjects';
import { SlideRenderer } from './components/SlideRenderer';
import { ExportPdfModal } from './components/ExportPdfModal';
import {
  type SantriProjectItem,
  type CustomPresentationSubmission,
  isSafeMediaUrl,
} from './projectPresentationTypes';

const EDP_STAGES = [
  '1. Ask (Masalah)',
  '2. Imagine (Ide)',
  '3. Plan (Rancangan)',
  '4. Create (Prototipe)',
  '5. Test (Uji Coba)',
  '6. Present (Presentasi)',
];

export const SantriProjectPage: React.FC = () => {
  const { profile, tugasList, submissionsMap, uploadSantriFile, showToast } = useSantri();
  const navigate = useNavigate();

  const { projects, loading: loadingDb } = useSantriProjects({
    profileName: profile.full_name,
    profileKelas: profile.kelas,
    tugasList,
    submissionsMap,
  });

  const [activeTab, setActiveTab] = useState<'daftar' | 'presentasi'>('daftar');
  const [selectedCategory, setSelectedCategory] = useState<string>('Semua');
  const [statusFilter, setStatusFilter] = useState<string>('Semua');
  const [searchQuery, setSearchQuery] = useState('');

  // Detail View state
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<'ringkasan' | 'slide' | 'materi' | 'rubrik'>('ringkasan');

  // Embedded Preview Deck state (in Presentasi Project tab)
  const [deckProjectId, setDeckProjectId] = useState<string>('');
  const [slideIdx, setSlideIdx] = useState(0);
  const [showSpeakerNotes, setShowSpeakerNotes] = useState(true);

  // Custom presentation upload/link modal
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadTargetId, setUploadTargetId] = useState<string>('');
  const [uploadDeckTitle, setUploadDeckTitle] = useState('');
  const [uploadDeckUrl, setUploadDeckUrl] = useState('');
  const [uploadNotes, setUploadNotes] = useState('');
  const [uploadingFile, setUploadingFile] = useState(false);
  const [imgErrors, setImgErrors] = useState<Record<string, boolean>>({});
  const [exportModalProject, setExportModalProject] = useState<SantriProjectItem | null>(null);

  // Persisted student external presentation submissions
  const storageKey = `ppjm_santri_presentations_${profile.id || 'default'}`;
  const [customPresentations, setCustomPresentations] = useState<
    Record<string, CustomPresentationSubmission>
  >(() => {
    try {
      const saved = localStorage.getItem(storageKey);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const activeDeckProject = useMemo(() => {
    const found = projects.find((p) => p.id === deckProjectId);
    if (found) return found;
    return projects.find((p) => p.slides.length > 0) || projects[0];
  }, [projects, deckProjectId]);

  const selectedProject = useMemo(() => {
    if (!selectedProjectId) return null;
    return projects.find((p) => p.id === selectedProjectId) || null;
  }, [projects, selectedProjectId]);

  const categories = useMemo(() => {
    const set = new Set<string>(['Semua']);
    projects.forEach((p) => set.add(p.category));
    return Array.from(set);
  }, [projects]);

  const filteredProjects = useMemo(() => {
    return projects.filter((p) => {
      if (selectedCategory !== 'Semua' && p.category !== selectedCategory) return false;
      if (statusFilter !== 'Semua' && p.status !== statusFilter) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        if (
          !p.title.toLowerCase().includes(q) &&
          !p.summary.toLowerCase().includes(q) &&
          !p.category.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [projects, selectedCategory, statusFilter, searchQuery]);

  const kpi = useMemo(() => {
    const total = projects.length;
    const readyCount = projects.filter((p) => p.status === 'Siap Presentasi').length;
    const doneCount = projects.filter((p) => p.status === 'Selesai').length;
    const customCount = Object.keys(customPresentations).length;
    const totalSlides = projects.reduce((acc, p) => acc + p.slides.length, 0);
    return { total, readyCount, doneCount, customCount, totalSlides };
  }, [projects, customPresentations]);

  const totalSlidesInDeck = activeDeckProject?.slides.length || 0;
  const safeSlideIdx = totalSlidesInDeck > 0 ? Math.min(slideIdx, totalSlidesInDeck - 1) : 0;
  const currentSlide = totalSlidesInDeck > 0 ? activeDeckProject?.slides[safeSlideIdx] : null;

  const openFullscreenPresentation = (projectId: string) => {
    navigate(`/santri/project/${encodeURIComponent(projectId)}/presentasi`);
  };

  const openUploadPresentationModal = (projId?: string) => {
    const target = projId || activeDeckProject?.id || projects[0]?.id || '';
    const existing = customPresentations[target];
    setUploadTargetId(target);
    setUploadDeckTitle(existing?.deckTitle || '');
    setUploadDeckUrl(existing?.deckUrl || '');
    setUploadNotes(existing?.notes || '');
    setShowUploadModal(true);
  };

  const handleUploadFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    const res = await uploadSantriFile(file, 'tugas');
    setUploadingFile(false);
    if (res.url) {
      setUploadDeckUrl(res.url);
      if (!uploadDeckTitle.trim()) {
        setUploadDeckTitle(file.name.replace(/\.[^.]+$/, ''));
      }
      showToast('File Slide Diunggah', `${file.name} berhasil disimpan.`);
    } else {
      showToast('Gagal Mengunggah', res.error || 'Coba lagi beberapa saat.', 'error');
    }
  };

  const handleSavePresentation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadTargetId) return;
    if (uploadDeckUrl.trim() && !isSafeMediaUrl(uploadDeckUrl)) {
      showToast(
        'Tautan Tidak Valid',
        'Gunakan tautan https:// yang valid (mis. Canva, Google Slides, atau file unggahan).',
        'error'
      );
      return;
    }

    const entry: CustomPresentationSubmission = {
      projectId: uploadTargetId,
      deckTitle: uploadDeckTitle.trim() || 'Slide Presentasi Kelompok',
      deckUrl: uploadDeckUrl.trim(),
      notes: uploadNotes.trim(),
      updatedAt: new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }),
    };

    const next = { ...customPresentations, [uploadTargetId]: entry };
    setCustomPresentations(next);
    try {
      localStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // ignore storage quota
    }
    setShowUploadModal(false);
    showToast('Presentasi Tersimpan', 'Tautan slide & catatan pembicara berhasil diperbarui.');
  };

  const statusPillClass = (st: SantriProjectItem['status']) => {
    if (st === 'Selesai') return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    if (st === 'Siap Presentasi') return 'bg-amber-50 text-amber-900 border-amber-200';
    return 'bg-[#EAF5F1] text-[#115E59] border-[#C4E4DA]';
  };

  // ──────────────────────────────────────────────────────────────────────────
  // DETAIL VIEW WHEN A PROJECT IS SELECTED
  // ──────────────────────────────────────────────────────────────────────────
  if (selectedProject) {
    const customDeck = customPresentations[selectedProject.id];
    return (
      <div className="space-y-4">
        {/* Top Back Navigation & Presentasi Project CTA */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedProjectId(null)}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-[#E5ECE9] bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:border-[#115E59]/50 hover:text-[#115E59] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Kembali ke Daftar Project</span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => openUploadPresentationModal(selectedProject.id)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#E5ECE9] bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-[#F7FBF9] transition-colors cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 text-[#115E59]" />
              <span>Unggah Slide Sendiri</span>
            </button>
            <button
              type="button"
              disabled={selectedProject.slides.length === 0}
              title={
                selectedProject.slides.length === 0
                  ? 'Buat slide dulu untuk export'
                  : 'Export slide presentasi ke PDF'
              }
              onClick={() => setExportModalProject(selectedProject)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[#1E3A5F]/25 bg-white hover:bg-[#1E3A5F]/5 disabled:opacity-45 disabled:cursor-not-allowed px-3.5 py-2 text-xs font-semibold text-[#1E3A5F] transition-colors cursor-pointer"
            >
              <FileDown className="w-4 h-4" />
              <span>Export PDF</span>
            </button>
            <button
              type="button"
              onClick={() => openFullscreenPresentation(selectedProject.id)}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#1E3A5F] hover:bg-[#274C7C] px-4 py-2 text-xs font-semibold text-white transition-colors cursor-pointer shadow-xs"
            >
              <Presentation className="w-4 h-4 text-[#F0C24B]" />
              <span>Presentasi Project</span>
            </button>
          </div>
        </div>

        {/* Project Hero Overview Card */}
        <div className="rounded-xl border border-[#E5ECE9] bg-white p-5 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          <div className="lg:col-span-5 aspect-[16/10] rounded-xl border border-[#E5ECE9] bg-[#F4F8F6] overflow-hidden flex items-center justify-center p-2">
            {!imgErrors[selectedProject.id] ? (
              <img
                src={selectedProject.thumbnail}
                alt={selectedProject.title}
                onError={() => setImgErrors((p) => ({ ...p, [selectedProject.id]: true }))}
                className="w-full h-full object-contain rounded-lg"
              />
            ) : (
              <div className="text-center p-4 text-slate-400">
                <Rocket className="w-10 h-10 mx-auto mb-1 text-[#115E59]/50" />
                <span className="text-xs font-medium">Dokumentasi Project</span>
              </div>
            )}
          </div>

          <div className="lg:col-span-7 space-y-3 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-md bg-[#EAF5F1] text-[#115E59] text-[11px] font-bold">
                {selectedProject.category}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${statusPillClass(
                  selectedProject.status
                )}`}
              >
                {selectedProject.status}
              </span>
              <span className="text-[11px] font-medium text-slate-500">
                {selectedProject.level}
              </span>
            </div>

            <h1 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
              {selectedProject.title}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {selectedProject.summary}
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1 text-xs">
              <div className="rounded-lg border border-[#E5ECE9] bg-[#FAFDFC] p-2.5">
                <div className="text-[10.5px] text-slate-500">Pembimbing</div>
                <div className="font-semibold text-slate-900 truncate mt-0.5">
                  {selectedProject.mentor}
                </div>
              </div>
              <div className="rounded-lg border border-[#E5ECE9] bg-[#FAFDFC] p-2.5">
                <div className="text-[10.5px] text-slate-500">Jadwal Presentasi</div>
                <div className="font-semibold text-slate-900 truncate mt-0.5">
                  {selectedProject.presentationSchedule}
                </div>
              </div>
              <div className="rounded-lg border border-[#E5ECE9] bg-[#FAFDFC] p-2.5">
                <div className="text-[10.5px] text-slate-500">Durasi Penyajian</div>
                <div className="font-semibold text-slate-900 truncate mt-0.5">
                  {selectedProject.presentationDuration}
                </div>
              </div>
            </div>

            {selectedProject.linkedTugasId && (
              <div className="pt-1">
                <Link
                  to={`/santri/tugas/${selectedProject.linkedTugasId}`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#115E59] hover:underline"
                >
                  <ClipboardList className="w-3.5 h-3.5" />
                  <span>Buka Halaman Pengumpulan Tugas Terkait</span>
                  <ExternalLink className="w-3 h-3" />
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Detail Tabs */}
        <div className="rounded-xl border border-[#E5ECE9] bg-white p-4 sm:p-5 space-y-5">
          <div className="flex flex-wrap items-center gap-1.5 border-b border-[#EDF2F0] pb-3">
            {(
              [
                { id: 'ringkasan', label: 'Tahapan EDP & Progres' },
                { id: 'slide', label: `Slide Presentasi (${selectedProject.slides.length})` },
                {
                  id: 'materi',
                  label: `Materi & LKPD (${
                    selectedProject.materiLinks.length + selectedProject.lkpdLinks.length
                  })`,
                },
                { id: 'rubrik', label: 'Rubrik Penilaian Presentasi' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setDetailTab(t.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                  detailTab === t.id
                    ? 'bg-[#115E59] text-white'
                    : 'bg-[#EAF5F1] text-slate-700 hover:text-[#115E59]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {detailTab === 'ringkasan' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-800">
                  Progres Engineering Design Process (EDP)
                </span>
                <span className="font-bold text-[#115E59]">{selectedProject.progress}%</span>
              </div>
              <div className="h-2 w-full rounded-full bg-[#EAF5F1] overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#115E59] transition-all duration-300"
                  style={{ width: `${selectedProject.progress}%` }}
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-2">
                {EDP_STAGES.map((stage, i) => {
                  const completed = i + 1 <= selectedProject.edpStep;
                  const current = i + 1 === selectedProject.edpStep;
                  return (
                    <div
                      key={stage}
                      className={`p-3 rounded-lg border text-xs flex items-center gap-2.5 ${
                        current
                          ? 'border-[#115E59] bg-[#EAF5F1]/70 text-[#0B3D39]'
                          : completed
                          ? 'border-emerald-200 bg-emerald-50/50 text-emerald-900'
                          : 'border-[#E5ECE9] bg-white text-slate-500'
                      }`}
                    >
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${
                          completed ? 'text-[#115E59]' : 'text-slate-300'
                        }`}
                      />
                      <span className="font-semibold">{stage}</span>
                    </div>
                  );
                })}
              </div>

              {customDeck && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-emerald-900">
                      Tautan Presentasi Anda: {customDeck.deckTitle}
                    </div>
                    <div className="text-[11px] text-emerald-800/80 mt-0.5">
                      Diperbarui {customDeck.updatedAt}
                      {customDeck.notes ? ` • Catatan: ${customDeck.notes}` : ''}
                    </div>
                  </div>
                  {customDeck.deckUrl && isSafeMediaUrl(customDeck.deckUrl) && (
                    <a
                      href={customDeck.deckUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#115E59] text-white text-xs font-semibold hover:bg-[#0D4A45]"
                    >
                      <span>Buka File / Tautan</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              )}
            </div>
          )}

          {detailTab === 'slide' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs text-slate-600">
                  Pratinjau WYSIWYG slide sesuai tata letak dan gaya masing-masing slide. Klik untuk membuka mode layar penuh.
                </p>
                <button
                  type="button"
                  onClick={() => openFullscreenPresentation(selectedProject.id)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E3A5F] hover:underline cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" />
                  <span>Buka Mode Presentasi Penuh</span>
                </button>
              </div>
              {selectedProject.slides.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center space-y-3">
                  <Presentation className="w-8 h-8 text-slate-400 mx-auto" />
                  <p className="text-xs text-slate-600">
                    Project ini belum memiliki slide presentasi.
                  </p>
                  <button
                    type="button"
                    onClick={() => openFullscreenPresentation(selectedProject.id)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#1E3A5F] hover:bg-[#274C7C] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Presentation className="w-3.5 h-3.5 text-[#F0C24B]" />
                    <span>Buat Slide Pertama</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {selectedProject.slides.map((sl, idx) => (
                    <button
                      key={sl.id}
                      type="button"
                      onClick={() => openFullscreenPresentation(selectedProject.id)}
                      className="rounded-xl border border-[#E5ECE9] hover:border-[#1E3A5F] overflow-hidden text-left transition-all cursor-pointer group"
                    >
                      <div className="aspect-video w-full overflow-hidden">
                        <SlideRenderer
                          slide={sl}
                          slideIndex={idx}
                          totalSlides={selectedProject.slides.length}
                          thumbnail
                          renderOwnBackground
                        />
                      </div>
                      <div className="px-3 py-2 bg-white border-t border-[#EDF2F0] flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-800 truncate">
                          {sl.tag || sl.title || `Slide ${idx + 1}`}
                        </span>
                        <Play className="w-3.5 h-3.5 text-[#1E3A5F] shrink-0" />
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {detailTab === 'materi' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Materi Referensi ({selectedProject.materiLinks.length})
                </h3>
                {selectedProject.materiLinks.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3">
                    Materi akan mengikuti panduan dari Ustadz/Ustadzah di kelas.
                  </p>
                ) : (
                  selectedProject.materiLinks.map((m, i) => (
                    <a
                      key={i}
                      href={isSafeMediaUrl(m.url) ? m.url : '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-3 p-3 rounded-lg border border-[#E5ECE9] hover:border-[#115E59]/50 hover:bg-[#F7FBF9] transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {m.title}
                        </div>
                        <div className="text-[10.5px] text-slate-500">{m.type}</div>
                      </div>
                      <ExternalLink className="w-4 h-4 text-[#115E59] shrink-0" />
                    </a>
                  ))
                )}
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Lembar Kerja / LKPD ({selectedProject.lkpdLinks.length})
                </h3>
                {selectedProject.lkpdLinks.length === 0 ? (
                  <p className="text-xs text-slate-500 py-3">Belum ada dokumen LKPD terlampir.</p>
                ) : (
                  selectedProject.lkpdLinks.map((l, i) => (
                    <a
                      key={i}
                      href={isSafeMediaUrl(l.url) ? l.url : '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-3 p-3 rounded-lg border border-[#E5ECE9] hover:border-[#115E59]/50 hover:bg-[#F7FBF9] transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <FileText className="w-4 h-4 text-[#115E59] shrink-0" />
                        <span className="text-xs font-semibold text-slate-900 truncate">
                          {l.title}
                        </span>
                      </div>
                      <ExternalLink className="w-4 h-4 text-[#115E59] shrink-0" />
                    </a>
                  ))
                )}
              </div>
            </div>
          )}

          {detailTab === 'rubrik' && (
            <div className="overflow-x-auto rounded-lg border border-[#E5ECE9]">
              <table className="min-w-[640px] w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#EAF5F1]/60 border-b border-[#E5ECE9] text-slate-700 font-bold">
                    <th className="py-2.5 px-3">Aspek Penilaian</th>
                    <th className="py-2.5 px-3">Kriteria</th>
                    <th className="py-2.5 px-3 text-center">Skor 2</th>
                    <th className="py-2.5 px-3 text-center">Skor 3</th>
                    <th className="py-2.5 px-3 text-center text-[#115E59]">Skor 4 (Target)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDF2F0]">
                  {selectedProject.rubrik.map((r) => (
                    <tr key={r.id} className="hover:bg-[#FAFDFC]">
                      <td className="py-2.5 px-3 font-bold text-slate-900">{r.aspek}</td>
                      <td className="py-2.5 px-3 text-slate-600">{r.kriteria}</td>
                      <td className="py-2.5 px-3 text-center text-slate-500">{r.skor2}</td>
                      <td className="py-2.5 px-3 text-center text-slate-700">{r.skor3}</td>
                      <td className="py-2.5 px-3 text-center font-semibold text-[#115E59] bg-emerald-50/40">
                        {r.skor4}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <ExportPdfModal
          project={exportModalProject}
          open={Boolean(exportModalProject)}
          onClose={() => setExportModalProject(null)}
        />
      </div>
    );
  }

  // ──────────────────────────────────────────────────────────────────────────
  // MAIN PROJECT & PRESENTASI PAGE VIEW
  // ──────────────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-4">
      {/* ─── BAND 1: 4 KPI SUMMARY CARDS ─── */}
      <section aria-label="Ringkasan Project Santri" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        <div className="rounded-xl border border-[#E5ECE9] bg-white p-4 flex flex-col justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg border border-[#E5ECE9] bg-[#F6FBF9] text-[#115E59] grid place-items-center shrink-0">
              <FolderKanban className="w-[18px] h-[18px]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[12px] font-medium text-slate-600 truncate">Total Project</div>
              <div className="mt-0.5 flex items-baseline gap-1.5">
                <span className="text-[21px] font-bold text-slate-900 leading-none">
                  {kpi.total}
                </span>
                <span className="text-[11px] font-semibold text-slate-500">proyek</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#2CB068]" />
              </div>
            </div>
          </div>
          <div className="mt-3.5 h-1.5 w-full rounded-full bg-[#E5F2EE] overflow-hidden">
            <div className="h-full rounded-full bg-[#2CB068]" style={{ width: '78%' }} />
          </div>
        </div>

        <div className="rounded-xl border border-[#E5ECE9] bg-white p-4 flex flex-col justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg border border-[#E5ECE9] bg-amber-50 text-amber-700 grid place-items-center shrink-0">
              <Presentation className="w-[18px] h-[18px]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[12px] font-medium text-slate-600 truncate">Siap Presentasi</div>
              <div className="mt-0.5 flex items-baseline gap-1.5">
                <span className="text-[21px] font-bold text-slate-900 leading-none">
                  {kpi.readyCount}
                </span>
                <span className="text-[11px] font-semibold text-amber-700">terjadwal</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#2CB068]" />
              </div>
            </div>
          </div>
          <div className="mt-3.5 h-1.5 w-full rounded-full bg-amber-100 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#F0AC18]"
              style={{
                width: `${kpi.total ? Math.max(20, Math.round((kpi.readyCount / kpi.total) * 100)) : 20}%`,
              }}
            />
          </div>
        </div>

        <div className="rounded-xl border border-[#E5ECE9] bg-white p-4 flex flex-col justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg border border-[#E5ECE9] bg-[#EAF5F1] text-[#115E59] grid place-items-center shrink-0">
              <Layers className="w-[18px] h-[18px]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[12px] font-medium text-slate-600 truncate">Deck Presentasi</div>
              <div className="mt-0.5 flex items-baseline gap-1.5">
                <span className="text-[21px] font-bold text-slate-900 leading-none">
                  {kpi.totalSlides}
                </span>
                <span className="text-[11px] font-semibold text-[#115E59]">slide siap</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#2CB068]" />
              </div>
            </div>
          </div>
          <div className="mt-3.5 h-1.5 w-full rounded-full bg-[#E5F2EE] overflow-hidden">
            <div className="h-full rounded-full bg-[#115E59]" style={{ width: '85%' }} />
          </div>
        </div>

        <div className="rounded-xl border border-[#E5ECE9] bg-white p-4 flex flex-col justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg border border-[#E5ECE9] bg-slate-100 text-slate-800 grid place-items-center shrink-0">
              <Award className="w-[18px] h-[18px]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[12px] font-medium text-slate-600 truncate">
                Portofolio &amp; Unggahan
              </div>
              <div className="mt-0.5 flex items-baseline gap-1.5">
                <span className="text-[21px] font-bold text-slate-900 leading-none">
                  {kpi.doneCount + kpi.customCount}
                </span>
                <span className="text-[11px] font-semibold text-slate-500">tersimpan</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#2CB068]" />
              </div>
            </div>
          </div>
          <div className="mt-3.5 h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
            <div
              className="h-full rounded-full bg-slate-900"
              style={{
                width: `${Math.min(100, Math.max(18, (kpi.doneCount + kpi.customCount) * 25))}%`,
              }}
            />
          </div>
        </div>
      </section>

      {/* ─── BAND 2: TAB SWITCHER + TOOLBAR ─── */}
      <section className="rounded-xl border border-[#E5ECE9] bg-white p-4 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Mode Halaman Project"
            className="inline-flex items-center rounded-lg bg-[#EAF5F1] p-1 gap-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'daftar'}
              onClick={() => setActiveTab('daftar')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'daftar'
                  ? 'bg-[#115E59] text-white'
                  : 'text-slate-700 hover:text-[#115E59]'
              }`}
            >
              <FolderKanban className="w-3.5 h-3.5" />
              <span>Daftar Project ({projects.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'presentasi'}
              onClick={() => setActiveTab('presentasi')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                activeTab === 'presentasi'
                  ? 'bg-[#115E59] text-white'
                  : 'text-slate-700 hover:text-[#115E59]'
              }`}
            >
              <Presentation className="w-3.5 h-3.5" />
              <span>Presentasi Project</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="project-search-input"
                name="project-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari project..."
                aria-label="Cari project"
                className="w-full h-9 pl-8 pr-3 rounded-lg border border-[#E2E8F0] bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#115E59]"
              />
            </div>

            <button
              type="button"
              onClick={() => openUploadPresentationModal()}
              className="inline-flex min-h-[38px] items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#115E59] hover:bg-[#0D4A45] text-white text-xs font-semibold transition-colors cursor-pointer shrink-0"
            >
              <Upload className="w-3.5 h-3.5 text-[#F0C24B]" />
              <span>Unggah Presentasi</span>
            </button>
          </div>
        </div>

        {/* Filter Pills (shown in Daftar Project tab) */}
        {activeTab === 'daftar' && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#EDF2F0]">
            <div className="flex flex-wrap items-center gap-1.5">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium transition-colors cursor-pointer ${
                    selectedCategory === cat
                      ? 'bg-[#115E59] text-white'
                      : 'bg-[#F3F7F5] text-slate-600 hover:bg-[#EAF5F1] hover:text-[#115E59]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              {(['Semua', 'Aktif', 'Siap Presentasi', 'Selesai'] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors cursor-pointer ${
                    statusFilter === st
                      ? 'border-[#115E59] bg-[#EAF5F1] text-[#115E59] font-semibold'
                      : 'border-[#E5ECE9] bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* ─── TAB 1: DAFTAR PROJECT GRID ─── */}
      {activeTab === 'daftar' && (
        <section aria-label="Daftar Project Santri">
          {loadingDb && projects.length === 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 animate-pulse">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-80 rounded-xl border border-[#E5ECE9] bg-white" />
              ))}
            </div>
          ) : filteredProjects.length === 0 ? (
            <div className="rounded-xl border border-[#E5ECE9] bg-white p-10 text-center space-y-2">
              <FolderKanban className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-sm font-bold text-slate-800">Tidak Ada Project Ditemukan</h3>
              <p className="text-xs text-slate-500">
                Ubah filter kategori, status, atau kata kunci pencarian Anda.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredProjects.map((project) => {
                const customDeck = customPresentations[project.id];
                const hasSlides = project.slides.length > 0;
                return (
                  <article
                    key={project.id}
                    className="rounded-xl border border-[#E5ECE9] bg-white hover:border-[#115E59]/50 transition-colors flex flex-col justify-between overflow-hidden"
                  >
                    <div>
                      {/* Full-Containment Cover Image (No Crop) */}
                      <div className="relative aspect-[16/10] bg-[#F4F8F6] border-b border-[#EDF2F0] flex items-center justify-center overflow-hidden p-2">
                        {!imgErrors[project.id] ? (
                          <img
                            src={project.thumbnail}
                            alt={project.title}
                            loading="lazy"
                            onError={() =>
                              setImgErrors((prev) => ({ ...prev, [project.id]: true }))
                            }
                            className="w-full h-full object-contain rounded-lg"
                          />
                        ) : (
                          <div className="text-center text-slate-400">
                            <Rocket className="w-8 h-8 mx-auto mb-1 text-[#115E59]/40" />
                            <span className="text-[11px] font-medium">Project STEM</span>
                          </div>
                        )}
                        <span
                          className={`absolute top-2.5 right-2.5 px-2.5 py-0.5 rounded-full border text-[10.5px] font-semibold ${statusPillClass(
                            project.status
                          )}`}
                        >
                          {project.status}
                        </span>
                      </div>

                      <div className="p-4 space-y-2.5">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold text-[#115E59] truncate">
                            {project.category}
                          </span>
                          <span
                            className={`shrink-0 font-semibold ${
                              hasSlides ? 'text-slate-500' : 'text-amber-700'
                            }`}
                          >
                            {hasSlides ? `${project.slides.length} Slide` : 'Belum ada slide'}
                          </span>
                        </div>

                        <h3 className="text-[14.5px] font-bold text-slate-900 leading-snug line-clamp-2">
                          {project.title}
                        </h3>

                        <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                          {project.summary}
                        </p>

                        {/* EDP Progress Bar */}
                        <div className="pt-1 space-y-1">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="text-slate-500">
                              Tahap: {EDP_STAGES[Math.min(5, project.edpStep - 1)]}
                            </span>
                            <span className="font-bold text-slate-800">{project.progress}%</span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-[#EAF5F1] overflow-hidden">
                            <div
                              className="h-full rounded-full bg-[#115E59]"
                              style={{ width: `${project.progress}%` }}
                            />
                          </div>
                        </div>

                        <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500">
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3 h-3 text-[#115E59]" />
                            <span className="truncate">{project.presentationSchedule}</span>
                          </span>
                          {customDeck && (
                            <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Slide Terunggah</span>
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Card Footer Actions */}
                    <div className="px-4 pb-4 pt-2.5 border-t border-[#EDF2F0] space-y-2">
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedProjectId(project.id);
                            setDetailTab('ringkasan');
                          }}
                          className="min-h-[40px] flex items-center justify-center gap-1.5 rounded-lg border border-[#E5ECE9] bg-white hover:bg-[#F7FBF9] hover:border-[#115E59]/50 text-xs font-semibold text-slate-700 transition-colors cursor-pointer"
                        >
                          <BookOpen className="w-3.5 h-3.5 text-[#115E59]" />
                          <span>Detail Project</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openFullscreenPresentation(project.id)}
                          className="min-h-[40px] flex items-center justify-center gap-1.5 rounded-lg bg-[#1E3A5F] hover:bg-[#274C7C] text-xs font-semibold text-white transition-colors cursor-pointer"
                        >
                          <Presentation className="w-3.5 h-3.5 text-[#F0C24B]" />
                          <span>Presentasi Project</span>
                        </button>
                      </div>
                      <button
                        type="button"
                        disabled={!hasSlides}
                        title={
                          hasSlides
                            ? 'Export slide presentasi ke PDF'
                            : 'Buat slide dulu untuk export'
                        }
                        onClick={() => setExportModalProject(project)}
                        className="w-full min-h-[38px] flex items-center justify-center gap-1.5 rounded-lg border border-[#1E3A5F]/20 bg-[#1E3A5F]/[0.04] hover:bg-[#1E3A5F]/10 disabled:opacity-45 disabled:cursor-not-allowed text-xs font-semibold text-[#1E3A5F] transition-colors cursor-pointer"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        <span>Export PDF</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* ─── TAB 2: PRESENTASI PROJECT HUB (WYSIWYG Deck Preview + Launch Fullscreen) ─── */}
      {activeTab === 'presentasi' && activeDeckProject && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Left 8 Cols: Embedded WYSIWYG Slide Preview */}
            <section
              aria-label="Pratinjau Slide Presentasi Project"
              className="lg:col-span-8 rounded-xl border border-[#E5ECE9] bg-white p-4 sm:p-5 space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#EDF2F0]">
                <div className="min-w-0">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[#1E3A5F]">
                    Pratinjau WYSIWYG Deck Presentasi
                  </div>
                  <h2 className="text-sm sm:text-base font-bold text-slate-900 truncate">
                    {activeDeckProject.title}
                  </h2>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={activeDeckProject.slides.length === 0}
                    title={
                      activeDeckProject.slides.length === 0
                        ? 'Buat slide dulu untuk export'
                        : 'Export slide presentasi ke PDF'
                    }
                    onClick={() => setExportModalProject(activeDeckProject)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 px-3 py-2 rounded-lg border border-[#1E3A5F]/25 bg-white hover:bg-[#1E3A5F]/5 disabled:opacity-45 disabled:cursor-not-allowed text-[#1E3A5F] text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <FileDown className="w-3.5 h-3.5" />
                    <span>Export PDF</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openFullscreenPresentation(activeDeckProject.id)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1E3A5F] hover:bg-[#274C7C] text-white text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <Maximize2 className="w-3.5 h-3.5 text-[#F0C24B]" />
                    <span>Presentasi Project</span>
                  </button>
                </div>
              </div>

              {currentSlide ? (
                <>
                  {/* Reusable WYSIWYG SlideRenderer (16:9) */}
                  <div className="w-full aspect-video rounded-xl overflow-hidden border border-[#D6E8E2] shadow-xs">
                    <SlideRenderer
                      slide={currentSlide}
                      slideIndex={safeSlideIdx}
                      totalSlides={totalSlidesInDeck}
                      renderOwnBackground
                    />
                  </div>

                  {/* Preview Controls */}
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={safeSlideIdx === 0}
                        onClick={() => setSlideIdx((i) => Math.max(0, i - 1))}
                        aria-label="Slide sebelumnya"
                        className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#E5ECE9] bg-white hover:bg-[#EAF5F1] disabled:opacity-40 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                        <span>Sebelumnya</span>
                      </button>
                      <button
                        type="button"
                        disabled={safeSlideIdx >= totalSlidesInDeck - 1}
                        onClick={() =>
                          setSlideIdx((i) => Math.min(totalSlidesInDeck - 1, i + 1))
                        }
                        aria-label="Slide berikutnya"
                        className="min-h-[40px] px-3 py-1.5 rounded-lg border border-[#E5ECE9] bg-white hover:bg-[#EAF5F1] disabled:opacity-40 text-xs font-semibold text-slate-700 inline-flex items-center gap-1 cursor-pointer"
                      >
                        <span>Berikutnya</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {activeDeckProject.slides.map((s, idx) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setSlideIdx(idx)}
                          aria-label={`Pilih slide ${idx + 1}`}
                          className={`h-2 rounded-full transition-all cursor-pointer ${
                            idx === safeSlideIdx
                              ? 'w-6 bg-[#1E3A5F]'
                              : 'w-2 bg-slate-300 hover:bg-slate-400'
                          }`}
                        />
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowSpeakerNotes((v) => !v)}
                      className="text-xs font-semibold text-[#1E3A5F] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      <span>{showSpeakerNotes ? 'Sembunyikan Catatan' : 'Tampilkan Catatan'}</span>
                    </button>
                  </div>

                  {showSpeakerNotes && currentSlide.speakerNotes && (
                    <div className="rounded-lg border border-[#D6E8E2] bg-[#EAF5F1]/60 p-3.5 space-y-1">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-[#115E59]">
                        Catatan Pembicara (Tampil di Mode Presenter dengan tombol S)
                      </div>
                      <p className="text-xs text-slate-700 leading-relaxed">
                        {currentSlide.speakerNotes}
                      </p>
                    </div>
                  )}
                </>
              ) : (
                <div className="rounded-xl border border-dashed border-slate-300 p-10 text-center space-y-3">
                  <Presentation className="w-9 h-9 text-slate-400 mx-auto" />
                  <h3 className="text-sm font-bold text-slate-800">
                    Project ini belum memiliki slide
                  </h3>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    Buka mode Presentasi Project untuk langsung membuat slide pertama Anda.
                  </p>
                  <button
                    type="button"
                    onClick={() => openFullscreenPresentation(activeDeckProject.id)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#1E3A5F] hover:bg-[#274C7C] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                  >
                    <Presentation className="w-3.5 h-3.5 text-[#F0C24B]" />
                    <span>Buat Slide Pertama</span>
                  </button>
                </div>
              )}
            </section>

            {/* Right 4 Cols: Deck Selector + External Link Card */}
            <aside className="lg:col-span-4 space-y-4">
              <div className="rounded-xl border border-[#E5ECE9] bg-white p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-slate-900">Pilih Deck Project</h3>
                  <span className="text-[11px] text-slate-500">{projects.length} project</span>
                </div>

                <div className="space-y-2 max-h-[380px] overflow-y-auto pr-1">
                  {projects.map((p) => {
                    const isActive = p.id === activeDeckProject.id;
                    const customDeck = customPresentations[p.id];
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setDeckProjectId(p.id);
                          setSlideIdx(0);
                        }}
                        className={`w-full p-3 rounded-lg border text-left transition-colors cursor-pointer ${
                          isActive
                            ? 'border-[#1E3A5F] bg-slate-50 ring-1 ring-[#1E3A5F]/20'
                            : 'border-[#E5ECE9] bg-white hover:bg-[#FAFDFC]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10.5px] font-bold text-[#115E59] truncate">
                            {p.category}
                          </span>
                          <span className="text-[10px] font-semibold text-slate-500 shrink-0">
                            {p.slides.length} slide
                          </span>
                        </div>
                        <div className="text-xs font-bold text-slate-900 line-clamp-1 mt-0.5">
                          {p.title}
                        </div>
                        <div className="flex items-center justify-between mt-1.5 text-[10.5px] text-slate-500">
                          <span className="truncate">{p.presentationSchedule}</span>
                          {customDeck && (
                            <span className="text-emerald-700 font-semibold shrink-0">
                              + Slide Anda
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-[#E5ECE9] bg-white p-4 space-y-3">
                <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
                  <Link2 className="w-4 h-4 text-[#115E59]" />
                  <span>Slide Kelompok Anda</span>
                </h3>
                {customPresentations[activeDeckProject.id] ? (
                  <div className="space-y-2 text-xs">
                    <div className="p-3 rounded-lg bg-[#EAF5F1]/60 border border-[#C4E4DA]">
                      <div className="font-bold text-slate-900">
                        {customPresentations[activeDeckProject.id].deckTitle}
                      </div>
                      <div className="text-[11px] text-slate-600 mt-0.5">
                        Diperbarui {customPresentations[activeDeckProject.id].updatedAt}
                      </div>
                      {customPresentations[activeDeckProject.id].notes && (
                        <p className="text-[11px] text-slate-600 mt-1.5">
                          {customPresentations[activeDeckProject.id].notes}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      {customPresentations[activeDeckProject.id].deckUrl &&
                        isSafeMediaUrl(customPresentations[activeDeckProject.id].deckUrl) && (
                          <a
                            href={customPresentations[activeDeckProject.id].deckUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex-1 min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#115E59] text-white font-semibold hover:bg-[#0D4A45]"
                          >
                            <span>Buka Slide</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      <button
                        type="button"
                        onClick={() => openUploadPresentationModal(activeDeckProject.id)}
                        className="min-h-[38px] px-3 rounded-lg border border-[#E5ECE9] font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        Ubah
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <p className="text-xs text-slate-500 leading-relaxed">
                      Punya slide Canva, Google Slides, atau file PDF presentasi untuk proyek ini? Lampirkan agar mudah diakses saat maju presentasi.
                    </p>
                    <button
                      type="button"
                      onClick={() => openUploadPresentationModal(activeDeckProject.id)}
                      className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#115E59] text-[#115E59] hover:bg-[#EAF5F1] text-xs font-semibold transition-colors cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Lampirkan Tautan / File Slide</span>
                    </button>
                  </div>
                )}
              </div>
            </aside>
          </div>

          {/* Jadwal & Daftar Presentasi Project */}
          <section className="rounded-xl border border-[#E5ECE9] bg-white p-4 sm:p-5 space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-[#EDF2F0]">
              <h3 className="text-[15px] font-semibold text-slate-900">
                Jadwal &amp; Daftar Presentasi Project
              </h3>
              <span className="text-xs text-slate-500">
                Klik tombol untuk langsung masuk mode presentasi penuh
              </span>
            </div>

            <div className="divide-y divide-[#EDF2F0]">
              {projects.map((p) => (
                <div
                  key={`pres-${p.id}`}
                  className="py-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-lg bg-[#EAF5F1] text-[#115E59] grid place-items-center shrink-0">
                      <Users className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-semibold text-slate-900 truncate">
                        {p.title}
                      </div>
                      <div className="text-[11.5px] text-slate-500 truncate mt-0.5">
                        {p.presentationSchedule} • {p.presentationDuration} • {p.slides.length}{' '}
                        slide
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${statusPillClass(
                        p.status
                      )}`}
                    >
                      {p.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => openFullscreenPresentation(p.id)}
                      className="min-h-[38px] px-3.5 py-1.5 rounded-lg bg-[#1E3A5F] hover:bg-[#274C7C] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3 h-3 fill-current" />
                      <span>Presentasi Project</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* ─── MODAL UNGGAH / LAMPIRKAN PRESENTASI PROJECT ─── */}
      {showUploadModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Lampirkan Slide Presentasi Project"
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-[#E5ECE9] shadow-xl max-w-md w-full p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#115E59]">
                  Presentasi Santri
                </span>
                <h3 className="text-base font-bold text-slate-900">
                  Lampirkan Slide / Tautan Presentasi
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowUploadModal(false)}
                aria-label="Tutup modal unggah presentasi"
                className="w-9 h-9 rounded-lg grid place-items-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSavePresentation} className="space-y-3.5">
              <div>
                <label
                  htmlFor="pres-project"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Pilih Project
                </label>
                <select
                  id="pres-project"
                  value={uploadTargetId}
                  onChange={(e) => setUploadTargetId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-800 focus:outline-none focus:border-[#115E59]"
                >
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="pres-title"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Judul Slide / Deck
                </label>
                <input
                  id="pres-title"
                  type="text"
                  required
                  value={uploadDeckTitle}
                  onChange={(e) => setUploadDeckTitle(e.target.value)}
                  placeholder="Mis: Presentasi Hydrolift Kelompok 2"
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#115E59]"
                />
              </div>

              <div>
                <label
                  htmlFor="pres-url"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Tautan Canva / Google Slides / PDF (atau unggah file)
                </label>
                <input
                  id="pres-url"
                  type="text"
                  value={uploadDeckUrl}
                  onChange={(e) => setUploadDeckUrl(e.target.value)}
                  placeholder="https://www.canva.com/design/..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-[#115E59]"
                />
                <label
                  htmlFor="pres-file-upload"
                  className="mt-2 inline-flex items-center gap-1.5 text-[11.5px] font-semibold text-[#115E59] hover:underline cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>
                    {uploadingFile
                      ? 'Mengunggah file…'
                      : 'Atau unggah file PDF/gambar dari perangkat'}
                  </span>
                  <input
                    id="pres-file-upload"
                    type="file"
                    accept=".pdf,.ppt,.pptx,.png,.jpg,.jpeg,.webp"
                    onChange={handleUploadFile}
                    disabled={uploadingFile}
                    className="sr-only"
                  />
                </label>
              </div>

              <div>
                <label
                  htmlFor="pres-notes"
                  className="block text-xs font-semibold text-slate-700 mb-1"
                >
                  Catatan Presentasi / Pembagian Tugas Tim
                </label>
                <textarea
                  id="pres-notes"
                  rows={2}
                  value={uploadNotes}
                  onChange={(e) => setUploadNotes(e.target.value)}
                  placeholder="Mis: Pembukaan oleh Ahmad, demo alat oleh Zaki..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs focus:outline-none focus:border-[#115E59]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={uploadingFile}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-[#115E59] hover:bg-[#0D4A45] text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                >
                  Simpan Presentasi
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── MODAL EXPORT PDF PRESENTASI ─── */}
      <ExportPdfModal
        project={exportModalProject}
        open={Boolean(exportModalProject)}
        onClose={() => setExportModalProject(null)}
      />
    </div>
  );
};

export default SantriProjectPage;
