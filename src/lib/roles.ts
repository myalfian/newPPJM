/**
 * Route-level role helpers backed by the Single Source of Truth in src/config/permissions.ts.
 * "guest" is NOT stored in the database: it is the state of a visitor with no Supabase session.
 */
import {
  type AppRole,
  ROLE_DEFINITIONS,
  parseCanonicalAppRole,
} from '../config/permissions';

export type { AppRole };

export const ROLE_LABEL: Record<AppRole, string> = {
  guest: 'Guest',
  super_admin: ROLE_DEFINITIONS.super_admin.label,
  yayasan: ROLE_DEFINITIONS.yayasan.label,
  kepsek: ROLE_DEFINITIONS.kepsek.label,
  guru: ROLE_DEFINITIONS.guru.label,
  musyrif: ROLE_DEFINITIONS.musyrif.label,
  santri: ROLE_DEFINITIONS.santri.label,
  ppdb: ROLE_DEFINITIONS.ppdb.label,
  keuangan: ROLE_DEFINITIONS.keuangan.label,
  humas: ROLE_DEFINITIONS.humas.label,
  osis_pengurus: ROLE_DEFINITIONS.osis_pengurus.label,
};

/** Returns null when the value is empty / unknown (so callers can fall back). */
export function parseAppRole(raw?: string | null): AppRole | null {
  return parseCanonicalAppRole(raw);
}

const ADMIN_AREA_ROLES: AppRole[] = [
  'super_admin',
  'yayasan',
  'kepsek',
  'humas',
  'ppdb',
  'keuangan',
  'osis_pengurus',
];

export interface ProtectedArea {
  prefix: string;
  allowed: AppRole[];
  label: string;
}

export const PROTECTED_AREAS: ProtectedArea[] = [
  { prefix: '/santri', allowed: ['santri', 'guru', 'musyrif', 'super_admin'], label: 'Portal Santri' },
  { prefix: '/guru', allowed: ['guru', 'musyrif', 'kepsek', 'super_admin'], label: 'Portal Guru & Musyrif' },
  { prefix: '/admin', allowed: ADMIN_AREA_ROLES, label: 'Panel Admin' },
];

export function matchProtectedArea(pathname: string): ProtectedArea | null {
  return (
    PROTECTED_AREAS.find((a) => pathname === a.prefix || pathname.startsWith(a.prefix + '/')) ?? null
  );
}

export function canAccessPath(role: AppRole, pathname: string): boolean {
  const area = matchProtectedArea(pathname);
  if (!area) return true; // public route
  return area.allowed.includes(role);
}

/** Default landing page after login — synchronized with ROLE_DEFINITIONS. */
export function homeForRole(role: AppRole): string {
  if (role === 'guest') return '/';
  return ROLE_DEFINITIONS[role]?.defaultRoute ?? '/';
}

/** Only same-origin relative paths are accepted (prevents open-redirect). */
export function safeRedirectPath(raw: string | null | undefined): string | null {
  if (!raw) return null;
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/\\')) return null;
  if (/[\u0000-\u001f]/.test(raw)) return null;
  if (raw.startsWith('/login')) return null;
  return raw;
}

export const LOGIN_SECTION_ID = 'login-section';

export function buildLoginUrl(opts: { as?: string; redirect?: string; from?: string } = {}): string {
  const q = new URLSearchParams();
  if (opts.as) q.set('as', opts.as);
  if (opts.from) q.set('from', opts.from);
  const safe = safeRedirectPath(opts.redirect);
  if (safe) q.set('redirect', safe);
  const qs = q.toString();
  return `/login${qs ? `?${qs}` : ''}#${LOGIN_SECTION_ID}`;
}
