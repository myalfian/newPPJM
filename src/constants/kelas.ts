import { useState, useEffect } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

/**
 * Daftar resmi kelas SMP Plus Jauharul Maknuun (sinkron dengan tabel public.master_kelas).
 */
export const DEFAULT_KELAS_LIST = [
  'Kelas 7 A',
  'Kelas 7 B',
  'Kelas 8 A',
  'Kelas 8 B',
  'Kelas 9 A',
  'Kelas 9 B',
  'Kelas Temporary',
] as const;

/** Default kelas untuk santri baru yang belum ditempatkan ke rombel tetap */
export const DEFAULT_SANTRI_KELAS = 'Kelas Temporary';

/** Default kelas aktif untuk tampilan dashboard/performa guru */
export const DEFAULT_ACTIVE_KELAS = 'Kelas 8 A';

/** Default foto lokal santri putra & putri */
export const DEFAULT_SANTRI_AVATAR_PUTRA = '/images/avatars/santri-putra.svg';
export const DEFAULT_SANTRI_AVATAR_PUTRI = '/images/avatars/santri-putri.svg';

const TINGKAT_ORDER: Record<string, number> = {
  '7': 1,
  '8': 2,
  '9': 3,
  Temporary: 4,
};

/** Pilih default avatar santri berdasarkan kelas (B = Putri, A = Putra) */
export function getDefaultSantriAvatar(kelas?: string | null): string {
  const k = (kelas || '').trim().toUpperCase();
  if (k.endsWith(' B') || k.endsWith('B')) {
    return DEFAULT_SANTRI_AVATAR_PUTRI;
  }
  return DEFAULT_SANTRI_AVATAR_PUTRA;
}

/** Validasi URL foto/avatar agar aman dari injeksi javascript:/data:text/html */
export function isSafeAvatarUrl(url?: string | null): boolean {
  if (!url || typeof url !== 'string') return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

/**
 * Memformat tampilan nama kelas agar tidak pernah muncul ganda seperti "Kelas Kelas 8 A".
 */
export function formatKelasLabel(kelas?: string | null, fallback = DEFAULT_SANTRI_KELAS): string {
  const raw = (kelas || '').trim();
  if (!raw) return fallback;
  if (/^kelas\s+/i.test(raw) || /^semua\s+kelas$/i.test(raw)) {
    return raw;
  }
  return `Kelas ${raw}`;
}

const CACHE_TTL_MS = 60_000;
let cachedMasterKelas: { list: string[]; fetchedAt: number } | null = null;
let inflightPromise: Promise<string[]> | null = null;

/** Paksa muat ulang daftar kelas dari Supabase saat data master_kelas diubah di admin */
export function invalidateMasterKelasCache(): void {
  cachedMasterKelas = null;
}

async function fetchMasterKelasList(): Promise<string[]> {
  if (!isSupabaseConfigured()) return [...DEFAULT_KELAS_LIST];
  try {
    const { data, error } = await (supabase as any)
      .from('master_kelas')
      .select('nama_kelas, tingkat, is_active')
      .eq('is_active', true);

    if (error || !Array.isArray(data) || data.length === 0) {
      return [...DEFAULT_KELAS_LIST];
    }

    const sorted = [...data]
      .filter((row: any) => typeof row?.nama_kelas === 'string' && row.nama_kelas.trim().length > 0)
      .sort((a: any, b: any) => {
        const oa = TINGKAT_ORDER[String(a.tingkat || '')] ?? 99;
        const ob = TINGKAT_ORDER[String(b.tingkat || '')] ?? 99;
        if (oa !== ob) return oa - ob;
        return String(a.nama_kelas).localeCompare(String(b.nama_kelas), 'id');
      })
      .map((row: any) => String(row.nama_kelas).trim());

    if (sorted.length === 0) return [...DEFAULT_KELAS_LIST];
    cachedMasterKelas = { list: sorted, fetchedAt: Date.now() };
    return sorted;
  } catch {
    return [...DEFAULT_KELAS_LIST];
  }
}

/**
 * Mengambil daftar kelas aktif dari Supabase (public.master_kelas) dengan fallback instan
 * ke DEFAULT_KELAS_LIST dan penyegaran berkala setiap 60 detik.
 */
export function useMasterKelas(options?: { includeSemua?: boolean }): string[] {
  const includeSemua = Boolean(options?.includeSemua);
  const [list, setList] = useState<string[]>(() =>
    cachedMasterKelas ? [...cachedMasterKelas.list] : [...DEFAULT_KELAS_LIST]
  );

  useEffect(() => {
    let active = true;
    const isFresh =
      cachedMasterKelas && Date.now() - cachedMasterKelas.fetchedAt < CACHE_TTL_MS;
    if (isFresh && cachedMasterKelas) {
      setList(cachedMasterKelas.list);
      return;
    }

    if (!inflightPromise) {
      inflightPromise = fetchMasterKelasList().finally(() => {
        inflightPromise = null;
      });
    }
    inflightPromise.then((res) => {
      if (active && res.length > 0) {
        setList(res);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  if (includeSemua) {
    return list.includes('Semua Kelas') ? list : [...list, 'Semua Kelas'];
  }
  return list;
}
