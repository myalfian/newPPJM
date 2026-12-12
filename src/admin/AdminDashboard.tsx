import React from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  Landmark,
  History,
  Building2,
  ShieldCheck,
  Layers,
  GraduationCap,
  Users,
  UserCircle2,
  ArrowRight,
  Shield,
} from 'lucide-react';
import type { AdminOutletContext } from './AdminLayout';
import { CRUD_SECTIONS, type NavGroupKey } from './sections';
import { getRoleMeta } from './permissions';

type CardItem = { to: string; title: string; desc: string; icon: React.ElementType; section: string; group: string };

const crudCards = (group: NavGroupKey, descPrefix: string): CardItem[] =>
  CRUD_SECTIONS.filter((s) => s.group === group).map((s) => ({
    to: `/admin/s/${s.key}`,
    title: s.label,
    desc: `${descPrefix} ${s.label.toLowerCase()}.`,
    icon: s.icon,
    section: s.key,
    group,
  }));

const ALL_CARDS: CardItem[] = [
  { to: '/admin/bulk', title: 'Bulk Upload & Konten Massal', desc: 'Upload banyak foto (Auto WebP), artikel berita, & data CMS sekaligus.', icon: Layers, section: 'bulk_content', group: 'Content' },
  { to: '/admin/visi-misi', title: 'Visi, Misi & Tujuan', desc: 'Edit teks dan lihat hasilnya langsung.', icon: Landmark, section: 'visi_misi', group: 'Content' },
  { to: '/admin/sejarah', title: 'Sejarah', desc: 'Atur pengantar dan linimasa pesantren.', icon: History, section: 'sejarah', group: 'Content' },
  { to: '/admin/fasilitas', title: 'Fasilitas', desc: 'Kelola kartu fasilitas, foto, dan urutannya.', icon: Building2, section: 'fasilitas', group: 'Content' },
  ...crudCards('Content', 'Kelola konten'),
  ...crudCards('Akademik', 'Kelola modul akademik'),
  ...crudCards('Publikasi', 'Kelola publikasi'),
  ...crudCards('Manajemen', 'Kelola data'),
  { to: '/admin/users', title: 'Kelola Pengguna', desc: 'Daftar sivitas, kredensial, dan status akun.', icon: Users, section: 'users', group: 'Pengaturan' },
  { to: '/admin/roles', title: 'Matriks Hak Akses', desc: 'Lihat dan kelola aturan izin per role.', icon: ShieldCheck, section: 'roles', group: 'Pengaturan' },
];

const GROUP_ORDER = ['Content', 'Akademik', 'Publikasi', 'Manajemen', 'Pengaturan'];

export const AdminDashboard: React.FC = () => {
  const admin = useOutletContext<AdminOutletContext>();
  const roleMeta = getRoleMeta(admin.profile?.role);
  const allowed = ALL_CARDS.filter((c) => admin.can(c.section, 'view'));
  const canOpenGuruPortal =
    admin.profile?.role === 'kepsek' || admin.profile?.role === 'super_admin';

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Role Identity & Scope Banner */}
      <section className="rounded-2xl bg-gradient-to-r from-[#1E3A5F] via-[#1B3557] to-[#152943] text-white p-5 sm:p-6 shadow-sm border border-[#1E3A5F]/20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/12 px-3 py-1 text-[11px] font-bold tracking-wide text-blue-100 border border-white/15">
              <Shield className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>{roleMeta.label}</span>
            </div>
            <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight truncate">
              Assalamu&apos;alaikum, {admin.profile?.full_name || 'Pengelola'}
            </h1>
            <p className="text-xs sm:text-sm text-blue-100/90 max-w-2xl">
              {roleMeta.ownershipSummary}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {canOpenGuruPortal && (
              <Link
                to="/guru"
                className="inline-flex items-center gap-2 rounded-xl bg-white text-[#1E3A5F] hover:bg-blue-50 px-4 py-2.5 text-xs sm:text-sm font-bold shadow-xs transition-colors"
              >
                <GraduationCap size={16} />
                <span>Buka Portal Guru</span>
                <ArrowRight size={14} />
              </Link>
            )}
            <Link
              to="/admin/profile"
              className="inline-flex items-center gap-2 rounded-xl bg-white/12 hover:bg-white/20 border border-white/20 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white transition-colors"
            >
              <UserCircle2 size={16} />
              <span>Profil Saya</span>
            </Link>
          </div>
        </div>
      </section>

      {/* Summary Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Modul Aktif</p>
          <p className="text-2xl font-black text-[#1E3A5F] mt-1">{allowed.length}</p>
          <p className="text-xs text-slate-500 mt-0.5">Bagian yang sesuai hak akses Anda</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Peran Terverifikasi</p>
          <p className="text-base font-extrabold text-slate-900 mt-1.5">{roleMeta.label}</p>
          <p className="text-xs text-slate-500 mt-0.5 truncate">{admin.profile?.jabatan || roleMeta.shortLabel}</p>
        </div>
        <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Keamanan Akses</p>
          <p className="text-base font-extrabold text-emerald-700 mt-1.5">RLS &amp; Audit Aktif</p>
          <p className="text-xs text-slate-500 mt-0.5">Izin diverifikasi di frontend &amp; backend</p>
        </div>
      </div>

      {allowed.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center space-y-3">
          <p className="text-sm font-bold text-slate-800">Belum ada modul CMS yang ditugaskan untuk peran Anda.</p>
          <p className="text-xs text-slate-500">
            Anda tetap dapat memperbarui biodata dan keamanan akun melalui halaman Profil Saya.
          </p>
          <Link
            to="/admin/profile"
            className="inline-flex items-center gap-2 rounded-xl bg-[#1E3A5F] hover:bg-[#162C49] px-4 py-2 text-xs font-bold text-white transition-colors"
          >
            <UserCircle2 size={15} />
            <span>Buka Profil Saya</span>
          </Link>
        </div>
      ) : (
        GROUP_ORDER.map((group) => {
          const items = allowed.filter((c) => c.group === group);
          if (items.length === 0) return null;
          return (
            <section key={group} className="space-y-3">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">{group}</h2>
              <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((c) => (
                  <Link
                    key={c.to}
                    to={c.to}
                    className="group rounded-2xl border border-slate-200/80 bg-white p-4 shadow-2xs transition hover:border-[#1E3A5F]/40 hover:shadow-sm"
                  >
                    <div className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#1E3A5F]/8 text-[#1E3A5F] group-hover:bg-[#1E3A5F] group-hover:text-white transition-colors">
                      <c.icon size={18} />
                    </div>
                    <h3 className="mt-3 text-sm font-bold text-slate-900 group-hover:text-[#1E3A5F] transition-colors">
                      {c.title}
                    </h3>
                    <p className="mt-0.5 text-xs text-slate-500">{c.desc}</p>
                  </Link>
                ))}
              </div>
            </section>
          );
        })
      )}
    </div>
  );
};
