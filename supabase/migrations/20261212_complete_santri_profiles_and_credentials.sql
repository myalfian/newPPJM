-- Migration: 20261212_complete_santri_profiles_and_credentials.sql
-- Melengkapi default foto siswa (Putra/Putri), NISN, TTL, username, default password login,
-- serta memperluas RPC admin_upsert_user_account untuk field NISN & TTL.

UPDATE public.profiles
SET foto_url = CASE
  WHEN kelas IN ('Kelas 7 B', 'Kelas 8 B', 'Kelas 9 B') THEN '/images/avatars/santri-putri.svg'
  WHEN lower(COALESCE(nisn, nis, '')) IN ('temp002', 'temp005', 'temp006', 'temp008', 'temp009', 'temp012', 'temp013', 'temp018') THEN '/images/avatars/santri-putri.svg'
  ELSE '/images/avatars/santri-putra.svg'
END,
updated_at = now()
WHERE role = 'santri'
  AND (foto_url IS NULL OR btrim(foto_url) = '');

UPDATE public.profiles
SET
  nisn = COALESCE(NULLIF(btrim(nisn), ''), NULLIF(btrim(nis), ''), lower(username)),
  tempat_lahir = COALESCE(NULLIF(btrim(tempat_lahir), ''), 'Gresik'),
  tanggal_lahir = COALESCE(NULLIF(btrim(tanggal_lahir), ''), '2012-08-17'),
  ttl = COALESCE(
    NULLIF(btrim(ttl), ''),
    COALESCE(NULLIF(btrim(tempat_lahir), ''), 'Gresik') || ', ' || COALESCE(NULLIF(btrim(tanggal_lahir), ''), '2012-08-17')
  ),
  username = COALESCE(NULLIF(btrim(username), ''), lower(COALESCE(nisn, nis, split_part(email, '@', 1)))),
  updated_at = now()
WHERE role = 'santri'
  AND status_aktif = true
  AND (nisn IS NULL OR ttl IS NULL OR tempat_lahir IS NULL OR tanggal_lahir IS NULL OR username IS NULL);

UPDATE public.admin_profiles ap
SET
  avatar_url = COALESCE(NULLIF(btrim(ap.avatar_url), ''), p.foto_url),
  must_change_password = CASE
    WHEN p.email LIKE '%@santri.ppjm.sch.id' AND p.status_aktif = true THEN true
    ELSE ap.must_change_password
  END,
  updated_at = now()
FROM public.profiles p
WHERE ap.id = p.id
  AND p.role = 'santri';

CREATE OR REPLACE FUNCTION public.admin_upsert_user_account(
  p_id uuid DEFAULT NULL::uuid,
  p_email text DEFAULT NULL::text,
  p_password text DEFAULT NULL::text,
  p_full_name text DEFAULT NULL::text,
  p_username text DEFAULT NULL::text,
  p_role text DEFAULT 'santri'::text,
  p_nis text DEFAULT NULL::text,
  p_nip text DEFAULT NULL::text,
  p_kelas text DEFAULT NULL::text,
  p_angkatan text DEFAULT NULL::text,
  p_asrama_kamar text DEFAULT NULL::text,
  p_mapel_ampu text[] DEFAULT '{}'::text[],
  p_kelas_ampu text[] DEFAULT '{}'::text[],
  p_jabatan text DEFAULT NULL::text,
  p_status_aktif boolean DEFAULT true,
  p_foto_url text DEFAULT NULL::text,
  p_bio jsonb DEFAULT NULL::jsonb,
  p_alamat_lengkap text DEFAULT NULL::text,
  p_wa_number text DEFAULT NULL::text,
  p_wali_info jsonb DEFAULT NULL::jsonb,
  p_hafalan_juz integer DEFAULT 1,
  p_nisn text DEFAULT NULL::text,
  p_tempat_lahir text DEFAULT NULL::text,
  p_tanggal_lahir text DEFAULT NULL::text,
  p_ttl text DEFAULT NULL::text
)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_caller_id uuid;
  v_caller_role text;
  v_current_user_role text;
  v_uid uuid;
  v_email text;
  v_uname text;
  v_nisn text;
  v_ttl text;
  v_foto text;
  v_default_pw text;
BEGIN
  v_caller_id := (SELECT auth.uid());

  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Akses ditolak: Anda belum terotentikasi.';
  END IF;

  v_caller_role := lower(btrim(COALESCE(public.current_user_role(), 'santri')));

  IF p_role NOT IN ('super_admin', 'yayasan', 'kepsek', 'guru', 'musyrif', 'santri', 'ppdb', 'keuangan', 'humas', 'osis_pengurus') THEN
    RAISE EXCEPTION 'Role tidak valid: %', p_role;
  END IF;

  IF v_caller_role NOT IN ('super_admin', 'kepsek', 'kepala_sekolah', 'yayasan', 'admin_yayasan') THEN
    IF p_id IS NULL OR v_caller_id IS DISTINCT FROM p_id THEN
      RAISE EXCEPTION 'Akses ditolak: Anda tidak memiliki wewenang untuk membuat atau mengedit akun pengguna lain.';
    END IF;

    SELECT lower(btrim(role)) INTO v_current_user_role FROM public.profiles WHERE id = v_caller_id;
    IF p_role IS DISTINCT FROM v_current_user_role THEN
      RAISE EXCEPTION 'Akses ditolak: Anda tidak dapat mengubah peran akun Anda sendiri.';
    END IF;
  END IF;

  IF p_role = 'super_admin' AND v_caller_role <> 'super_admin' THEN
    RAISE EXCEPTION 'Akses ditolak: Hanya Super Admin yang dapat menetapkan peran Super Admin.';
  END IF;

  v_uid := COALESCE(p_id, gen_random_uuid());
  v_nisn := COALESCE(NULLIF(trim(p_nisn), ''), NULLIF(trim(p_nis), ''));
  v_uname := COALESCE(
    NULLIF(trim(p_username), ''),
    CASE WHEN p_role = 'santri' AND v_nisn IS NOT NULL THEN lower(v_nisn) ELSE NULL END,
    lower(regexp_replace(trim(p_full_name), '[^a-zA-Z0-9]+', '.', 'g'))
  );
  v_email := COALESCE(
    NULLIF(trim(p_email), ''),
    CASE WHEN p_role = 'santri' THEN v_uname || '@santri.ppjm.sch.id' ELSE v_uname || '@ppjauharulmaknuun.sch.id' END
  );
  v_ttl := COALESCE(
    NULLIF(trim(p_ttl), ''),
    CASE
      WHEN NULLIF(trim(p_tempat_lahir), '') IS NOT NULL AND NULLIF(trim(p_tanggal_lahir), '') IS NOT NULL
        THEN trim(p_tempat_lahir) || ', ' || trim(p_tanggal_lahir)
      ELSE COALESCE(NULLIF(trim(p_tempat_lahir), ''), NULLIF(trim(p_tanggal_lahir), ''))
    END
  );
  v_foto := COALESCE(
    NULLIF(trim(p_foto_url), ''),
    CASE
      WHEN p_role = 'santri' AND COALESCE(p_kelas, '') ~* 'B$' THEN '/images/avatars/santri-putri.svg'
      WHEN p_role = 'santri' THEN '/images/avatars/santri-putra.svg'
      ELSE NULL
    END
  );
  v_default_pw := encode(extensions.gen_random_bytes(16), 'base64');

  INSERT INTO auth.users (
    id, instance_id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
    confirmation_token, email_change, email_change_token_new, recovery_token
  )
  VALUES (
    v_uid, '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated', v_email,
    extensions.crypt(COALESCE(NULLIF(p_password, ''), v_default_pw), extensions.gen_salt('bf')),
    now(),
    jsonb_build_object('provider', 'email', 'providers', jsonb_build_array('email'), 'role', p_role),
    jsonb_build_object('full_name', trim(p_full_name), 'role', p_role, 'nis', COALESCE(p_nis, v_nisn), 'nisn', v_nisn, 'kelas', p_kelas),
    now(), now(), '', '', '', ''
  )
  ON CONFLICT (id) DO UPDATE SET
    email = EXCLUDED.email,
    raw_app_meta_data = auth.users.raw_app_meta_data || jsonb_build_object('role', p_role),
    raw_user_meta_data = auth.users.raw_user_meta_data || jsonb_build_object('full_name', trim(p_full_name), 'role', p_role),
    encrypted_password = CASE
      WHEN p_password IS NOT NULL AND p_password <> '' THEN extensions.crypt(p_password, extensions.gen_salt('bf'))
      ELSE auth.users.encrypted_password
    END,
    updated_at = now();

  INSERT INTO auth.identities (
    id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at
  )
  SELECT
    gen_random_uuid(),
    v_uid,
    jsonb_build_object('sub', v_uid::text, 'email', v_email),
    'email',
    v_uid::text,
    null,
    now(),
    now()
  WHERE NOT EXISTS (
    SELECT 1 FROM auth.identities WHERE user_id = v_uid AND provider = 'email'
  );

  INSERT INTO public.profiles (
    id, full_name, email, username, role,
    nis, nisn, nip, kelas, angkatan, asrama_kamar, kamar_asrama,
    tempat_lahir, tanggal_lahir, ttl,
    mapel_ampu, mapel_diampu, kelas_ampu, jabatan,
    status_aktif, foto_url, bio, alamat_lengkap, wa_number, phone,
    wali_info, wali_santri, no_wa_wali, hafalan_juz,
    created_at, updated_at, last_login
  )
  VALUES (
    v_uid, trim(p_full_name), v_email, v_uname, p_role,
    COALESCE(NULLIF(trim(p_nis), ''), v_nisn), v_nisn, p_nip, p_kelas, p_angkatan, p_asrama_kamar, p_asrama_kamar,
    NULLIF(trim(p_tempat_lahir), ''), NULLIF(trim(p_tanggal_lahir), ''), v_ttl,
    COALESCE(p_mapel_ampu, '{}'::text[]), COALESCE(p_mapel_ampu, '{}'::text[]), COALESCE(p_kelas_ampu, '{}'::text[]), p_jabatan,
    COALESCE(p_status_aktif, true), v_foto,
    COALESCE(p_bio, jsonb_build_object('type', 'doc', 'content', jsonb_build_array(jsonb_build_object('type', 'paragraph', 'content', jsonb_build_array(jsonb_build_object('type', 'text', 'text', trim(p_full_name) || ' — Sivitas Akademika SMP Plus Jauharul Maknuun.')))))),
    p_alamat_lengkap, p_wa_number, p_wa_number,
    COALESCE(p_wali_info, '{"nama_ayah": "", "nama_ibu": "", "kontak_wali": "", "pekerjaan": ""}'::jsonb),
    p_wali_info->>'nama_ayah', p_wali_info->>'kontak_wali', GREATEST(0, LEAST(30, COALESCE(p_hafalan_juz, 1))),
    now(), now(), now()
  )
  ON CONFLICT (id) DO UPDATE SET
    full_name = EXCLUDED.full_name,
    email = EXCLUDED.email,
    username = EXCLUDED.username,
    role = EXCLUDED.role,
    nis = COALESCE(EXCLUDED.nis, public.profiles.nis),
    nisn = COALESCE(EXCLUDED.nisn, public.profiles.nisn),
    nip = COALESCE(EXCLUDED.nip, public.profiles.nip),
    kelas = COALESCE(EXCLUDED.kelas, public.profiles.kelas),
    angkatan = COALESCE(EXCLUDED.angkatan, public.profiles.angkatan),
    asrama_kamar = COALESCE(EXCLUDED.asrama_kamar, public.profiles.asrama_kamar),
    kamar_asrama = COALESCE(EXCLUDED.kamar_asrama, public.profiles.kamar_asrama),
    tempat_lahir = COALESCE(EXCLUDED.tempat_lahir, public.profiles.tempat_lahir),
    tanggal_lahir = COALESCE(EXCLUDED.tanggal_lahir, public.profiles.tanggal_lahir),
    ttl = COALESCE(EXCLUDED.ttl, public.profiles.ttl),
    mapel_ampu = CASE WHEN array_length(EXCLUDED.mapel_ampu, 1) > 0 THEN EXCLUDED.mapel_ampu ELSE public.profiles.mapel_ampu END,
    mapel_diampu = CASE WHEN array_length(EXCLUDED.mapel_diampu, 1) > 0 THEN EXCLUDED.mapel_diampu ELSE public.profiles.mapel_diampu END,
    kelas_ampu = CASE WHEN array_length(EXCLUDED.kelas_ampu, 1) > 0 THEN EXCLUDED.kelas_ampu ELSE public.profiles.kelas_ampu END,
    jabatan = COALESCE(EXCLUDED.jabatan, public.profiles.jabatan),
    status_aktif = COALESCE(EXCLUDED.status_aktif, public.profiles.status_aktif),
    foto_url = COALESCE(EXCLUDED.foto_url, public.profiles.foto_url),
    bio = COALESCE(EXCLUDED.bio, public.profiles.bio),
    alamat_lengkap = COALESCE(EXCLUDED.alamat_lengkap, public.profiles.alamat_lengkap),
    wa_number = COALESCE(EXCLUDED.wa_number, public.profiles.wa_number),
    phone = COALESCE(EXCLUDED.phone, public.profiles.phone),
    wali_info = COALESCE(EXCLUDED.wali_info, public.profiles.wali_info),
    hafalan_juz = GREATEST(0, LEAST(30, COALESCE(EXCLUDED.hafalan_juz, public.profiles.hafalan_juz))),
    updated_at = now();

  RETURN v_uid;
END;
$function$;
