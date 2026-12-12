/**
 * ============================================================================
 * SINGLE SOURCE OF TRUTH — PERMISSION MATRIX & OWNERSHIP SCOPE (PPJM)
 * ============================================================================
 * Sumber kebenaran tunggal untuk:
 * 1. Format nama role kanonik (sinkron antara Frontend & Supabase Backend)
 * 2. Matriks izin Role x Resource x Aksi (view, create, edit, delete, publish, approve, export)
 * 3. Aturan kepemilikan / scope data (own_records, own_classes, own_asrama, all)
 * 4. Pemetaan akses route & sub-route (/admin/*, /guru/*, /santri/*)
 * 5. Helper sanitasi pesan error backend (401/403 tanpa bocorkan detail SQL)
 */

export type CanonicalRole =
  | 'super_admin'
  | 'yayasan'
  | 'kepsek'
  | 'guru'
  | 'musyrif'
  | 'santri'
  | 'ppdb'
  | 'keuangan'
  | 'humas'
  | 'osis_pengurus';

export type AppRole = 'guest' | CanonicalRole;

export type TargetStaffRole =
  | 'yayasan'
  | 'kepsek'
  | 'guru'
  | 'musyrif'
  | 'ppdb'
  | 'keuangan'
  | 'humas'
  | 'osis_pengurus';

export const EIGHT_TARGET_ROLES: readonly TargetStaffRole[] = [
  'yayasan',
  'kepsek',
  'guru',
  'musyrif',
  'ppdb',
  'keuangan',
  'humas',
  'osis_pengurus',
] as const;

export type PermAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'delete'
  | 'publish'
  | 'approve'
  | 'export';

export type OwnershipScope =
  | 'all'          // Seluruh data dalam resource
  | 'own_classes'  // Hanya kelas yang tercantum di profiles.kelas_ampu
  | 'own_asrama'   // Hanya kamar/asrama & kelas binaan musyrif
  | 'own_records'  // Hanya baris yang dibuat/dimiliki user (guru_id / author_id / id = auth.uid())
  | 'none';        // Tidak ada akses

export interface ResourceRule {
  actions: readonly PermAction[];
  scope: OwnershipScope;
}

export interface RoleDefinition {
  value: CanonicalRole;
  label: string;
  shortLabel: string;
  badgeClass: string;
  dotClass: string;
  defaultRoute: string;
  homeArea: '/admin' | '/guru' | '/santri';
  ownershipSummary: string;
  description: string;
  permissionsSummary: string[];
}

export const ROLE_ALIASES: Record<string, AppRole> = {
  guest: 'guest',
  visitor: 'guest',
  super_admin: 'super_admin',
  superadmin: 'super_admin',
  admin: 'super_admin',
  yayasan: 'yayasan',
  admin_yayasan: 'yayasan',
  pengurus_yayasan: 'yayasan',
  kepsek: 'kepsek',
  kepala_sekolah: 'kepsek',
  guru: 'guru',
  guru_akademik: 'guru',
  guru_pengampu: 'guru',
  ustadz: 'guru',
  musyrif: 'musyrif',
  musyrifah: 'musyrif',
  pembina_asrama: 'musyrif',
  santri: 'santri',
  user: 'santri',
  student: 'santri',
  ppdb: 'ppdb',
  staff_ppdb: 'ppdb',
  spmb: 'ppdb',
  keuangan: 'keuangan',
  bendahara: 'keuangan',
  humas: 'humas',
  pengurus_konten: 'humas',
  media: 'humas',
  osis_pengurus: 'osis_pengurus',
  pengurus_osis: 'osis_pengurus',
  osis: 'osis_pengurus',
  ketua_osis: 'osis_pengurus',
};

export function parseCanonicalAppRole(raw?: string | null): AppRole | null {
  const key = (raw || '').toLowerCase().trim();
  return ROLE_ALIASES[key] ?? null;
}

export function normalizeRoleCanonical(raw?: string | null): CanonicalRole {
  const parsed = parseCanonicalAppRole(raw);
  if (!parsed || parsed === 'guest') return 'santri';
  return parsed;
}

export const ROLE_DEFINITIONS: Record<CanonicalRole, RoleDefinition> = {
  super_admin: {
    value: 'super_admin',
    label: 'Super Admin',
    shortLabel: 'Super Admin',
    badgeClass: 'bg-slate-900 text-white border-slate-900',
    dotClass: 'bg-amber-400',
    defaultRoute: '/admin',
    homeArea: '/admin',
    ownershipSummary: 'Akses penuh seluruh unit & pengaturan sistem',
    description:
      'Otoritas tertinggi sistem: akses penuh ke seluruh halaman CMS, manajemen akun /admin/users, matriks izin /admin/roles, slider global, serta portal /guru dan /santri.',
    permissionsSummary: [
      'Akses penuh (CRUD, Publish, Approve, Export) seluruh modul & CMS',
      'Manajemen seluruh akun pengguna & reset kredensial (/admin/users)',
      'Konfigurasi Matriks Role & Override Izin (/admin/roles)',
      'Kontrol Slider Global & Info Terkini (/admin/slider-settings)',
    ],
  },
  yayasan: {
    value: 'yayasan',
    label: 'Pengurus Yayasan',
    shortLabel: 'Yayasan',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-300',
    dotClass: 'bg-amber-600',
    defaultRoute: '/admin',
    homeArea: '/admin',
    ownershipSummary: 'Supervisi penuh kelembagaan & monitoring akademik (read-only rapor)',
    description:
      'Dewan Pembina & Pengurus Yayasan Al Jauharu Al Maknuun: mengelola profil kelembagaan & konten resmi, serta memantau perkembangan akademik dan profil sivitas.',
    permissionsSummary: [
      'Kelola konten kelembagaan (Visi-Misi, Sejarah, Lembaga, Fasilitas, Sambutan)',
      'Monitoring profil Guru, Musyrif, Staf, dan Santri serta audit log (read-only)',
      'Monitoring laporan performa & tahfidz santri tanpa mengubah nilai harian guru',
    ],
  },
  kepsek: {
    value: 'kepsek',
    label: 'Kepala Sekolah',
    shortLabel: 'Kepsek',
    badgeClass: 'bg-[#1E3A5F]/10 text-[#1E3A5F] border-[#1E3A5F]/30',
    dotClass: 'bg-[#1E3A5F]',
    defaultRoute: '/guru',
    homeArea: '/guru',
    ownershipSummary: 'Supervisi seluruh kelas di Portal Guru & konten akademik/sekolah',
    description:
      'Kepala SMP Plus Jauharul Maknuun: supervisi penuh kegiatan belajar mengajar di seluruh kelas, persetujuan nilai & tugas, serta pengelolaan konten sekolah.',
    permissionsSummary: [
      'Supervisi penuh Portal Guru (/guru/*) untuk seluruh kelas & persetujuan nilai',
      'Kelola konten akademik, program sekolah, prestasi, berita, dan profil kelembagaan',
      'Lihat matriks hak akses (read-only; perubahan matriks khusus Super Admin)',
    ],
  },
  guru: {
    value: 'guru',
    label: 'Guru Pengampu',
    shortLabel: 'Guru',
    badgeClass: 'bg-blue-50 text-blue-900 border-blue-200',
    dotClass: 'bg-blue-600',
    defaultRoute: '/guru',
    homeArea: '/guru',
    ownershipSummary: 'Tugas milik sendiri (guru_id) & santri di kelas ampu (kelas_ampu)',
    description:
      'Guru Mata Pelajaran SMP Plus & Diniyah: mengelola tugas miliknya sendiri, menilai submission kelas ampu, dan mencatat performa akademik santri binaannya.',
    permissionsSummary: [
      'CRUD & publish tugas miliknya sendiri (guru_id = auth.uid())',
      'Menilai & memberi revisi pada submission tugas miliknya / kelas ampu',
      'Input & export performa nilai santri pada kelas yang diampu (kelas_ampu)',
      'Menyimpan draft materi / artikel pembelajaran',
    ],
  },
  musyrif: {
    value: 'musyrif',
    label: 'Musyrif / Pembina Asrama',
    shortLabel: 'Musyrif',
    badgeClass: 'bg-teal-50 text-teal-900 border-teal-200',
    dotClass: 'bg-teal-600',
    defaultRoute: '/guru',
    homeArea: '/guru',
    ownershipSummary: 'Setoran tahfidz & pembinaan adab santri di kelas/asrama binaan',
    description:
      'Pembina Asrama & Penyimak Halaqah Tahfidz: mencatat setoran hafalan Al-Qur\'an, menilai adab keseharian santri binaan, dan membuat tugas halaqah (tanpa hapus massal).',
    permissionsSummary: [
      'Input & kelola setoran hafalan Al-Qur\'an santri binaan (hafalan_setoran)',
      'Input nilai adab & tahfidz santri pada kelas/asrama binaannya',
      'Buat & ubah tugas tahfidz/halaqah milik sendiri (tanpa hapus tugas guru lain)',
    ],
  },
  santri: {
    value: 'santri',
    label: 'Santri SMP Plus',
    shortLabel: 'Santri',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dotClass: 'bg-emerald-600',
    defaultRoute: '/santri',
    homeArea: '/santri',
    ownershipSummary: 'Hanya data, tugas, project, dan profil milik sendiri',
    description:
      'Pelajar SMP Plus Jauharul Maknuun: mengakses /santri/* dan /profile milik sendiri, mengerjakan tugas, mempresentasikan project, dan memantau capaian belajar.',
    permissionsSummary: [
      'Akses penuh /santri/* dan /profile milik sendiri (id = auth.uid())',
      'Mengirim & memperbarui jawaban tugas sebelum dinilai',
      'Membuat, mempresentasikan, dan mengekspor PDF project belajar',
    ],
  },
  ppdb: {
    value: 'ppdb',
    label: 'Panitia SPMB / PPDB',
    shortLabel: 'PPDB',
    badgeClass: 'bg-purple-50 text-purple-900 border-purple-200',
    dotClass: 'bg-purple-600',
    defaultRoute: '/admin/s/spmb_info',
    homeArea: '/admin',
    ownershipSummary: 'Hanya modul informasi SPMB/PPDB & verifikasi pendaftar',
    description:
      'Panitia Penerimaan Santri Baru: mengelola jadwal gelombang, syarat registrasi, alur pendaftaran, dan verifikasi pendaftar calon santri baru.',
    permissionsSummary: [
      'Tambah, ubah, dan terbitkan Info SPMB/PPDB (/admin/s/spmb_info) tanpa hapus permanen',
      'Tinjau & verifikasi pendaftaran akun/calon santri (user_approvals)',
      'Perbarui profil pribadi staf PPDB (/admin/profile)',
    ],
  },
  keuangan: {
    value: 'keuangan',
    label: 'Bendahara & Keuangan',
    shortLabel: 'Keuangan',
    badgeClass: 'bg-cyan-50 text-cyan-900 border-cyan-200',
    dotClass: 'bg-cyan-600',
    defaultRoute: '/admin/s/spmb_info',
    homeArea: '/admin',
    ownershipSummary: 'Hanya rincian biaya pendidikan/syahriyah pada SPMB & profil pribadi',
    description:
      'Bendahara & Administrasi Keuangan Pesantren: mengelola rincian biaya pendidikan dan syahriyah pada informasi SPMB secara terukur tanpa akses ke modul akademik/OSIS.',
    permissionsSummary: [
      'Lihat & perbarui rincian biaya pendidikan pada Info SPMB/PPDB (/admin/s/spmb_info)',
      'Tidak dapat menghapus gelombang SPMB maupun mengubah data akademik/OSIS/hak akses',
      'Perbarui profil pribadi staf Keuangan (/admin/profile)',
    ],
  },
  humas: {
    value: 'humas',
    label: 'Humas & Publikasi',
    shortLabel: 'Humas',
    badgeClass: 'bg-rose-50 text-rose-900 border-rose-200',
    dotClass: 'bg-rose-600',
    defaultRoute: '/admin/s/berita',
    homeArea: '/admin',
    ownershipSummary: 'Publikasi media, berita, galeri, agenda, dan konten web publik',
    description:
      'Tim Humas, Media & Dokumentasi: menerbitkan berita kegiatan pondok, info terkini, agenda bulanan, prestasi, galeri foto/video, dan konten profil publik.',
    permissionsSummary: [
      'CRUD & Publish pada Berita, Info Terkini, Agenda, Galeri Foto/Video, Prestasi, Karya Siswa',
      'Bulk Upload media WebP (/admin/bulk) dan pembaruan konten halaman publik',
      'Tidak memiliki akses manajemen pengguna, matriks hak akses, maupun nilai akademik',
    ],
  },
  osis_pengurus: {
    value: 'osis_pengurus',
    label: 'Pengurus OSIS',
    shortLabel: 'OSIS',
    badgeClass: 'bg-indigo-50 text-indigo-900 border-indigo-200',
    dotClass: 'bg-indigo-600',
    defaultRoute: '/admin/s/osis_events',
    homeArea: '/admin',
    ownershipSummary: 'Hanya modul OSIS serta draft karya siswa & info kegiatan OSIS',
    description:
      'Pengurus Organisasi Siswa Intra Sekolah: mengelola kegiatan, program kerja, struktur pengurus, foto, video, dokumen, dan naskah OSIS.',
    permissionsSummary: [
      'CRUD & Publish pada Kegiatan, Program, Struktur, Foto, Video, Dokumen, dan Naskah OSIS',
      'Tambah & ubah draft Info Terkini dan Karya Siswa (tanpa hapus/publish langsung)',
      'Tidak memiliki akses ke data keuangan/SPMB, manajemen pengguna, maupun nilai akademik',
    ],
  },
};

const FULL_CMS_ACTIONS: readonly PermAction[] = ['view', 'create', 'edit', 'delete', 'publish'];
const VIEW_ONLY: readonly PermAction[] = ['view'];
const VIEW_EDIT: readonly PermAction[] = ['view', 'edit'];
const VIEW_CREATE_EDIT: readonly PermAction[] = ['view', 'create', 'edit'];
const VIEW_CREATE_EDIT_PUBLISH: readonly PermAction[] = ['view', 'create', 'edit', 'publish'];

const ALL_CMS_SECTIONS = [
  'sliders', 'quick_menus', 'kontak_medsos', 'sambutan_persons',
  'institutions', 'visi_misi', 'sejarah', 'sub_items', 'fasilitas',
  'programs_pondok', 'programs_sekolah', 'program_photos', 'madin_flyers', 'ekskul',
  'mandarin_lessons', 'mandarin_vocabularies', 'mandarin_quizzes',
  'stem_worksheets', 'stem_projects',
  'prestasi', 'osis_events', 'osis_programs', 'osis_structure',
  'berita', 'info_terkini', 'agendas', 'karya_siswa', 'galeri_foto', 'galeri_videos',
  'bulk_content', 'spmb_info',
] as const;

const HUMAS_CMS_SECTIONS = [
  'sliders', 'quick_menus', 'kontak_medsos', 'sambutan_persons',
  'institutions', 'visi_misi', 'sejarah', 'sub_items', 'fasilitas',
  'programs_pondok', 'programs_sekolah', 'program_photos', 'madin_flyers', 'ekskul',
  'prestasi', 'osis_events', 'osis_programs', 'osis_structure',
  'berita', 'info_terkini', 'agendas', 'karya_siswa', 'galeri_foto', 'galeri_videos',
  'bulk_content', 'spmb_info',
] as const;

function mapSections(
  sections: readonly string[],
  actions: readonly PermAction[],
  scope: OwnershipScope = 'all',
): Record<string, ResourceRule> {
  const out: Record<string, ResourceRule> = {};
  for (const s of sections) out[s] = { actions, scope };
  return out;
}

/**
 * Canonical Static Permission Matrix (Role x Resource x Action + Ownership Scope)
 * Sinkron 1-to-1 dengan tabel public.role_permissions dan RLS PostgreSQL.
 */
export const PERMISSION_MATRIX: Record<TargetStaffRole, Record<string, ResourceRule>> = {
  yayasan: {
    ...mapSections(ALL_CMS_SECTIONS, FULL_CMS_ACTIONS, 'all'),
    profile: { actions: ['view', 'create', 'edit', 'publish'], scope: 'all' },
    users: { actions: ['view', 'create', 'edit'], scope: 'all' },
    user_approvals: { actions: ['view', 'edit', 'approve'], scope: 'all' },
    roles: { actions: VIEW_ONLY, scope: 'all' },
    audit_logs: { actions: VIEW_ONLY, scope: 'all' },
    performance: { actions: ['view', 'export'], scope: 'all' },
    guru_tugas: { actions: VIEW_ONLY, scope: 'all' },
    santri_tugas: { actions: VIEW_ONLY, scope: 'all' },
    hafalan_setoran: { actions: VIEW_ONLY, scope: 'all' },
  },

  kepsek: {
    ...mapSections(ALL_CMS_SECTIONS, FULL_CMS_ACTIONS, 'all'),
    info_terkini: { actions: VIEW_CREATE_EDIT_PUBLISH, scope: 'all' },
    profile: { actions: ['view', 'create', 'edit', 'publish'], scope: 'all' },
    users: { actions: ['view', 'create', 'edit'], scope: 'all' },
    user_approvals: { actions: ['view', 'edit', 'approve'], scope: 'all' },
    roles: { actions: VIEW_ONLY, scope: 'all' }, // KRITIS: Kepsek read-only, tidak bisa edit matriks izin
    audit_logs: { actions: VIEW_ONLY, scope: 'all' },
    guru_tugas: { actions: ['view', 'create', 'edit', 'delete', 'publish', 'approve'], scope: 'all' },
    santri_tugas: { actions: ['view', 'edit', 'approve'], scope: 'all' },
    performance: { actions: ['view', 'create', 'edit', 'delete', 'publish', 'approve', 'export'], scope: 'all' },
    hafalan_setoran: { actions: ['view', 'create', 'edit', 'delete', 'approve'], scope: 'all' },
    guru_schedule: { actions: ['view', 'create', 'edit', 'delete'], scope: 'all' },
  },

  guru: {
    profile: { actions: VIEW_EDIT, scope: 'own_records' },
    guru_tugas: { actions: ['view', 'create', 'edit', 'delete', 'publish'], scope: 'own_records' },
    santri_tugas: { actions: ['view', 'edit'], scope: 'own_classes' },
    performance: { actions: ['view', 'create', 'edit', 'publish', 'export'], scope: 'own_classes' },
    hafalan_setoran: { actions: ['view', 'create', 'edit'], scope: 'own_classes' },
    guru_schedule: { actions: ['view', 'create', 'edit', 'delete'], scope: 'own_records' },
    berita: { actions: VIEW_CREATE_EDIT, scope: 'own_records' }, // Draft materi/berita milik sendiri; publish oleh Humas/Kepsek
    ekskul: { actions: VIEW_CREATE_EDIT, scope: 'all' },
    karya_siswa: { actions: VIEW_CREATE_EDIT, scope: 'all' },
    prestasi: { actions: VIEW_CREATE_EDIT, scope: 'all' },
    mandarin_lessons: { actions: VIEW_CREATE_EDIT, scope: 'all' },
    mandarin_quizzes: { actions: VIEW_CREATE_EDIT, scope: 'all' },
    mandarin_vocabularies: { actions: VIEW_CREATE_EDIT, scope: 'all' },
    stem_projects: { actions: VIEW_CREATE_EDIT, scope: 'all' },
    stem_worksheets: { actions: VIEW_CREATE_EDIT, scope: 'all' },
    programs_sekolah: { actions: VIEW_CREATE_EDIT, scope: 'all' },
    program_photos: { actions: VIEW_CREATE_EDIT, scope: 'all' },
  },

  musyrif: {
    profile: { actions: VIEW_EDIT, scope: 'own_records' },
    hafalan_setoran: { actions: ['view', 'create', 'edit'], scope: 'own_asrama' },
    performance: { actions: ['view', 'create', 'edit', 'publish', 'export'], scope: 'own_asrama' },
    guru_tugas: { actions: ['view', 'create', 'edit', 'publish'], scope: 'own_records' }, // can_delete = false
    santri_tugas: { actions: ['view', 'edit'], scope: 'own_asrama' },
    guru_schedule: { actions: ['view', 'create', 'edit'], scope: 'own_records' },
    programs_pondok: { actions: VIEW_CREATE_EDIT, scope: 'all' },
    madin_flyers: { actions: VIEW_CREATE_EDIT, scope: 'all' },
    agendas: { actions: VIEW_CREATE_EDIT, scope: 'all' },
  },

  ppdb: {
    profile: { actions: VIEW_EDIT, scope: 'own_records' },
    spmb_info: { actions: VIEW_CREATE_EDIT_PUBLISH, scope: 'all' }, // can_delete = false
    user_approvals: { actions: ['view', 'edit', 'approve'], scope: 'all' },
  },

  keuangan: {
    profile: { actions: VIEW_EDIT, scope: 'own_records' },
    spmb_info: { actions: VIEW_EDIT, scope: 'all' }, // Hanya ubah rincian biaya; tidak bisa create/delete/publish
  },

  humas: {
    ...mapSections(HUMAS_CMS_SECTIONS, FULL_CMS_ACTIONS, 'all'),
    profile: { actions: VIEW_EDIT, scope: 'own_records' },
    // KRITIS: Humas TIDAK punya akses ke roles, users, slider_settings, maupun modul akademik guru/santri
  },

  osis_pengurus: {
    profile: { actions: VIEW_EDIT, scope: 'own_records' },
    osis_events: { actions: FULL_CMS_ACTIONS, scope: 'all' },
    osis_programs: { actions: FULL_CMS_ACTIONS, scope: 'all' },
    osis_structure: { actions: FULL_CMS_ACTIONS, scope: 'all' },
    osis_data_tabel: { actions: FULL_CMS_ACTIONS, scope: 'all' },
    osis_foto: { actions: FULL_CMS_ACTIONS, scope: 'all' },
    osis_video: { actions: FULL_CMS_ACTIONS, scope: 'all' },
    osis_dokumen: { actions: FULL_CMS_ACTIONS, scope: 'all' },
    osis_naskah: { actions: FULL_CMS_ACTIONS, scope: 'all' },
    info_terkini: { actions: VIEW_CREATE_EDIT, scope: 'all' },
    karya_siswa: { actions: VIEW_CREATE_EDIT, scope: 'all' },
  },
};

export function isTargetStaffRole(role: string | null | undefined): role is TargetStaffRole {
  if (!role) return false;
  return (EIGHT_TARGET_ROLES as readonly string[]).includes(normalizeRoleCanonical(role));
}

export function hasStaticPermission(
  role: string | null | undefined,
  section: string,
  action: PermAction,
): boolean {
  if (!role) return false;
  const canonical = normalizeRoleCanonical(role);
  if (canonical === 'super_admin') return true;
  if (!isTargetStaffRole(canonical)) return false;
  const rule = PERMISSION_MATRIX[canonical]?.[section];
  return Boolean(rule && rule.actions.includes(action));
}

export function getOwnershipScope(
  role: string | null | undefined,
  resource: string,
): OwnershipScope {
  if (!role) return 'none';
  const canonical = normalizeRoleCanonical(role);
  if (canonical === 'super_admin') return 'all';
  if (!isTargetStaffRole(canonical)) return 'none';
  return PERMISSION_MATRIX[canonical]?.[resource]?.scope ?? 'none';
}

/**
 * Pemetaan sub-rute Admin -> kunci izin yang wajib dimiliki untuk masuk ke URL tersebut.
 * Mencegah direct URL bypass (misal PPDB/OSIS mengetik /admin/users atau /admin/roles).
 */
export function resolveAdminSubrouteSection(pathname: string): string | null {
  if (pathname === '/admin' || pathname === '/admin/' || pathname === '/admin/profile' || pathname === '/admin/readme') {
    return null; // Tersedia bagi semua staf yang berhak masuk /admin
  }
  if (pathname.startsWith('/admin/users')) return 'users';
  if (pathname.startsWith('/admin/roles')) return 'roles';
  if (pathname.startsWith('/admin/slider-settings') || pathname.startsWith('/admin/ticker-settings')) {
    return 'slider_settings';
  }
  if (pathname.startsWith('/admin/bulk')) return 'bulk_content';
  if (pathname.startsWith('/admin/visi-misi')) return 'visi_misi';
  if (pathname.startsWith('/admin/sejarah')) return 'sejarah';
  if (pathname.startsWith('/admin/fasilitas')) return 'fasilitas';
  const crudMatch = pathname.match(/^\/admin\/s\/([^/?#]+)/);
  if (crudMatch) return crudMatch[1];
  return null;
}

/**
 * Sanitasi pesan error dari Supabase/Postgres agar tidak pernah membocorkan
 * nama tabel, query SQL, maupun detail internal ke antarmuka pengguna.
 */
export function formatBackendError(
  err: { code?: string; message?: string; status?: number } | Error | null | undefined,
  fallback = 'Terjadi kendala saat memproses permintaan. Silakan coba lagi.',
): { isAuthError: boolean; isForbidden: boolean; message: string } {
  if (!err) return { isAuthError: false, isForbidden: false, message: fallback };
  const code = 'code' in err ? String(err.code || '') : '';
  const status = 'status' in err ? Number(err.status || 0) : 0;
  const raw = String(err.message || '').toLowerCase();

  if (status === 401 || code === 'PGRST301' || raw.includes('jwt expired') || raw.includes('not authenticated')) {
    return {
      isAuthError: true,
      isForbidden: false,
      message: 'Sesi Anda telah berakhir. Silakan masuk kembali untuk melanjutkan.',
    };
  }

  if (
    status === 403 ||
    code === '42501' ||
    raw.includes('row-level security') ||
    raw.includes('permission denied') ||
    raw.includes('akses ditolak')
  ) {
    return {
      isAuthError: false,
      isForbidden: true,
      message: 'Anda tidak memiliki izin untuk melakukan tindakan ini.',
    };
  }

  if (code === '23505' || raw.includes('duplicate key')) {
    return {
      isAuthError: false,
      isForbidden: false,
      message: 'Data yang sama sudah terdaftar. Gunakan nama atau kode yang berbeda.',
    };
  }

  if (code === '23514' || code === '22P02' || raw.includes('check constraint')) {
    return {
      isAuthError: false,
      isForbidden: false,
      message: 'Format atau rentang nilai input tidak valid. Periksa kembali isian formulir.',
    };
  }

  if (raw.includes('network') || raw.includes('failed to fetch')) {
    return {
      isAuthError: false,
      isForbidden: false,
      message: 'Koneksi ke server terputus. Periksa jaringan internet lalu coba lagi.',
    };
  }

  return { isAuthError: false, isForbidden: false, message: fallback };
}

/**
 * Validasi tipe & ukuran berkas unggahan (mencegah executable & path traversal).
 */
const BLOCKED_EXTENSIONS = new Set([
  'exe', 'bat', 'cmd', 'com', 'msi', 'sh', 'bash', 'zsh', 'ps1',
  'php', 'phtml', 'jsp', 'asp', 'aspx', 'js', 'mjs', 'cjs', 'ts',
  'py', 'rb', 'pl', 'vbs', 'jar', 'dll', 'so', 'html', 'htm', 'svg',
]);

const ALLOWED_IMAGE_MIMES = new Set([
  'image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif',
]);

const ALLOWED_DOC_MIMES = new Set([
  ...ALLOWED_IMAGE_MIMES,
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'text/csv',
]);

export function validateUploadFile(
  file: File,
  opts: { kind: 'image' | 'document'; maxBytes?: number } = { kind: 'image' },
): { ok: true; safeFilename: string } | { ok: false; error: string } {
  const maxBytes = opts.maxBytes ?? (opts.kind === 'image' ? 20 * 1024 * 1024 : 15 * 1024 * 1024);

  if (file.size <= 0) {
    return { ok: false, error: 'File kosong dan tidak dapat diunggah.' };
  }
  if (file.size > maxBytes) {
    const maxMb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
    return { ok: false, error: `Ukuran file melebihi batas maksimal ${maxMb} MB.` };
  }

  // Prevent path traversal and double-extension executable tricks
  const baseName = file.name.replace(/^.*[\\/]/, '');
  if (baseName.includes('..') || /[\u0000-\u001f]/.test(baseName)) {
    return { ok: false, error: 'Nama file mengandung karakter yang tidak diizinkan.' };
  }

  const parts = baseName.toLowerCase().split('.');
  const ext = parts.length > 1 ? parts[parts.length - 1] : '';
  if (!ext || BLOCKED_EXTENSIONS.has(ext)) {
    return { ok: false, error: 'Format file tersebut tidak diizinkan demi keamanan.' };
  }
  if (parts.slice(1, -1).some((p) => BLOCKED_EXTENSIONS.has(p))) {
    return { ok: false, error: 'Ekstensi file ganda terdeteksi dan ditolak demi keamanan.' };
  }

  const allowedMimes = opts.kind === 'image' ? ALLOWED_IMAGE_MIMES : ALLOWED_DOC_MIMES;
  if (file.type && !allowedMimes.has(file.type)) {
    return {
      ok: false,
      error:
        opts.kind === 'image'
          ? 'Hanya file gambar (JPG, PNG, WebP, GIF, AVIF) yang diizinkan.'
          : 'Format dokumen tidak didukung. Gunakan PDF, Office, teks, atau gambar.',
    };
  }

  const cleanStem = baseName
    .slice(0, -(ext.length + 1))
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 64) || 'file';

  return { ok: true, safeFilename: `${cleanStem}.${ext}` };
}
