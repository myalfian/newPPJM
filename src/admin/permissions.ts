import { CRUD_SECTIONS } from './sections';
import {
  type CanonicalRole,
  type PermAction,
  type RoleDefinition,
  ROLE_DEFINITIONS,
  normalizeRoleCanonical,
  hasStaticPermission,
  getOwnershipScope,
  resolveAdminSubrouteSection,
  formatBackendError,
  validateUploadFile,
} from '../config/permissions';

export type { CanonicalRole, PermAction };
export {
  hasStaticPermission,
  getOwnershipScope,
  resolveAdminSubrouteSection,
  formatBackendError,
  validateUploadFile,
};

export type StaffRole =
  | CanonicalRole
  | 'admin_yayasan'
  | 'kepala_sekolah'
  | 'staff_ppdb'
  | 'pengurus_konten'
  | 'pengurus_osis'
  | 'guru_akademik';

export type RoleMeta = RoleDefinition;

export const TEN_ROLES: RoleMeta[] = [
  ROLE_DEFINITIONS.super_admin,
  ROLE_DEFINITIONS.yayasan,
  ROLE_DEFINITIONS.kepsek,
  ROLE_DEFINITIONS.guru,
  ROLE_DEFINITIONS.musyrif,
  ROLE_DEFINITIONS.santri,
  ROLE_DEFINITIONS.ppdb,
  ROLE_DEFINITIONS.keuangan,
  ROLE_DEFINITIONS.humas,
  ROLE_DEFINITIONS.osis_pengurus,
];

export const NINE_ROLES: RoleMeta[] = TEN_ROLES;

export const STAFF_ROLES: { value: StaffRole; label: string }[] = TEN_ROLES.map((r) => ({
  value: r.value,
  label: r.label,
}));

export function normalizeCanonicalRole(raw?: string | null): CanonicalRole {
  return normalizeRoleCanonical(raw);
}

export function getRoleMeta(raw?: string | null): RoleMeta {
  const canonical = normalizeCanonicalRole(raw);
  return ROLE_DEFINITIONS[canonical] || ROLE_DEFINITIONS.santri;
}

export const PERM_ACTIONS: { key: PermAction; label: string }[] = [
  { key: 'view', label: 'Lihat' },
  { key: 'create', label: 'Tambah' },
  { key: 'edit', label: 'Ubah' },
  { key: 'delete', label: 'Hapus' },
  { key: 'publish', label: 'Terbitkan' },
];

export interface UserPermissionOverride {
  id?: string;
  user_id: string;
  section: string;
  can_view?: boolean | null;
  can_create?: boolean | null;
  can_edit?: boolean | null;
  can_delete?: boolean | null;
  can_publish?: boolean | null;
  can_approve?: boolean | null;
  can_export?: boolean | null;
  reason?: string | null;
}

/** Daftar modul / halaman yang diatur pada matriks permission /admin/roles */
export const ADMIN_SECTIONS: { key: string; label: string; category?: string }[] = [
  { key: 'santri_tugas', label: 'Portal Santri: Tugas & Pengumpulan (/santri/tugas)', category: 'Portal & Akademik' },
  { key: 'guru_tugas', label: 'Portal Guru: Buat Tugas & Penilaian (/guru/tugas)', category: 'Portal & Akademik' },
  { key: 'performance', label: 'Evaluasi: Performance & Rapor Hasil Belajar (/performance)', category: 'Portal & Akademik' },
  { key: 'hafalan_setoran', label: 'Tahfidz: Setoran Hafalan Qur\'an (/smart-jm/hafidz)', category: 'Portal & Akademik' },
  { key: 'profile', label: 'Sistem: Dynamic Profile Semua Role (/profile)', category: 'Portal & Akademik' },
  { key: 'users', label: 'Manajemen: Kelola Seluruh User (/admin/users)', category: 'Pengaturan & Keamanan' },
  { key: 'roles', label: 'Pengaturan: Matriks Role & Dynamic Permissions (/admin/roles)', category: 'Pengaturan & Keamanan' },
  { key: 'slider_settings', label: 'Pengaturan: Kontrol Slider Global (/admin/slider-settings)', category: 'Pengaturan & Keamanan' },
  { key: 'visi_misi', label: 'Profil: Visi, Misi & Tujuan', category: 'CMS Website' },
  { key: 'sejarah', label: 'Profil: Sejarah Pesantren', category: 'CMS Website' },
  { key: 'fasilitas', label: 'JM Center: Fasilitas Pondok & Sekolah', category: 'CMS Website' },
  ...CRUD_SECTIONS.map((s) => ({
    key: s.key,
    label: `${s.group}: ${s.label}`,
    category: 'CMS Website',
  })),
];

export type PermRow = {
  role: string;
  section: string;
  can_view: boolean;
  can_create: boolean;
  can_edit: boolean;
  can_delete: boolean;
  can_publish: boolean;
};

export const colOf = (a: PermAction) => `can_${a}` as const;

export function can(
  perms: PermRow[],
  role: string | null | undefined,
  section: string,
  action: PermAction,
): boolean {
  if (!role) return false;
  const canonical = normalizeCanonicalRole(role);
  if (canonical === 'super_admin') return true;
  // Critical safety lock: only super_admin can ever mutate role_permissions matrix
  if (section === 'roles' && action !== 'view') return false;
  if (section === 'slider_settings') return false;

  const row = perms.find(
    (p) => (p.role === role || normalizeCanonicalRole(p.role) === canonical) && p.section === section,
  );
  if (row) {
    if (action === 'approve' || action === 'export') {
      return hasStaticPermission(canonical, section, action);
    }
    return Boolean((row as unknown as Record<string, boolean>)[colOf(action)]);
  }

  // Fallback to canonical static matrix when DB row doesn't explicitly exist
  return hasStaticPermission(canonical, section, action);
}

/**
 * 3-Level Evaluation: Super Admin > User Override > DB Role Permission > Static Matrix > Default Deny
 */
export function canUser(
  overrides: UserPermissionOverride[],
  perms: PermRow[],
  userId: string | null | undefined,
  role: string | null | undefined,
  section: string,
  action: PermAction,
): boolean {
  if (!role) return false;
  const canonical = normalizeCanonicalRole(role);
  if (canonical === 'super_admin') return true;
  // Critical lock: role_permissions write & slider_settings remain super_admin only
  if (section === 'roles' && action !== 'view') return false;
  if (section === 'slider_settings') return false;

  // 1. Cek User Override
  if (userId && overrides.length > 0) {
    const override = overrides.find((o) => o.user_id === userId && o.section === section);
    if (override && typeof (override as unknown as Record<string, unknown>)[colOf(action)] === 'boolean') {
      return Boolean((override as unknown as Record<string, unknown>)[colOf(action)]);
    }
  }

  // 2. Cek Role Permissions (DB + Static Matrix)
  return can(perms, role, section, action);
}
