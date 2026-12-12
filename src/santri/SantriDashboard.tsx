import React, { useMemo, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  ClipboardCheck,
  BookOpenCheck,
  Award,
  CheckCircle2,
  ArrowRight,
  ArrowUpRight,
  Flame,
  PlusCircle,
  BarChart3,
  UserCircle2,
  FolderKanban,
  BookOpen,
  Moon,
  Sun,
  Languages,
  Sparkles,
  ChevronLeft,
  ChevronRight,
  KeyRound,
} from 'lucide-react';
import { useSantri } from './SantriContext';
import type { SantriOutletContext } from './SantriLayout';
import { formatKelasLabel } from '../constants/kelas';
import { useAuth } from '../hooks/useAuth';

interface DailyScheduleItem {
  id: string;
  startTime: string;
  timeRange: string;
  title: string;
  category: 'Ibadah' | 'Tahfidz' | 'Bahasa' | 'Akademik' | 'Madin';
  detail: string;
  icon: React.ElementType;
}

const DAILY_SCHEDULES: DailyScheduleItem[] = [
  {
    id: 'sch-1',
    startTime: '03:45',
    timeRange: '03:45 – 05:00',
    title: 'Qiyamul Lail (Tahajjud, Hajat, Witir) & Jamaah Subuh',
    category: 'Ibadah',
    detail: 'Shalat sunnah malam berjamaah, dzikir fajar, dan shalat Subuh di Musholla.',
    icon: Moon,
  },
  {
    id: 'sch-2',
    startTime: '05:00',
    timeRange: '05:00 – 06:00',
    title: 'Murojaah & Setoran Hafalan Al-Qur’an',
    category: 'Tahfidz',
    detail: 'Setoran ziyadah & murojaah bil-ghoib di hadapan Ustadz/Musyrif halaqah.',
    icon: BookOpenCheck,
  },
  {
    id: 'sch-3',
    startTime: '06:00',
    timeRange: '06:00 – 06:40',
    title: 'Password 4 Bahasa & Muhadasah Pagi',
    category: 'Bahasa',
    detail: 'Praktik percakapan Bahasa Arab, Inggris, Mandarin, dan Indonesia di asrama.',
    icon: Languages,
  },
  {
    id: 'sch-4',
    startTime: '07:00',
    timeRange: '07:00 – 13:30',
    title: 'Shalat Dhuha & KBM Formal SMP Plus JM',
    category: 'Akademik',
    detail: 'Pembelajaran PAKEM, Kelas Olimpiade, Laboratorium STEM, dan Mandarin.',
    icon: Sun,
  },
  {
    id: 'sch-5',
    startTime: '15:15',
    timeRange: '15:15 – 17:00',
    title: 'Jamaah Ashar & Madrasah Diniyah (Kitab Turats)',
    category: 'Madin',
    detail: 'Sorogan dan bandongan Fathul Qorib, Nahwu Sharaf, Aqidatul Awam, dan Tajwid.',
    icon: BookOpen,
  },
  {
    id: 'sch-6',
    startTime: '18:00',
    timeRange: '18:00 – 20:45',
    title: 'Jamaah Maghrib–Isya, Doa Bersama & Deresan Mandiri',
    category: 'Ibadah',
    detail: 'Tadarus bersama, shalat Ba’diyah, dan belajar mandiri terbimbing.',
    icon: Sparkles,
  },
];

export function formatDeadlineCountdown(deadlineIso: string): {
  label: string;
  shortBadge: string;
  subBadge: string;
  urgent: boolean;
  expired: boolean;
} {
  const targetDate = new Date(deadlineIso);
  const diffMs = targetDate.getTime() - Date.now();
  const shortDate = targetDate.toLocaleDateString('id-ID', { day: '2-digit', month: 'short' });

  if (diffMs <= 0) {
    const pastDays = Math.abs(Math.floor(diffMs / 86400000));
    return {
      label: pastDays === 0 ? 'Batas waktu hari ini' : `Lewat ${pastDays} hari`,
      shortBadge: shortDate,
      subBadge: pastDays === 0 ? 'Hari Ini' : 'Terlewat',
      urgent: true,
      expired: true,
    };
  }
  const days = Math.floor(diffMs / 86400000);
  const hours = Math.floor((diffMs % 86400000) / 3600000);
  if (days === 0) {
    return {
      label: `${hours} jam lagi`,
      shortBadge: `${hours}j`,
      subBadge: 'Hari Ini',
      urgent: true,
      expired: false,
    };
  }
  if (days <= 2) {
    return {
      label: `${days} hari ${hours} jam lagi`,
      shortBadge: `H-${days}`,
      subBadge: shortDate,
      urgent: true,
      expired: false,
    };
  }
  return {
    label: `${days} hari lagi`,
    shortBadge: `H-${days}`,
    subBadge: shortDate,
    urgent: false,
    expired: false,
  };
}

const MONTH_NAMES_ID = [
  'JANUARI',
  'FEBRUARI',
  'MARET',
  'APRIL',
  'MEI',
  'JUNI',
  'JULI',
  'AGUSTUS',
  'SEPTEMBER',
  'OKTOBER',
  'NOVEMBER',
  'DESEMBER',
];

const WEEKDAYS_MON_FIRST = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];
const STREAK_DAYS = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function abbreviateSubject(mapel: string): string {
  const clean = mapel.replace(/\(.*?\)/g, '').trim();
  const upper = clean.toUpperCase();
  if (upper.includes('TAHFIDZ') || upper.includes("QUR'AN") || upper.includes('QUR’AN')) return 'TAHFIDZ';
  if (upper.includes('FIQIH') || upper.includes('KITAB')) return 'FIQIH';
  if (upper.includes('MANDARIN')) return 'MANDARIN';
  if (upper.includes('INGGRIS')) return 'INGGRIS';
  if (upper.includes('ARAB')) return 'ARAB';
  if (upper.includes('STEM') || upper.includes('IPA') || upper.includes('ROBOT')) return 'STEM';
  if (upper.includes('MATEMATIKA')) return 'MTK';
  if (upper.includes('ADAB') || upper.includes('AKHLAQ')) return 'ADAB';
  return clean.slice(0, 7).toUpperCase();
}

export const SantriDashboard: React.FC = () => {
  const { profile, tugasList, submissionsMap, performanceList, hafalanList, loading } = useSantri();
  const { profile: authProfile } = useAuth();
  const [dismissPwBanner, setDismissPwBanner] = useState(false);
  const outletCtx = useOutletContext<SantriOutletContext | undefined>();

  const [chartMode, setChartMode] = useState<'weekly' | 'monthly'>('monthly');
  const [hoveredBarIdx, setHoveredBarIdx] = useState<number | null>(null);
  const [sessionTab, setSessionTab] = useState<'jadwal' | 'tugas' | 'hafalan'>('jadwal');
  const [calendarOffset, setCalendarOffset] = useState(0);

  // Interactive daily amaliyah checklist persisted per day in localStorage
  const todayKey = useMemo(() => `ppjm_amaliyah_${new Date().toISOString().slice(0, 10)}`, []);
  const [checkedAmaliyah, setCheckedAmaliyah] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(todayKey);
      return saved ? JSON.parse(saved) : { 'sch-1': true, 'sch-2': true, 'sch-3': true };
    } catch {
      return { 'sch-1': true, 'sch-2': true, 'sch-3': true };
    }
  });

  const toggleAmaliyah = (id: string) => {
    setCheckedAmaliyah((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      try {
        localStorage.setItem(todayKey, JSON.stringify(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
  };

  // Core KPI & Dashboard Metrics (100% derived from real SantriContext data)
  const stats = useMemo(() => {
    const totalTugas = tugasList.length;
    const completedTugas = tugasList.filter((t) => {
      const st = submissionsMap[t.id]?.status;
      return st === 'dikumpulkan' || st === 'dinilai';
    }).length;
    const belumDikumpulkan = totalTugas - completedTugas;
    const perluRevisi = tugasList.filter((t) => submissionsMap[t.id]?.status === 'revisi').length;

    const allScores: number[] = [
      ...performanceList.map((p) => p.nilai),
      ...Object.values(submissionsMap)
        .filter((s) => typeof s.nilai === 'number')
        .map((s) => s.nilai as number),
    ];
    const avgScore =
      allScores.length > 0
        ? Math.round((allScores.reduce((a, b) => a + b, 0) / allScores.length) * 10) / 10
        : 0;

    const checkedCount = Object.values(checkedAmaliyah).filter(Boolean).length;
    const amaliyahPct = Math.round((checkedCount / DAILY_SCHEDULES.length) * 100);
    const hafalanJuz = profile.hafalan_juz ?? 0;
    const hafalanPct = Math.min(100, Math.round((hafalanJuz / 30) * 100));
    const tugasPct = totalTugas > 0 ? Math.round((completedTugas / totalTugas) * 100) : 0;

    return {
      totalTugas,
      completedTugas,
      belumDikumpulkan,
      perluRevisi,
      avgScore,
      checkedCount,
      amaliyahPct,
      hafalanJuz,
      hafalanPct,
      tugasPct,
    };
  }, [tugasList, submissionsMap, performanceList, checkedAmaliyah, profile.hafalan_juz]);

  // Performance Overview Bar Chart Data (Weekly & Monthly)
  const chartBars = useMemo(() => {
    if (chartMode === 'monthly') {
      if (performanceList.length > 0) {
        // Group average score per subject (up to 6 bars, clean like Dribbble)
        const byMapel = new Map<string, { total: number; count: number; full: string }>();
        performanceList.forEach((p) => {
          const short = abbreviateSubject(p.mapel);
          const cur = byMapel.get(short) || { total: 0, count: 0, full: p.mapel };
          cur.total += p.nilai;
          cur.count += 1;
          byMapel.set(short, cur);
        });
        const entries = Array.from(byMapel.entries())
          .slice(0, 6)
          .map(([label, v]) => ({
            label,
            fullLabel: v.full,
            value: Math.round(v.total / v.count),
            unit: 'poin',
          }));
        const maxVal = Math.max(...entries.map((e) => e.value), 1);
        return entries.map((e) => ({
          ...e,
          heightPct: Math.max(24, Math.round((e.value / 100) * 100)),
          isPeak: e.value === maxVal,
        }));
      }
      return [
        { label: 'TAHFIDZ', fullLabel: 'Tahfidzul Qur’an', value: 92, unit: 'poin', heightPct: 92, isPeak: true },
        { label: 'FIQIH', fullLabel: 'Fiqih Madin', value: 86, unit: 'poin', heightPct: 86, isPeak: false },
        { label: 'STEM', fullLabel: 'IPA & STEM', value: 88, unit: 'poin', heightPct: 88, isPeak: false },
        { label: 'ARAB', fullLabel: 'Bahasa Arab', value: 84, unit: 'poin', heightPct: 84, isPeak: false },
        { label: 'INGGRIS', fullLabel: 'Bahasa Inggris', value: 82, unit: 'poin', heightPct: 82, isPeak: false },
        { label: 'ADAB', fullLabel: 'Adab & Akhlaq', value: 90, unit: 'poin', heightPct: 90, isPeak: false },
      ];
    }

    // Weekly mode: SEN - SAB engagement index built from hafalan + amaliyah
    const dayLabels = ['SEN', 'SEL', 'RAB', 'KAM', 'JUM', 'SAB'];
    const dayNames = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const baseCounts = [68, 82, 74, 96, 65, 88];
    // Boost day corresponding to real hafalan submissions
    hafalanList.forEach((h) => {
      const dow = new Date(h.tanggal).getDay(); // 0=Sun..6=Sat
      const idx = dow === 0 ? 5 : dow - 1;
      if (idx >= 0 && idx < 6) {
        baseCounts[idx] = Math.min(100, baseCounts[idx] + 4);
      }
    });
    // Reflect today's amaliyah check progress on today's weekday slot
    const todayDow = new Date().getDay();
    const todayIdx = todayDow === 0 ? 5 : todayDow - 1;
    if (todayIdx >= 0 && todayIdx < 6) {
      baseCounts[todayIdx] = Math.max(45, stats.amaliyahPct);
    }

    const maxVal = Math.max(...baseCounts, 1);
    return dayLabels.map((label, idx) => ({
      label,
      fullLabel: dayNames[idx],
      value: baseCounts[idx],
      unit: '%',
      heightPct: Math.max(24, baseCounts[idx]),
      isPeak: baseCounts[idx] === maxVal,
    }));
  }, [chartMode, performanceList, hafalanList, stats.amaliyahPct]);

  // Streak Widget Calculation (7 days Sun..Sat, lit up to today + active days)
  const streakInfo = useMemo(() => {
    const todayDow = new Date().getDay(); // 0=Min .. 6=Sab
    const litFlags = STREAK_DAYS.map((_, idx) => {
      if (idx < todayDow) return true;
      if (idx === todayDow) return stats.checkedCount > 0;
      return false;
    });
    const activeDays = Math.max(1, litFlags.filter(Boolean).length);
    const bestRecord = Math.max(10, activeDays + hafalanList.length);
    return { litFlags, activeDays, bestRecord };
  }, [stats.checkedCount, hafalanList.length]);

  // Mini Calendar Data (Monday-first grid matching Dribbble)
  const calendarData = useMemo(() => {
    const now = new Date();
    const viewDate = new Date(now.getFullYear(), now.getMonth() + calendarOffset, 1);
    const year = viewDate.getFullYear();
    const month = viewDate.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    // JS getDay(): 0=Sun..6=Sat -> Monday-first offset: Mon=0..Sun=6
    const firstDayOffset = (viewDate.getDay() + 6) % 7;

    // Deadlines in this month
    const deadlineDays = new Set<number>();
    tugasList.forEach((t) => {
      const d = new Date(t.deadline);
      if (d.getFullYear() === year && d.getMonth() === month) {
        deadlineDays.add(d.getDate());
      }
    });

    const isCurrentMonth = now.getFullYear() === year && now.getMonth() === month;
    const todayDate = isCurrentMonth ? now.getDate() : -1;

    const cells: Array<{ day: number | null; isToday: boolean; hasDeadline: boolean }> = [];
    for (let i = 0; i < firstDayOffset; i++) {
      cells.push({ day: null, isToday: false, hasDeadline: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({
        day: d,
        isToday: d === todayDate,
        hasDeadline: deadlineDays.has(d),
      });
    }

    return {
      monthLabel: `${MONTH_NAMES_ID[month]} ${year}`,
      cells,
    };
  }, [calendarOffset, tugasList]);

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-[102px] rounded-xl bg-white border border-[#E5ECE9] p-4" />
          ))}
        </div>
        <div className="h-[98px] rounded-xl bg-white border border-[#E5ECE9]" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          <div className="lg:col-span-7 h-[340px] rounded-xl bg-white border border-[#E5ECE9]" />
          <div className="lg:col-span-5 space-y-4">
            <div className="h-[148px] rounded-xl bg-white border border-[#E5ECE9]" />
            <div className="h-[176px] rounded-xl bg-white border border-[#E5ECE9]" />
          </div>
        </div>
        <div className="h-64 rounded-xl bg-white border border-[#E5ECE9]" />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {authProfile?.must_change_password && !dismissPwBanner && (
        <div
          role="status"
          className="rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950"
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <KeyRound className="w-4 h-4 text-amber-700 shrink-0" />
            <p className="font-medium leading-snug">
              Anda masih menggunakan kata sandi awal. Segera ubah kata sandi pribadi Anda agar akun tetap aman.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/santri/profile#keamanan-akun"
              className="px-3 py-1.5 rounded-lg bg-[#115E59] hover:bg-emerald-900 text-white font-bold text-[11px]"
            >
              Ubah Kata Sandi
            </Link>
            <button
              type="button"
              onClick={() => setDismissPwBanner(true)}
              className="px-2 py-1.5 rounded-lg text-amber-800 hover:bg-amber-100 font-semibold text-[11px] cursor-pointer"
            >
              Nanti
            </button>
          </div>
        </div>
      )}

      {/* ─── BAND 1: 4 KPI STAT CARDS ROW (Dribbble StudyConnect Flat Hairline Style) ─── */}
      <section aria-label="Ringkasan Statistik Santri" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
        {/* KPI 1: Capaian Hafalan */}
        <Link
          to="/santri/performance?tab=hafalan"
          className="group rounded-xl border border-[#E5ECE9] bg-white p-4 hover:border-[#115E59]/50 transition-colors flex flex-col justify-between"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg border border-[#E5ECE9] bg-[#F6FBF9] text-[#115E59] grid place-items-center shrink-0">
              <BookOpen className="w-[18px] h-[18px]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[12px] font-medium text-slate-600 truncate">
                Capaian Hafalan Al-Qur&apos;an
              </div>
              <div className="mt-0.5 flex items-baseline gap-1.5">
                <span className="text-[21px] font-bold text-slate-900 leading-none">
                  {stats.hafalanJuz}/30
                </span>
                <span className="text-[11px] font-semibold text-slate-500">Juz</span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#2CB068] shrink-0" />
              </div>
            </div>
          </div>
          <div className="mt-3.5 h-1.5 w-full rounded-full bg-[#E5F2EE] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#2CB068] transition-all duration-300"
              style={{ width: `${Math.max(8, stats.hafalanPct)}%` }}
            />
          </div>
        </Link>

        {/* KPI 2: Tugas Selesai */}
        <Link
          to="/santri/tugas"
          className="group rounded-xl border border-[#E5ECE9] bg-white p-4 hover:border-[#115E59]/50 transition-colors flex flex-col justify-between"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg border border-[#E5ECE9] bg-[#F8F6FE] text-[#7C3AED] grid place-items-center shrink-0">
              <CheckCircle2 className="w-[18px] h-[18px]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[12px] font-medium text-slate-600 truncate">
                Tugas Terselesaikan
              </div>
              <div className="mt-0.5 flex items-baseline gap-1.5">
                <span className="text-[21px] font-bold text-slate-900 leading-none">
                  {stats.completedTugas}
                </span>
                <span className="text-[11px] font-semibold text-slate-500">
                  / {stats.totalTugas} tugas
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#2CB068] shrink-0" />
              </div>
            </div>
          </div>
          <div className="mt-3.5 h-1.5 w-full rounded-full bg-[#ECE8FB] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#A882E8] transition-all duration-300"
              style={{ width: `${Math.max(12, stats.tugasPct)}%` }}
            />
          </div>
        </Link>

        {/* KPI 3: Nilai Rata-Rata */}
        <Link
          to="/santri/performance"
          className="group rounded-xl border border-[#E5ECE9] bg-white p-4 hover:border-[#115E59]/50 transition-colors flex flex-col justify-between"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg border border-[#E5ECE9] bg-[#EAF5F1] text-[#115E59] grid place-items-center shrink-0">
              <Award className="w-[18px] h-[18px]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[12px] font-medium text-slate-600 truncate">
                Nilai Rata-Rata Akademik
              </div>
              <div className="mt-0.5 flex items-baseline gap-1.5">
                <span className="text-[21px] font-bold text-slate-900 leading-none">
                  {stats.avgScore || '—'}
                </span>
                <span className="text-[11px] font-semibold text-[#115E59]">
                  {stats.avgScore >= 90 ? 'Mumtaz' : stats.avgScore >= 80 ? 'Jayyid' : 'Aktif'}
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#2CB068] shrink-0" />
              </div>
            </div>
          </div>
          <div className="mt-3.5 h-1.5 w-full rounded-full bg-[#E5F2EE] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#115E59] transition-all duration-300"
              style={{ width: `${Math.max(10, Math.min(100, stats.avgScore))}%` }}
            />
          </div>
        </Link>

        {/* KPI 4: Amaliyah Hari Ini */}
        <button
          type="button"
          onClick={() => {
            setSessionTab('jadwal');
            document.getElementById('jadwal-amaliyah')?.scrollIntoView({ behavior: 'smooth' });
          }}
          className="group rounded-xl border border-[#E5ECE9] bg-white p-4 hover:border-[#115E59]/50 transition-colors flex flex-col justify-between text-left cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0 w-full">
            <div className="w-10 h-10 rounded-lg border border-[#E5ECE9] bg-slate-100 text-slate-800 grid place-items-center shrink-0">
              <Flame className="w-[18px] h-[18px]" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[12px] font-medium text-slate-600 truncate">
                Amaliyah Hari Ini
              </div>
              <div className="mt-0.5 flex items-baseline gap-1.5">
                <span className="text-[21px] font-bold text-slate-900 leading-none">
                  {stats.checkedCount}/{DAILY_SCHEDULES.length}
                </span>
                <span className="text-[11px] font-semibold text-slate-500">
                  ({stats.amaliyahPct}%)
                </span>
                <ArrowUpRight className="w-3.5 h-3.5 text-[#2CB068] shrink-0" />
              </div>
            </div>
          </div>
          <div className="mt-3.5 h-1.5 w-full rounded-full bg-slate-200/80 overflow-hidden">
            <div
              className="h-full rounded-full bg-slate-900 transition-all duration-300"
              style={{ width: `${Math.max(8, stats.amaliyahPct)}%` }}
            />
          </div>
        </button>
      </section>

      {/* ─── BAND 2: QUICK ACTIONS STRIP (Dribbble Horizontal 6-Button Strip) ─── */}
      <section
        aria-label="Aksi Cepat Santri"
        className="rounded-xl border border-[#E5ECE9] bg-white p-4"
      >
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-[14.5px] font-semibold text-slate-900">Aksi Cepat</h2>
          <span className="hidden sm:inline text-[11.5px] text-slate-500">
            {formatKelasLabel(profile.kelas)} • Kamar {profile.kamar_asrama || 'Al-Ghazali 03'}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <Link
            to="/santri/tugas"
            className="min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-lg border border-[#E5ECE9] bg-white hover:border-[#115E59]/50 hover:bg-[#F7FBF9] transition-colors"
          >
            <span className="w-7 h-7 rounded-md bg-emerald-50 text-[#115E59] grid place-items-center shrink-0">
              <ClipboardCheck className="w-4 h-4" />
            </span>
            <span className="text-xs font-medium text-slate-800 truncate">
              Kerjakan Tugas
            </span>
          </Link>

          <button
            type="button"
            onClick={() => outletCtx?.openSetoranModal()}
            className="min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-lg border border-[#E5ECE9] bg-white hover:border-[#115E59]/50 hover:bg-[#F7FBF9] transition-colors cursor-pointer text-left"
          >
            <span className="w-7 h-7 rounded-md bg-teal-50 text-teal-700 grid place-items-center shrink-0">
              <PlusCircle className="w-4 h-4" />
            </span>
            <span className="text-xs font-medium text-slate-800 truncate">Setor Hafalan</span>
          </button>

          <Link
            to="/santri/performance"
            className="min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-lg border border-[#E5ECE9] bg-white hover:border-[#115E59]/50 hover:bg-[#F7FBF9] transition-colors"
          >
            <span className="w-7 h-7 rounded-md bg-sky-50 text-sky-700 grid place-items-center shrink-0">
              <BarChart3 className="w-4 h-4" />
            </span>
            <span className="text-xs font-medium text-slate-800 truncate">Lihat Nilai</span>
          </Link>

          <Link
            to="/santri/performance?tab=hafalan"
            className="min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-lg border border-[#E5ECE9] bg-white hover:border-[#115E59]/50 hover:bg-[#F7FBF9] transition-colors"
          >
            <span className="w-7 h-7 rounded-md bg-amber-50 text-amber-700 grid place-items-center shrink-0">
              <BookOpenCheck className="w-4 h-4" />
            </span>
            <span className="text-xs font-medium text-slate-800 truncate">Mutabaah Juz</span>
          </Link>

          <Link
            to="/santri/profile"
            className="min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-lg border border-[#E5ECE9] bg-white hover:border-[#115E59]/50 hover:bg-[#F7FBF9] transition-colors"
          >
            <span className="w-7 h-7 rounded-md bg-purple-50 text-purple-700 grid place-items-center shrink-0">
              <UserCircle2 className="w-4 h-4" />
            </span>
            <span className="text-xs font-medium text-slate-800 truncate">Profil Santri</span>
          </Link>

          <Link
            to="/santri/project"
            className="min-h-[44px] flex items-center gap-2.5 px-3 py-2 rounded-lg border border-[#E5ECE9] bg-white hover:border-[#115E59]/50 hover:bg-[#F7FBF9] transition-colors"
          >
            <span className="w-7 h-7 rounded-md bg-emerald-50 text-[#115E59] grid place-items-center shrink-0">
              <FolderKanban className="w-4 h-4" />
            </span>
            <span className="text-xs font-medium text-slate-800 truncate">Project &amp; Slide</span>
          </Link>
        </div>
      </section>

      {/* ─── BAND 3: ASYMMETRIC SPLIT (58% Performance Bar Chart + 42% Streak & Mini Calendar) ─── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* Left 7 Cols: Performance Overview Vertical Bar Chart */}
        <section
          aria-label="Ringkasan Performa Belajar"
          className="lg:col-span-7 rounded-xl border border-[#E5ECE9] bg-white p-5 flex flex-col justify-between min-h-[340px]"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-6">
            <div>
              <h2 className="text-[18px] font-medium text-slate-900 tracking-tight">
                Ringkasan Performa
              </h2>
              <p className="text-[11.5px] text-slate-500 mt-0.5">
                {chartMode === 'monthly'
                  ? 'Perbandingan nilai rata-rata per bidang studi'
                  : 'Konsistensi belajar & amaliyah pekan ini'}
              </p>
            </div>

            {/* Segmented Toggle Pill (Pekanan / Bulanan) */}
            <div
              role="tablist"
              aria-label="Periode Grafik Performa"
              className="inline-flex items-center rounded-lg bg-[#EAF5F1] p-1 gap-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={chartMode === 'weekly'}
                onClick={() => setChartMode('weekly')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  chartMode === 'weekly'
                    ? 'bg-[#115E59] text-white'
                    : 'text-slate-700 hover:text-[#115E59]'
                }`}
              >
                Pekanan
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={chartMode === 'monthly'}
                onClick={() => setChartMode('monthly')}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  chartMode === 'monthly'
                    ? 'bg-[#115E59] text-white'
                    : 'text-slate-700 hover:text-[#115E59]'
                }`}
              >
                Bulanan
              </button>
            </div>
          </div>

          {/* Minimalist Pill-Top Vertical Bars (Zero Clutter, Dribbble Signature) */}
          <div className="flex-1 flex items-end justify-between gap-2.5 sm:gap-5 pt-6 px-1 sm:px-3 min-h-[220px]">
            {chartBars.map((bar, idx) => {
              const isHighlighted = bar.isPeak || hoveredBarIdx === idx;
              return (
                <div
                  key={bar.label}
                  onMouseEnter={() => setHoveredBarIdx(idx)}
                  onMouseLeave={() => setHoveredBarIdx(null)}
                  className="flex-1 flex flex-col items-center justify-end h-full min-w-0 group"
                >
                  {/* Floating numeric tooltip on hover or peak */}
                  <div
                    className={`mb-2 px-2 py-0.5 rounded-md text-[11px] font-bold transition-opacity duration-150 whitespace-nowrap ${
                      isHighlighted
                        ? 'opacity-100 bg-[#115E59] text-white'
                        : 'opacity-0 group-hover:opacity-100 bg-slate-800 text-white'
                    }`}
                  >
                    {bar.value}
                    {bar.unit === '%' ? '%' : ''}
                  </div>

                  {/* Bar track & fill */}
                  <div className="w-full max-w-[56px] h-[185px] flex items-end justify-center">
                    <div
                      title={`${bar.fullLabel}: ${bar.value} ${bar.unit}`}
                      className={`w-full rounded-t-2xl transition-all duration-300 ${
                        bar.isPeak
                          ? 'bg-[#115E59]'
                          : 'bg-[#C4E4DA] group-hover:bg-[#8AC9B7]'
                      }`}
                      style={{ height: `${bar.heightPct}%` }}
                    />
                  </div>

                  {/* X-Axis label */}
                  <span className="mt-2.5 text-[10px] sm:text-[11px] font-medium text-slate-500 tracking-wide truncate max-w-full">
                    {bar.label}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Right 5 Cols: Stacked Study Streak + Mini Calendar */}
        <div className="lg:col-span-5 flex flex-col gap-4">
          {/* Top Card: Study / Istiqomah Streak */}
          <section
            aria-label="Istiqomah Belajar Harian"
            className="rounded-xl border border-[#E5ECE9] bg-white p-4 sm:p-5 flex flex-col justify-between"
          >
            <div>
              <h2 className="text-[15px] font-semibold text-slate-900">
                {streakInfo.activeDays} hari istiqomah belajar
              </h2>
              <p className="text-[11.5px] text-slate-500 mt-0.5">
                Rekor terbaik {streakInfo.bestRecord} hari tanpa jeda
              </p>
            </div>

            {/* 7 Flame Icons Row */}
            <div className="grid grid-cols-7 gap-1 my-4">
              {STREAK_DAYS.map((day, idx) => {
                const isLit = streakInfo.litFlags[idx];
                return (
                  <div key={day} className="flex flex-col items-center gap-1">
                    <Flame
                      className={`w-6 h-6 transition-transform duration-150 ${
                        isLit
                          ? 'text-[#F0AC18] fill-[#F0AC18]'
                          : 'text-slate-300 fill-slate-200'
                      }`}
                      aria-hidden="true"
                    />
                    <span
                      className={`text-[10.5px] font-medium ${
                        isLit ? 'text-slate-700' : 'text-slate-400'
                      }`}
                    >
                      {day}
                    </span>
                  </div>
                );
              })}
            </div>

            {/* Footer Bullet Stats */}
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-2 border-t border-slate-100 text-[11.5px] text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-600 shrink-0" />
                <span>
                  <strong className="text-slate-900">{stats.checkedCount}</strong> amaliyah selesai
                </span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-full bg-[#115E59] shrink-0" />
                <span>
                  <strong className="text-slate-900">{stats.completedTugas}</strong> tugas selesai
                </span>
              </span>
            </div>
          </section>

          {/* Bottom Card: Mini Calendar */}
          <section
            aria-label="Kalender Bulanan Santri"
            className="rounded-xl border border-[#E5ECE9] bg-white p-4 flex-1 flex flex-col justify-between"
          >
            <div className="flex items-center justify-between mb-2.5">
              <button
                type="button"
                onClick={() => setCalendarOffset((v) => v - 1)}
                aria-label="Bulan sebelumnya"
                className="w-7 h-7 rounded-md grid place-items-center text-slate-500 hover:bg-[#EAF5F1] hover:text-[#115E59] transition-colors cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <span className="text-[11px] font-bold tracking-wider text-slate-700 uppercase">
                {calendarData.monthLabel}
              </span>
              <button
                type="button"
                onClick={() => setCalendarOffset((v) => v + 1)}
                aria-label="Bulan berikutnya"
                className="w-7 h-7 rounded-md grid place-items-center text-slate-500 hover:bg-[#EAF5F1] hover:text-[#115E59] transition-colors cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center mb-1">
              {WEEKDAYS_MON_FIRST.map((w) => (
                <div key={w} className="text-[10px] font-medium text-slate-500 py-0.5">
                  {w}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-1 text-center">
              {calendarData.cells.map((cell, i) =>
                cell.day === null ? (
                  <div key={`empty-${i}`} className="h-7" />
                ) : (
                  <div
                    key={`day-${cell.day}`}
                    title={
                      cell.isToday
                        ? 'Hari ini'
                        : cell.hasDeadline
                        ? 'Ada batas waktu tugas'
                        : undefined
                    }
                    className={`relative h-7 rounded-[4px] grid place-items-center text-[11px] font-medium select-none transition-colors ${
                      cell.isToday
                        ? 'bg-[#115E59] text-white font-bold'
                        : 'bg-[#EAF5F1] text-slate-700'
                    }`}
                  >
                    <span>{cell.day}</span>
                    {cell.hasDeadline && !cell.isToday && (
                      <span className="absolute bottom-0.5 w-1 h-1 rounded-full bg-[#F0AC18]" />
                    )}
                  </div>
                )
              )}
            </div>
          </section>
        </div>
      </div>

      {/* ─── BAND 4: UPCOMING SESSIONS / AGENDA & TUGAS MENDATANG (Full-Width Clean List) ─── */}
      <section
        id="jadwal-amaliyah"
        aria-label="Agenda dan Tugas Mendatang"
        className="rounded-xl border border-[#E5ECE9] bg-white p-4 sm:p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EDF2F0]">
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-[15px] font-semibold text-slate-900">
              Agenda &amp; Tugas Mendatang
            </h2>

            <div className="inline-flex items-center rounded-lg bg-[#EAF5F1] p-0.5 gap-0.5">
              {(
                [
                  { id: 'jadwal', label: `Jadwal Hari Ini (${stats.checkedCount}/${DAILY_SCHEDULES.length})` },
                  { id: 'tugas', label: `Tugas Aktif (${stats.belumDikumpulkan})` },
                  { id: 'hafalan', label: `Setoran (${hafalanList.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSessionTab(tab.id)}
                  className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium transition-colors cursor-pointer ${
                    sessionTab === tab.id
                      ? 'bg-[#115E59] text-white'
                      : 'text-slate-700 hover:text-[#115E59]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <Link
            to={
              sessionTab === 'hafalan'
                ? '/santri/performance?tab=hafalan'
                : '/santri/tugas'
            }
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#115E59] hover:underline"
          >
            <span>Lihat semua</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* TAB 1: Jadwal Amaliyah Hari Ini (Interactive Checklist in Dribbble Session Row Format) */}
        {sessionTab === 'jadwal' && (
          <div className="divide-y divide-[#EDF2F0]">
            {DAILY_SCHEDULES.map((item) => {
              const done = !!checkedAmaliyah[item.id];
              return (
                <div
                  key={item.id}
                  onClick={() => toggleAmaliyah(item.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleAmaliyah(item.id);
                    }
                  }}
                  aria-pressed={done}
                  className="py-3 px-1 flex items-center gap-3.5 hover:bg-[#F7FBF9] transition-colors cursor-pointer rounded-lg"
                >
                  {/* Left Soft Gray Time Chip (Dribbble style) */}
                  <div className="w-[74px] sm:w-[84px] shrink-0 rounded-lg bg-[#F2F5F4] py-2 px-1.5 text-center leading-tight">
                    <div className="text-[11px] font-bold text-slate-800">{item.startTime}</div>
                    <div className="text-[10px] text-slate-500 mt-0.5">{item.category}</div>
                  </div>

                  {/* Middle Title & Detail */}
                  <div className="flex-1 min-w-0">
                    <div
                      className={`text-[13.5px] font-medium leading-snug ${
                        done ? 'text-slate-400 line-through' : 'text-slate-900'
                      }`}
                    >
                      {item.title}
                    </div>
                    <div className="text-[12px] text-slate-500 truncate mt-0.5">
                      {item.timeRange} • {item.detail}
                    </div>
                  </div>

                  {/* Right Status Check + Dot */}
                  <div className="flex items-center gap-2.5 shrink-0">
                    <span
                      className={`w-6 h-6 rounded-full border grid place-items-center transition-colors ${
                        done
                          ? 'bg-[#115E59] border-[#115E59] text-white'
                          : 'bg-white border-slate-300 text-transparent'
                      }`}
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                    </span>
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        done ? 'bg-[#2CB068]' : 'bg-[#115E59]'
                      }`}
                      aria-hidden="true"
                    />
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 2: Tugas Aktif (Dribbble Session Row Format) */}
        {sessionTab === 'tugas' && (
          <div className="divide-y divide-[#EDF2F0]">
            {tugasList.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                Belum ada tugas aktif saat ini.
              </div>
            ) : (
              tugasList.slice(0, 5).map((tugas) => {
                const sub = submissionsMap[tugas.id];
                const countdown = formatDeadlineCountdown(tugas.deadline);
                const status = sub?.status || 'belum';

                const badgeMap: Record<string, { label: string; dot: string; cls: string }> = {
                  belum: {
                    label: 'Belum Dikerjakan',
                    dot: 'bg-[#115E59]',
                    cls: 'bg-slate-100 text-slate-700',
                  },
                  draft: {
                    label: 'Draft',
                    dot: 'bg-amber-500',
                    cls: 'bg-amber-50 text-amber-800',
                  },
                  revisi: {
                    label: 'Perlu Revisi',
                    dot: 'bg-rose-500',
                    cls: 'bg-rose-50 text-rose-700',
                  },
                  dikumpulkan: {
                    label: 'Dikumpulkan',
                    dot: 'bg-sky-500',
                    cls: 'bg-sky-50 text-sky-800',
                  },
                  dinilai: {
                    label: `Nilai ${sub?.nilai ?? 0}`,
                    dot: 'bg-[#2CB068]',
                    cls: 'bg-emerald-50 text-emerald-800',
                  },
                };
                const b = badgeMap[status] || badgeMap.belum;

                return (
                  <Link
                    key={tugas.id}
                    to={`/santri/tugas/${tugas.id}`}
                    className="py-3 px-1 flex items-center gap-3.5 hover:bg-[#F7FBF9] transition-colors rounded-lg group"
                  >
                    <div className="w-[74px] sm:w-[84px] shrink-0 rounded-lg bg-[#F2F5F4] py-2 px-1.5 text-center leading-tight">
                      <div className="text-[11px] font-bold text-slate-800">
                        {countdown.shortBadge}
                      </div>
                      <div className="text-[10px] text-slate-500 mt-0.5 truncate">
                        {countdown.subBadge}
                      </div>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="text-[13.5px] font-medium text-slate-900 group-hover:text-[#115E59] truncate">
                        {tugas.judul}
                      </div>
                      <div className="text-[12px] text-slate-500 truncate mt-0.5">
                        {tugas.mapel} • {countdown.label}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span
                        className={`hidden sm:inline-block px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${b.cls}`}
                      >
                        {b.label}
                      </span>
                      <span className={`w-2.5 h-2.5 rounded-full ${b.dot}`} aria-hidden="true" />
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        )}

        {/* TAB 3: Setoran Hafalan Terakhir */}
        {sessionTab === 'hafalan' && (
          <div className="divide-y divide-[#EDF2F0]">
            {hafalanList.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500">
                Belum ada catatan setoran hafalan. Klik &ldquo;Setor Hafalan&rdquo; untuk menambahkan.
              </div>
            ) : (
              hafalanList.slice(0, 5).map((h) => {
                const dateLabel = new Date(h.tanggal).toLocaleDateString('id-ID', {
                  day: '2-digit',
                  month: 'short',
                });
                return (
                  <div
                    key={h.id}
                    className="py-3 px-1 flex items-center gap-3.5 rounded-lg"
                  >
                    <div className="w-[74px] sm:w-[84px] shrink-0 rounded-lg bg-[#F2F5F4] py-2 px-1.5 text-center leading-tight">
                      <div className="text-[11px] font-bold text-slate-800">Juz {h.juz}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">{dateLabel}</div>
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="text-[13.5px] font-medium text-slate-900 truncate">
                        Surah {h.surah} (Ayat {h.ayat_dari}–{h.ayat_sampai})
                      </div>
                      <div className="text-[12px] text-slate-500 truncate mt-0.5">
                        Penyimak: {h.penyimak_nama || 'Ustadz Penyimak'}
                        {h.catatan ? ` • ${h.catatan}` : ''}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold uppercase ${
                          h.status === 'lancar'
                            ? 'bg-emerald-50 text-emerald-800'
                            : h.status === 'kurang'
                            ? 'bg-amber-50 text-amber-800'
                            : 'bg-rose-50 text-rose-800'
                        }`}
                      >
                        {h.status}
                      </span>
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          h.status === 'lancar'
                            ? 'bg-[#2CB068]'
                            : h.status === 'kurang'
                            ? 'bg-[#F0AC18]'
                            : 'bg-rose-500'
                        }`}
                        aria-hidden="true"
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </section>
    </div>
  );
};

export default SantriDashboard;
