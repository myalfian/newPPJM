import React, { useState, useMemo, useRef, useEffect } from 'react';
import { Outlet, NavLink, Link, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  ClipboardCheck,
  BookOpenCheck,
  BarChart3,
  UserCircle2,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Info,
  X,
  PlusCircle,
  Home,
  Lock,
  Search,
  Bell,
  Calendar,
  Clock,
  ArrowRight,
  GraduationCap,
  FolderKanban,
} from 'lucide-react';
import { SantriProvider, useSantri } from './SantriContext';
import { UserMenu } from '../components/common/UserMenu';

export interface SantriOutletContext {
  openSetoranModal: () => void;
}

function getTimeGreeting(): string {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 11) return 'Selamat pagi';
  if (hour >= 11 && hour < 15) return 'Selamat siang';
  if (hour >= 15 && hour < 18) return 'Selamat sore';
  return 'Selamat malam';
}

function getShortDisplayName(fullName: string): string {
  const trimmed = (fullName || 'Santri').trim();
  const words = trimmed.split(/\s+/);
  if (words.length <= 2) return trimmed;
  // Keep title prefix if present (e.g. "KH. Jauharul", "Ahmad Zaki")
  return `${words[0]} ${words[1]}`;
}

function getInitials(name: string): string {
  const parts = (name || 'S').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'S';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

const SantriShell: React.FC = () => {
  const {
    profile,
    tugasList,
    submissionsMap,
    toasts,
    dismissToast,
    isAuthenticatedSantri,
    loading,
    loginAsSantri,
    logoutSantri,
    addHafalanSetoran,
  } = useSantri();

  const location = useLocation();
  const navigate = useNavigate();

  // Topbar search & notification popover
  const [searchTerm, setSearchTerm] = useState('');
  const [showNotif, setShowNotif] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);

  // Quick Setoran Hafalan Modal state
  const [showSetoranModal, setShowSetoranModal] = useState(false);
  const [surah, setSurah] = useState('Al-Mulk');
  const [ayatDari, setAyatDari] = useState(1);
  const [ayatSampai, setAyatSampai] = useState(15);
  const [juz, setJuz] = useState(29);
  const [statusSetoran, setStatusSetoran] = useState<'lancar' | 'kurang' | 'ulang'>('lancar');
  const [penyimakNama, setPenyimakNama] = useState('Ustadz Fadly, S.Pd.');
  const [catatanSetoran, setCatatanSetoran] = useState('');
  const [savingSetoran, setSavingSetoran] = useState(false);

  // Login form state (when logged out)
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  // Close notification popover on outside click / Esc
  useEffect(() => {
    if (!showNotif) return;
    const onPointerDown = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotif(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowNotif(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [showNotif]);

  useEffect(() => {
    setAvatarFailed(false);
  }, [profile.foto_url]);

  // Pending/unsubmitted tasks for badge + notifications
  const pendingTugas = useMemo(() => {
    return tugasList.filter((t) => {
      const sub = submissionsMap[t.id];
      return !sub || sub.status === 'draft' || sub.status === 'revisi';
    });
  }, [tugasList, submissionsMap]);

  const pendingTugasCount = pendingTugas.length;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchTerm.trim();
    if (!q) {
      navigate('/santri/tugas');
      return;
    }
    navigate(`/santri/tugas?q=${encodeURIComponent(q)}`);
  };

  const handleQuickSetoranSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSetoran(true);
    const res = await addHafalanSetoran({
      surah,
      ayat_dari: ayatDari,
      ayat_sampai: ayatSampai,
      juz,
      status: statusSetoran,
      penyimak_nama: penyimakNama,
      catatan: catatanSetoran,
    });
    setSavingSetoran(false);
    if (res.ok) {
      setShowSetoranModal(false);
      setCatatanSetoran('');
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    setLoginError(null);
    const res = await loginAsSantri(loginEmail, loginPassword);
    setLoggingIn(false);
    if (!res.ok && res.error) {
      setLoginError(res.error);
    }
  };

  const isHafalanTabActive =
    location.pathname === '/santri/performance' && location.search.includes('tab=hafalan');
  const isPerfMainActive =
    location.pathname === '/santri/performance' && !location.search.includes('tab=hafalan');

  const mobileNavItems = [
    { to: '/santri', end: true, label: 'Dashboard', shortLabel: 'Beranda', icon: LayoutDashboard },
    {
      to: '/santri/tugas',
      end: false,
      label: 'Tugas Saya',
      shortLabel: 'Tugas',
      icon: ClipboardCheck,
      badge: pendingTugasCount > 0 ? pendingTugasCount : undefined,
    },
    {
      to: '/santri/project',
      end: false,
      label: 'Project',
      shortLabel: 'Project',
      icon: FolderKanban,
    },
    { to: '/santri/performance', end: false, label: 'Performance', shortLabel: 'Nilai', icon: BarChart3 },
    { to: '/santri/profile', end: false, label: 'Profil Santri', shortLabel: 'Profil', icon: UserCircle2 },
  ];

  const greeting = useMemo(() => getTimeGreeting(), []);
  const shortName = useMemo(() => getShortDisplayName(profile.full_name), [profile.full_name]);
  const initials = useMemo(() => getInitials(profile.full_name), [profile.full_name]);

  const navLinkClass = (active: boolean) =>
    `flex items-center justify-between px-3.5 py-2.5 rounded-lg text-[13.5px] font-medium transition-colors duration-150 ${
      active
        ? 'bg-[#C4E4DA] text-[#0B3D39] font-semibold'
        : 'text-slate-700 hover:bg-[#DCEEE8]/80 hover:text-[#0B3D39]'
    }`;

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col lg:flex-row pb-20 lg:pb-0">
      {/* ─── SIDEBAR DESKTOP (Dribbble StudyConnect Soft Tinted Shell, PPJM Emerald Identity) ─── */}
      <aside className="hidden lg:flex lg:w-[248px] lg:flex-col lg:fixed lg:inset-y-0 bg-[#EAF5F1] border-r border-[#D6E8E2] z-30 select-none">
        {/* Top Two-Tone Brand Wordmark */}
        <div className="px-5 pt-6 pb-5">
          <Link to="/santri" className="inline-flex items-center gap-2 group focus-visible:outline-none">
            <span className="w-8 h-8 rounded-lg bg-[#115E59] text-white grid place-items-center shrink-0 transition-transform duration-150 group-hover:scale-105">
              <GraduationCap className="w-4 h-4 text-[#F0C24B]" />
            </span>
            <span className="text-[18px] font-extrabold tracking-tight leading-none">
              <span className="text-[#115E59]">Portal</span>
              <span className="text-[#2D9B87]">Santri</span>
            </span>
          </Link>
        </div>

        {/* Grouped Navigation (Main / Library / Account rhythm) */}
        <div className="flex-1 overflow-y-auto px-3.5 pb-4 space-y-5">
          {/* Group 1: Utama */}
          <div>
            <div className="px-3.5 mb-1.5 text-[12px] font-medium text-slate-500">Utama</div>
            <nav aria-label="Menu Utama Santri" className="space-y-0.5">
              <NavLink to="/santri" end className={({ isActive }) => navLinkClass(isActive)}>
                <span className="flex items-center gap-3 min-w-0">
                  <LayoutDashboard className="w-[17px] h-[17px] shrink-0" />
                  <span className="truncate">Dashboard</span>
                </span>
              </NavLink>

              <NavLink to="/santri/tugas" className={({ isActive }) => navLinkClass(isActive)}>
                <span className="flex items-center gap-3 min-w-0">
                  <ClipboardCheck className="w-[17px] h-[17px] shrink-0" />
                  <span className="truncate">Tugas Saya</span>
                </span>
                {pendingTugasCount > 0 && (
                  <span className="px-2 py-0.5 text-[11px] font-bold rounded-full bg-[#115E59] text-white leading-none">
                    {pendingTugasCount}
                  </span>
                )}
              </NavLink>

              <NavLink to="/santri/project" className={({ isActive }) => navLinkClass(isActive)}>
                <span className="flex items-center gap-3 min-w-0">
                  <FolderKanban className="w-[17px] h-[17px] shrink-0" />
                  <span className="truncate">Project</span>
                </span>
              </NavLink>

              <NavLink
                to="/santri/performance?tab=hafalan"
                className={() => navLinkClass(isHafalanTabActive)}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <BookOpenCheck className="w-[17px] h-[17px] shrink-0" />
                  <span className="truncate">Setoran Hafalan</span>
                </span>
              </NavLink>
            </nav>
          </div>

          {/* Group 2: Akademik & Pondok */}
          <div>
            <div className="px-3.5 mb-1.5 text-[12px] font-medium text-slate-500">
              Akademik &amp; Pondok
            </div>
            <nav aria-label="Akademik dan Pondok" className="space-y-0.5">
              <NavLink
                to="/santri/performance"
                end
                className={() => navLinkClass(isPerfMainActive)}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <BarChart3 className="w-[17px] h-[17px] shrink-0" />
                  <span className="truncate">Performa &amp; Nilai</span>
                </span>
              </NavLink>

              <button
                type="button"
                onClick={() => setShowSetoranModal(true)}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-[13.5px] font-medium text-slate-700 hover:bg-[#DCEEE8]/80 hover:text-[#0B3D39] transition-colors duration-150 cursor-pointer text-left"
              >
                <PlusCircle className="w-[17px] h-[17px] shrink-0 text-[#115E59]" />
                <span className="truncate">Catat Setoran</span>
              </button>

              <Link
                to="/santri#jadwal-amaliyah"
                onClick={() => {
                  if (location.pathname === '/santri') {
                    const el = document.getElementById('jadwal-amaliyah');
                    el?.scrollIntoView({ behavior: 'smooth' });
                  }
                }}
                className="flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-[13.5px] font-medium text-slate-700 hover:bg-[#DCEEE8]/80 hover:text-[#0B3D39] transition-colors duration-150"
              >
                <Calendar className="w-[17px] h-[17px] shrink-0" />
                <span className="truncate">Jadwal Amaliyah</span>
              </Link>

              <Link
                to="/"
                className="flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-[13.5px] font-medium text-slate-700 hover:bg-[#DCEEE8]/80 hover:text-[#0B3D39] transition-colors duration-150"
              >
                <Home className="w-[17px] h-[17px] shrink-0" />
                <span className="truncate">Web Publik</span>
              </Link>
            </nav>
          </div>

          {/* Group 3: Akun */}
          <div>
            <div className="px-3.5 mb-1.5 text-[12px] font-medium text-slate-500">Akun</div>
            <nav aria-label="Menu Akun Santri" className="space-y-0.5">
              <NavLink to="/santri/profile" className={({ isActive }) => navLinkClass(isActive)}>
                <span className="flex items-center gap-3 min-w-0">
                  <UserCircle2 className="w-[17px] h-[17px] shrink-0" />
                  <span className="truncate">Profil Santri</span>
                </span>
              </NavLink>

              <button
                type="button"
                onClick={logoutSantri}
                className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-[13.5px] font-medium text-rose-700 hover:bg-rose-100/70 transition-colors duration-150 cursor-pointer text-left"
              >
                <LogOut className="w-[17px] h-[17px] shrink-0" />
                <span className="truncate">Keluar</span>
              </button>
            </nav>
          </div>
        </div>

        {/* Pinned Bottom-Left Student Profile Card */}
        <div className="p-4 border-t border-[#D6E8E2]">
          <button
            type="button"
            onClick={() => navigate('/santri/profile')}
            className="w-full flex items-center gap-3 p-2 rounded-xl hover:bg-[#DCEEE8]/80 transition-colors cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#115E59]"
            title={`${profile.full_name} — Klik untuk membuka profil`}
          >
            {profile.foto_url && !avatarFailed ? (
              <img
                src={profile.foto_url}
                alt={profile.full_name}
                onError={() => setAvatarFailed(true)}
                className="w-10 h-10 rounded-full object-cover border border-[#115E59]/20 shrink-0"
              />
            ) : (
              <span className="w-10 h-10 rounded-full bg-slate-950 text-white text-xs font-extrabold grid place-items-center shrink-0">
                {initials}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <div className="text-[13px] font-bold text-slate-900 truncate leading-snug">
                {profile.full_name}
              </div>
              <div className="text-[11.5px] text-slate-500 truncate leading-snug">
                {profile.kelas || 'Kelas Temporary'} • {profile.hafalan_juz ?? 0} Juz
              </div>
            </div>
          </button>
        </div>
      </aside>

      {/* ─── MAIN CONTENT AREA ─── */}
      <div className="flex-1 lg:pl-[248px] flex flex-col min-w-0 bg-white">
        {/* TOP HEADER BAR (Crisp Single-Row Bordered Bar matching Dribbble StudyConnect) */}
        <div className="sticky top-0 z-20 bg-white/95 backdrop-blur-md px-3 sm:px-6 lg:px-7 pt-3 pb-2">
          <header className="max-w-[1200px] mx-auto flex items-center justify-between gap-3 rounded-xl border border-[#E5ECE9] bg-white px-3.5 sm:px-5 h-[62px]">
            {/* Left: Greeting + Name in Primary Accent */}
            <div className="flex items-center gap-2.5 min-w-0 shrink">
              <Link
                to="/"
                className="lg:hidden w-9 h-9 rounded-lg bg-[#115E59] text-white grid place-items-center shrink-0"
                title="Ke Beranda Web Publik"
                aria-label="Ke Beranda Web Publik"
              >
                <GraduationCap className="w-4 h-4 text-[#F0C24B]" />
              </Link>
              <h1
                className="text-[14px] sm:text-[17px] font-medium text-slate-800 truncate"
                title={`${greeting}, ${profile.full_name}`}
              >
                <span className="sm:hidden font-bold text-[#115E59]">Portal Santri</span>
                <span className="hidden sm:inline">
                  <span>{greeting}, </span>
                  <span className="font-semibold text-[#115E59]">{shortName}</span>{' '}
                  <span aria-hidden="true">👋</span>
                </span>
              </h1>
            </div>

            {/* Center: Global Search Input (Desktop & Tablet) */}
            <form
              onSubmit={handleSearchSubmit}
              className="hidden md:flex items-center flex-1 max-w-[360px] mx-2"
            >
              <div className="relative w-full">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="santri-topbar-search"
                  name="santri-search"
                  type="search"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Cari tugas atau mata pelajaran..."
                  aria-label="Cari tugas atau mata pelajaran"
                  className="w-full h-9 pl-9 pr-3 rounded-lg border border-[#E2E8F0] bg-white text-xs text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#115E59] focus:ring-2 focus:ring-[#115E59]/15 transition-colors"
                />
              </div>
            </form>

            {/* Right: Notification Bell + Compact UserMenu */}
            <div className="flex items-center gap-2 shrink-0">
              <div ref={notifRef} className="relative">
                <button
                  type="button"
                  onClick={() => setShowNotif((prev) => !prev)}
                  aria-label="Notifikasi Tugas dan Setoran"
                  aria-expanded={showNotif}
                  className="relative w-10 h-10 rounded-full grid place-items-center text-slate-600 hover:text-[#115E59] hover:bg-[#EAF5F1] transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#115E59]"
                >
                  <Bell className="w-[19px] h-[19px]" />
                  {pendingTugasCount > 0 && (
                    <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#115E59] ring-2 ring-white" />
                  )}
                </button>

                {showNotif && (
                  <div
                    role="dialog"
                    aria-label="Daftar Notifikasi Santri"
                    className="absolute right-0 top-full mt-2 w-[calc(100vw-2rem)] max-w-[320px] rounded-xl border border-[#E5ECE9] bg-white p-3.5 shadow-lg z-40"
                  >
                    <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-slate-100">
                      <span className="text-xs font-bold text-slate-900">
                        Pengingat Tugas ({pendingTugasCount})
                      </span>
                      <Link
                        to="/santri/tugas"
                        onClick={() => setShowNotif(false)}
                        className="text-[11px] font-semibold text-[#115E59] hover:underline flex items-center gap-1"
                      >
                        <span>Lihat semua</span>
                        <ArrowRight className="w-3 h-3" />
                      </Link>
                    </div>
                    {pendingTugas.length === 0 ? (
                      <p className="text-xs text-slate-500 py-4 text-center">
                        Alhamdulillah, semua tugas sudah dikumpulkan!
                      </p>
                    ) : (
                      <div className="space-y-2 max-h-64 overflow-y-auto">
                        {pendingTugas.slice(0, 4).map((t) => (
                          <Link
                            key={t.id}
                            to={`/santri/tugas/${t.id}`}
                            onClick={() => setShowNotif(false)}
                            className="block p-2.5 rounded-lg border border-slate-100 hover:border-[#115E59]/40 hover:bg-[#EAF5F1]/40 transition-colors"
                          >
                            <div className="text-[11px] font-semibold text-[#115E59] truncate">
                              {t.mapel}
                            </div>
                            <div className="text-xs font-bold text-slate-900 line-clamp-1 mt-0.5">
                              {t.judul}
                            </div>
                            <div className="text-[10.5px] text-slate-500 mt-1 flex items-center gap-1">
                              <Clock className="w-3 h-3" />
                              <span>
                                Batas:{' '}
                                {new Date(t.deadline).toLocaleDateString('id-ID', {
                                  day: 'numeric',
                                  month: 'short',
                                })}
                              </span>
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              <UserMenu variant="compact" />
            </div>
          </header>
        </div>

        {/* Optional Login Banner if Explicitly Logged Out */}
        {!loading && !isAuthenticatedSantri && (
          <div className="max-w-xl mx-auto w-full px-4 pt-4">
            <div className="bg-white rounded-xl border border-[#E5ECE9] p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#115E59] text-white flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5 text-[#F0C24B]" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Masuk ke Portal Santri SMP Plus JM
                  </h2>
                  <p className="text-xs text-slate-500">
                    Gunakan akun santri Anda. Seluruh data dilindungi dengan Row-Level Security.
                  </p>
                </div>
              </div>

              {loginError && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                  {loginError}
                </div>
              )}

              <form onSubmit={handleLoginSubmit} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email Santri
                  </label>
                  <input
                    type="email"
                    required
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#115E59]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kata Sandi
                  </label>
                  <input
                    type="password"
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#115E59]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={loggingIn}
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-lg bg-[#115E59] hover:bg-[#0D4A45] text-white font-semibold text-sm transition-colors cursor-pointer disabled:opacity-50"
                >
                  {loggingIn ? 'Memverifikasi Sesi Santri…' : 'Masuk Portal Santri'}
                </button>
              </form>
            </div>
          </div>
        )}

        {/* Page Content */}
        <main className="flex-1 px-3 sm:px-6 lg:px-7 pt-2 pb-[calc(env(safe-area-inset-bottom)+84px)] lg:pb-10 max-w-[1256px] w-full mx-auto min-w-0">
          <div className="max-w-[1200px] mx-auto w-full min-w-0">
            <Outlet context={{ openSetoranModal: () => setShowSetoranModal(true) } satisfies SantriOutletContext} />
          </div>
        </main>
      </div>

      {/* ─── MOBILE BOTTOM NAVIGATION BAR ─── */}
      <nav
        aria-label="Navigasi Bawah Santri"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white/95 backdrop-blur-md border-t border-[#E5ECE9] px-1 py-1 pb-[env(safe-area-inset-bottom)] flex items-center justify-around shadow-[0_-4px_16px_rgba(15,23,42,0.05)]"
      >
        {mobileNavItems.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.label}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                `relative flex flex-1 flex-col items-center justify-center min-h-[48px] py-1 px-1 rounded-xl text-[10px] font-bold transition-colors ${
                  isActive ? 'text-[#115E59]' : 'text-slate-500 hover:text-slate-800'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <div className={`p-1 rounded-lg transition-colors ${isActive ? 'bg-[#EAF5F1]' : ''}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <span className="truncate max-w-[64px]">{item.shortLabel}</span>
                  {item.badge !== undefined && (
                    <span className="absolute top-1 right-2.5 w-4 h-4 rounded-full bg-[#115E59] text-white text-[9px] font-bold flex items-center justify-center">
                      {item.badge}
                    </span>
                  )}
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* ─── MODAL CATAT SETORAN HAFALAN CEPAT ─── */}
      {showSetoranModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Catat Setoran Hafalan Baru"
          className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white rounded-2xl border border-[#E5ECE9] shadow-xl max-w-md w-full p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#115E59]">
                  Buku Mutabaah Digital
                </span>
                <h3 className="text-base font-bold text-slate-900">Catat Setoran Hafalan Baru</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSetoranModal(false)}
                aria-label="Tutup modal setoran"
                className="w-9 h-9 rounded-lg grid place-items-center text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleQuickSetoranSubmit} className="space-y-3.5">
              <div className="grid grid-cols-3 gap-2.5">
                <div className="col-span-2">
                  <label htmlFor="setoran-surah" className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Surah
                  </label>
                  <input
                    id="setoran-surah"
                    name="surah"
                    type="text"
                    required
                    value={surah}
                    onChange={(e) => setSurah(e.target.value)}
                    placeholder="Contoh: Al-Mulk"
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#115E59]"
                  />
                </div>
                <div>
                  <label htmlFor="setoran-juz" className="block text-xs font-semibold text-slate-700 mb-1">
                    Juz (1–30)
                  </label>
                  <input
                    id="setoran-juz"
                    name="juz"
                    type="number"
                    min={1}
                    max={30}
                    required
                    value={juz}
                    onChange={(e) => setJuz(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#115E59]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="setoran-ayat-dari" className="block text-xs font-semibold text-slate-700 mb-1">
                    Dari Ayat
                  </label>
                  <input
                    id="setoran-ayat-dari"
                    name="ayat_dari"
                    type="number"
                    min={1}
                    required
                    value={ayatDari}
                    onChange={(e) => setAyatDari(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#115E59]"
                  />
                </div>
                <div>
                  <label htmlFor="setoran-ayat-sampai" className="block text-xs font-semibold text-slate-700 mb-1">
                    Sampai Ayat
                  </label>
                  <input
                    id="setoran-ayat-sampai"
                    name="ayat_sampai"
                    type="number"
                    min={1}
                    required
                    value={ayatSampai}
                    onChange={(e) => setAyatSampai(Number(e.target.value))}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#115E59]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Status Kelancaran Setoran
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'lancar', label: 'Lancar', cls: 'border-emerald-500 bg-emerald-50 text-emerald-900' },
                      { id: 'kurang', label: 'Kurang', cls: 'border-amber-500 bg-amber-50 text-amber-900' },
                      { id: 'ulang', label: 'Ulang', cls: 'border-rose-500 bg-rose-50 text-rose-900' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setStatusSetoran(opt.id)}
                      className={`py-2 px-2.5 rounded-lg border text-xs font-bold transition-colors cursor-pointer ${
                        statusSetoran === opt.id
                          ? opt.cls
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Musyrif / Ustadz Penyimak
                </label>
                <input
                  type="text"
                  value={penyimakNama}
                  onChange={(e) => setPenyimakNama(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#115E59]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Catatan Tajwid / Murojaah (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={catatanSetoran}
                  onChange={(e) => setCatatanSetoran(e.target.value)}
                  placeholder="Contoh: Perhatikan mad wajib pada ayat 8..."
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:border-[#115E59]"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowSetoranModal(false)}
                  className="min-h-[40px] px-4 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingSetoran}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-[#115E59] hover:bg-[#0D4A45] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                >
                  {savingSetoran ? 'Menyimpan…' : 'Simpan Setoran'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── TOAST NOTIFICATIONS ─── */}
      <div className="fixed bottom-20 lg:bottom-6 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`pointer-events-auto flex items-start gap-3 p-3.5 rounded-xl border shadow-lg backdrop-blur-md transition-all ${
              t.type === 'error'
                ? 'bg-rose-950/95 border-rose-700 text-white'
                : t.type === 'info'
                ? 'bg-slate-900/95 border-slate-700 text-white'
                : 'bg-[#115E59]/95 border-emerald-600 text-white'
            }`}
          >
            {t.type === 'error' ? (
              <AlertCircle className="w-5 h-5 text-rose-300 shrink-0 mt-0.5" />
            ) : t.type === 'info' ? (
              <Info className="w-5 h-5 text-sky-300 shrink-0 mt-0.5" />
            ) : (
              <CheckCircle2 className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
            )}
            <div className="flex-1 min-w-0">
              <div className="text-xs font-bold">{t.title}</div>
              {t.message && <div className="text-[11px] text-white/85 mt-0.5">{t.message}</div>}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Tutup notifikasi"
              className="text-white/70 hover:text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};

export const SantriLayout: React.FC = () => (
  <SantriProvider>
    <SantriShell />
  </SantriProvider>
);
export default SantriLayout;
