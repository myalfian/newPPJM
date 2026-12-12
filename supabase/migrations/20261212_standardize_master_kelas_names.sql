-- Standardize class names across master_kelas, profiles, tugas, and onboarding triggers
-- Official list: Kelas 7 A, Kelas 7 B, Kelas 8 A, Kelas 8 B, Kelas 9 A, Kelas 9 B, Kelas Temporary

ALTER TABLE public.master_kelas
  DROP CONSTRAINT IF EXISTS master_kelas_tingkat_check;

ALTER TABLE public.master_kelas
  ADD CONSTRAINT master_kelas_tingkat_check
  CHECK (tingkat = ANY (ARRAY['7'::text, '8'::text, '9'::text, 'Temporary'::text]));

INSERT INTO public.master_kelas (nama_kelas, tingkat, keterangan, is_active)
VALUES
  ('Kelas 7 A', '7', 'Rombel Kelas 7 A SMP Plus Jauharul Maknuun', true),
  ('Kelas 7 B', '7', 'Rombel Kelas 7 B SMP Plus Jauharul Maknuun', true),
  ('Kelas 8 A', '8', 'Rombel Kelas 8 A SMP Plus Jauharul Maknuun', true),
  ('Kelas 8 B', '8', 'Rombel Kelas 8 B SMP Plus Jauharul Maknuun', true),
  ('Kelas 9 A', '9', 'Rombel Kelas 9 A SMP Plus Jauharul Maknuun', true),
  ('Kelas 9 B', '9', 'Rombel Kelas 9 B SMP Plus Jauharul Maknuun', true),
  ('Kelas Temporary', 'Temporary', 'Kelas sementara untuk penempatan santri baru sebelum pembagian rombel', true)
ON CONFLICT (nama_kelas) DO UPDATE SET
  tingkat = EXCLUDED.tingkat,
  keterangan = EXCLUDED.keterangan,
  is_active = true,
  updated_at = now();

UPDATE public.profiles
SET kelas = CASE kelas
  WHEN 'VII-A Tahfidz' THEN 'Kelas 7 A'
  WHEN '7A' THEN 'Kelas 7 A'
  WHEN 'Kelas 7A' THEN 'Kelas 7 A'
  WHEN 'VII-B Sains STEM' THEN 'Kelas 7 B'
  WHEN '7B' THEN 'Kelas 7 B'
  WHEN 'Kelas 7B' THEN 'Kelas 7 B'
  WHEN 'VIII-A Tahfidz' THEN 'Kelas 8 A'
  WHEN '8A' THEN 'Kelas 8 A'
  WHEN 'Kelas 8A' THEN 'Kelas 8 A'
  WHEN 'VIII-B Sains STEM' THEN 'Kelas 8 B'
  WHEN '8B' THEN 'Kelas 8 B'
  WHEN 'Kelas 8B' THEN 'Kelas 8 B'
  WHEN 'IX-A Tahfidz' THEN 'Kelas 9 A'
  WHEN '9A' THEN 'Kelas 9 A'
  WHEN 'Kelas 9A' THEN 'Kelas 9 A'
  WHEN 'IX-B Sains STEM' THEN 'Kelas 9 B'
  WHEN '9B' THEN 'Kelas 9 B'
  WHEN 'Kelas 9B' THEN 'Kelas 9 B'
  ELSE kelas
END,
updated_at = now()
WHERE kelas IN (
  'VII-A Tahfidz', '7A', 'Kelas 7A',
  'VII-B Sains STEM', '7B', 'Kelas 7B',
  'VIII-A Tahfidz', '8A', 'Kelas 8A',
  'VIII-B Sains STEM', '8B', 'Kelas 8B',
  'IX-A Tahfidz', '9A', 'Kelas 9A',
  'IX-B Sains STEM', '9B', 'Kelas 9B'
);

UPDATE public.profiles p
SET kelas_ampu = (
  SELECT array_agg(mapped ORDER BY first_ord)
  FROM (
    SELECT mapped, MIN(ord) AS first_ord
    FROM (
      SELECT
        ord,
        CASE elem
          WHEN 'VII-A Tahfidz' THEN 'Kelas 7 A'
          WHEN '7A' THEN 'Kelas 7 A'
          WHEN 'Kelas 7A' THEN 'Kelas 7 A'
          WHEN 'VII-B Sains STEM' THEN 'Kelas 7 B'
          WHEN '7B' THEN 'Kelas 7 B'
          WHEN 'Kelas 7B' THEN 'Kelas 7 B'
          WHEN 'VIII-A Tahfidz' THEN 'Kelas 8 A'
          WHEN '8A' THEN 'Kelas 8 A'
          WHEN 'Kelas 8A' THEN 'Kelas 8 A'
          WHEN 'VIII-B Sains STEM' THEN 'Kelas 8 B'
          WHEN '8B' THEN 'Kelas 8 B'
          WHEN 'Kelas 8B' THEN 'Kelas 8 B'
          WHEN 'IX-A Tahfidz' THEN 'Kelas 9 A'
          WHEN '9A' THEN 'Kelas 9 A'
          WHEN 'Kelas 9A' THEN 'Kelas 9 A'
          WHEN 'IX-B Sains STEM' THEN 'Kelas 9 B'
          WHEN '9B' THEN 'Kelas 9 B'
          WHEN 'Kelas 9B' THEN 'Kelas 9 B'
          ELSE elem
        END AS mapped
      FROM unnest(p.kelas_ampu) WITH ORDINALITY AS t(elem, ord)
    ) s
    GROUP BY mapped
  ) dedup
),
updated_at = now()
WHERE p.kelas_ampu IS NOT NULL
  AND p.kelas_ampu && ARRAY[
    'VII-A Tahfidz', '7A', 'Kelas 7A',
    'VII-B Sains STEM', '7B', 'Kelas 7B',
    'VIII-A Tahfidz', '8A', 'Kelas 8A',
    'VIII-B Sains STEM', '8B', 'Kelas 8B',
    'IX-A Tahfidz', '9A', 'Kelas 9A',
    'IX-B Sains STEM', '9B', 'Kelas 9B'
  ]::text[];

UPDATE public.tugas
SET kelas_target = CASE kelas_target
  WHEN 'VII-A Tahfidz' THEN 'Kelas 7 A'
  WHEN '7A' THEN 'Kelas 7 A'
  WHEN 'Kelas 7A' THEN 'Kelas 7 A'
  WHEN 'VII-B Sains STEM' THEN 'Kelas 7 B'
  WHEN '7B' THEN 'Kelas 7 B'
  WHEN 'Kelas 7B' THEN 'Kelas 7 B'
  WHEN 'VIII-A Tahfidz' THEN 'Kelas 8 A'
  WHEN '8A' THEN 'Kelas 8 A'
  WHEN 'Kelas 8A' THEN 'Kelas 8 A'
  WHEN 'VIII-B Sains STEM' THEN 'Kelas 8 B'
  WHEN '8B' THEN 'Kelas 8 B'
  WHEN 'Kelas 8B' THEN 'Kelas 8 B'
  WHEN 'IX-A Tahfidz' THEN 'Kelas 9 A'
  WHEN '9A' THEN 'Kelas 9 A'
  WHEN 'Kelas 9A' THEN 'Kelas 9 A'
  WHEN 'IX-B Sains STEM' THEN 'Kelas 9 B'
  WHEN '9B' THEN 'Kelas 9 B'
  WHEN 'Kelas 9B' THEN 'Kelas 9 B'
  ELSE kelas_target
END
WHERE kelas_target IN (
  'VII-A Tahfidz', '7A', 'Kelas 7A',
  'VII-B Sains STEM', '7B', 'Kelas 7B',
  'VIII-A Tahfidz', '8A', 'Kelas 8A',
  'VIII-B Sains STEM', '8B', 'Kelas 8B',
  'IX-A Tahfidz', '9A', 'Kelas 9A',
  'IX-B Sains STEM', '9B', 'Kelas 9B'
);

UPDATE public.tugas tg
SET kelas_targets = (
  SELECT array_agg(mapped ORDER BY first_ord)
  FROM (
    SELECT mapped, MIN(ord) AS first_ord
    FROM (
      SELECT
        ord,
        CASE elem
          WHEN 'VII-A Tahfidz' THEN 'Kelas 7 A'
          WHEN '7A' THEN 'Kelas 7 A'
          WHEN 'Kelas 7A' THEN 'Kelas 7 A'
          WHEN 'VII-B Sains STEM' THEN 'Kelas 7 B'
          WHEN '7B' THEN 'Kelas 7 B'
          WHEN 'Kelas 7B' THEN 'Kelas 7 B'
          WHEN 'VIII-A Tahfidz' THEN 'Kelas 8 A'
          WHEN '8A' THEN 'Kelas 8 A'
          WHEN 'Kelas 8A' THEN 'Kelas 8 A'
          WHEN 'VIII-B Sains STEM' THEN 'Kelas 8 B'
          WHEN '8B' THEN 'Kelas 8 B'
          WHEN 'Kelas 8B' THEN 'Kelas 8 B'
          WHEN 'IX-A Tahfidz' THEN 'Kelas 9 A'
          WHEN '9A' THEN 'Kelas 9 A'
          WHEN 'Kelas 9A' THEN 'Kelas 9 A'
          WHEN 'IX-B Sains STEM' THEN 'Kelas 9 B'
          WHEN '9B' THEN 'Kelas 9 B'
          WHEN 'Kelas 9B' THEN 'Kelas 9 B'
          ELSE elem
        END AS mapped
      FROM unnest(tg.kelas_targets) WITH ORDINALITY AS t(elem, ord)
    ) s
    GROUP BY mapped
  ) dedup
)
WHERE tg.kelas_targets IS NOT NULL
  AND tg.kelas_targets && ARRAY[
    'VII-A Tahfidz', '7A', 'Kelas 7A',
    'VII-B Sains STEM', '7B', 'Kelas 7B',
    'VIII-A Tahfidz', '8A', 'Kelas 8A',
    'VIII-B Sains STEM', '8B', 'Kelas 8B',
    'IX-A Tahfidz', '9A', 'Kelas 9A',
    'IX-B Sains STEM', '9B', 'Kelas 9B'
  ]::text[];

UPDATE public.guru_schedule
SET kelas = CASE kelas
  WHEN 'VII-A Tahfidz' THEN 'Kelas 7 A'
  WHEN 'VII-B Sains STEM' THEN 'Kelas 7 B'
  WHEN 'VIII-A Tahfidz' THEN 'Kelas 8 A'
  WHEN 'VIII-B Sains STEM' THEN 'Kelas 8 B'
  WHEN 'IX-A Tahfidz' THEN 'Kelas 9 A'
  WHEN 'IX-B Sains STEM' THEN 'Kelas 9 B'
  ELSE kelas
END
WHERE kelas IN ('VII-A Tahfidz', 'VII-B Sains STEM', 'VIII-A Tahfidz', 'VIII-B Sains STEM', 'IX-A Tahfidz', 'IX-B Sains STEM');

UPDATE public.admin_profiles
SET class = CASE class
  WHEN 'VII-A Tahfidz' THEN 'Kelas 7 A'
  WHEN 'VII-B Sains STEM' THEN 'Kelas 7 B'
  WHEN 'VIII-A Tahfidz' THEN 'Kelas 8 A'
  WHEN 'VIII-B Sains STEM' THEN 'Kelas 8 B'
  WHEN 'IX-A Tahfidz' THEN 'Kelas 9 A'
  WHEN 'IX-B Sains STEM' THEN 'Kelas 9 B'
  ELSE class
END
WHERE class IN ('VII-A Tahfidz', 'VII-B Sains STEM', 'VIII-A Tahfidz', 'VIII-B Sains STEM', 'IX-A Tahfidz', 'IX-B Sains STEM');

UPDATE public.osis_structure
SET class = CASE class
  WHEN 'VII-A Tahfidz' THEN 'Kelas 7 A'
  WHEN 'VII-B Sains STEM' THEN 'Kelas 7 B'
  WHEN 'VIII-A Tahfidz' THEN 'Kelas 8 A'
  WHEN 'VIII-B Sains STEM' THEN 'Kelas 8 B'
  WHEN 'IX-A Tahfidz' THEN 'Kelas 9 A'
  WHEN 'IX-B Sains STEM' THEN 'Kelas 9 B'
  ELSE class
END
WHERE class IN ('VII-A Tahfidz', 'VII-B Sains STEM', 'VIII-A Tahfidz', 'VIII-B Sains STEM', 'IX-A Tahfidz', 'IX-B Sains STEM');

ALTER TABLE public.profiles
  ALTER COLUMN kelas SET DEFAULT 'Kelas Temporary';

ALTER TABLE public.profiles
  ALTER COLUMN kelas_ampu SET DEFAULT ARRAY['Kelas 7 A', 'Kelas 8 A', 'Kelas 9 A']::text[];

ALTER TABLE public.tugas
  ALTER COLUMN kelas_targets SET DEFAULT ARRAY['Kelas 8 A']::text[];

CREATE OR REPLACE FUNCTION public.handle_new_user()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_role text;
  v_name text;
BEGIN
  v_role := COALESCE(NULLIF(NEW.raw_user_meta_data->>'role', ''), 'santri');
  v_name := COALESCE(NULLIF(NEW.raw_user_meta_data->>'full_name', ''), split_part(NEW.email, '@', 1));

  INSERT INTO public.profiles (
    id, full_name, email, username, role, status_aktif,
    nis, nip, kelas, angkatan, asrama_kamar, kamar_asrama, jabatan, wa_number,
    created_at, updated_at, last_login
  )
  VALUES (
    NEW.id,
    v_name,
    NEW.email,
    split_part(NEW.email, '@', 1),
    v_role,
    true,
    NEW.raw_user_meta_data->>'nis',
    NEW.raw_user_meta_data->>'nip',
    COALESCE(NULLIF(NEW.raw_user_meta_data->>'kelas', ''), CASE WHEN v_role = 'santri' THEN 'Kelas Temporary' ELSE NULL END),
    COALESCE(NEW.raw_user_meta_data->>'angkatan', CASE WHEN v_role = 'santri' THEN '2026' ELSE NULL END),
    NEW.raw_user_meta_data->>'asrama_kamar',
    NEW.raw_user_meta_data->>'asrama_kamar',
    NEW.raw_user_meta_data->>'jabatan',
    NEW.raw_user_meta_data->>'phone',
    now(),
    now(),
    now()
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    last_login = now();

  BEGIN
    INSERT INTO public.admin_profiles (id, full_name, email, role, is_active)
    VALUES (NEW.id, v_name, NEW.email, v_role::public.user_role, true)
    ON CONFLICT (id) DO UPDATE SET
      full_name = EXCLUDED.full_name,
      email = EXCLUDED.email;
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.ensure_santri_profile(
  p_full_name text DEFAULT 'Ahmad Fauzan Al-Maknuun'::text,
  p_email text DEFAULT NULL::text
)
 RETURNS profiles
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_profile public.profiles;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  INSERT INTO public.profiles (
    id, full_name, email, nis, kelas, angkatan, kamar_asrama, wali_santri, no_wa_wali, hafalan_juz, role
  )
  VALUES (
    v_uid,
    COALESCE(NULLIF(p_full_name, ''), 'Ahmad Fauzan Al-Maknuun'),
    p_email,
    '202508014',
    'Kelas Temporary',
    '2025',
    'Al-Ghazali 03',
    'H. Abdul Karim',
    '0812-3456-7890',
    5,
    'santri'
  )
  ON CONFLICT (id) DO NOTHING;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_uid;

  IF NOT EXISTS (SELECT 1 FROM public.performance WHERE santri_id = v_uid) THEN
    INSERT INTO public.performance (santri_id, mapel, jenis, nilai, predikat, semester, catatan_musyrif)
    VALUES
      (v_uid, 'Tahfidzul Qur''an', 'tahfidz', 95, 'A+', 'Ganjil 2026/2027', 'Makharijul huruf dan kelancaran murojaah Juz 29–30 sangat mutqin. Pertahankan istiqomah tahajjud dan deresan bada subuh.'),
      (v_uid, 'Adab & Akhlak Pesantren', 'adab', 96, 'A+', 'Ganjil 2026/2027', 'Sangat santun kepada masyayikh & asatidz, tertib berjamaah lima waktu di shaf pertama, dan aktif piket kamar Al-Ghazali 03.'),
      (v_uid, 'IPA & Robotika STEM', 'uas', 91, 'A', 'Ganjil 2026/2027', 'Pemahaman konsep Hukum Pascal pada proyek Hydrolift sangat baik, analisis data percobaan lengkap.'),
      (v_uid, 'Bahasa Mandarin', 'uts', 89, 'A', 'Ganjil 2026/2027', 'Pelafalan nada (shengdiao) Pinyin dan penulisan guratan Hanzi dasar pada topik Perkenalan Diri sangat rapi.'),
      (v_uid, 'Fiqih Madrasah Diniyah', 'uas', 93, 'A', 'Ganjil 2026/2027', 'Mampu membaca dan memaknai matan Fathul Qorib bab Thaharah & Shalat dengan kaidah nahwu sharaf yang tepat.'),
      (v_uid, 'Bahasa Arab & Inggris', 'harian', 90, 'A', 'Ganjil 2026/2027', 'Aktif mempraktikkan Password 4 Bahasa dan Muhadasah pagi bersama rekan asrama.');
  END IF;

  IF NOT EXISTS (SELECT 1 FROM public.hafalan_setoran WHERE santri_id = v_uid) THEN
    INSERT INTO public.hafalan_setoran (santri_id, surah, ayat_dari, ayat_sampai, juz, status, penyimak_nama, catatan, tanggal)
    VALUES
      (v_uid, 'Al-Mulk', 1, 30, 29, 'lancar', 'Ustadz Fadly, S.Pd.', 'Tasmi'' 1 surah penuh bil-ghoib tanpa teguran, tajwid sangat tartil.', now() - interval '1 day'),
      (v_uid, 'Al-Qalam', 1, 25, 29, 'lancar', 'Ustadz Fadly, S.Pd.', 'Hafalan baru lancar, perhatikan dengung ikhfa pada ayat 14-18.', now() - interval '3 days'),
      (v_uid, 'Al-Qalam', 26, 52, 29, 'kurang', 'Ustadz Fadly, S.Pd.', 'Perlu diulang murojaah pada ayat 35-42 agar sambungan ayat lebih kuat.', now() - interval '5 days'),
      (v_uid, 'An-Naba''', 1, 40, 30, 'lancar', 'Ustadz Fadly, S.Pd.', 'Murojaah pekanan Juz 30 mutqin.', now() - interval '6 days');
  END IF;

  RETURN v_profile;
END;
$function$;
