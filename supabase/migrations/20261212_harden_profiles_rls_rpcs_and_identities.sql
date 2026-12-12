-- Migration: 20261212_harden_profiles_rls_rpcs_and_identities.sql
-- Security hardening:
-- 1. Drop ambiguous old 21-arg admin_upsert_user_account overload
-- 2. Revoke PUBLIC/anon EXECUTE on SECURITY DEFINER RPCs & trigger functions; lock search_path
-- 3. Fix horizontal student PII exposure & UPDATE role-escalation bypass on public.profiles
-- 4. Add defense-in-depth trigger protect_profile_sensitive_columns
-- 5. Backfill missing auth.identities & add missing performance indexes

DROP FUNCTION IF EXISTS public.admin_upsert_user_account(
  uuid, text, text, text, text, text, text, text, text, text, text,
  text[], text[], text, boolean, text, jsonb, text, text, jsonb, integer
);

REVOKE ALL ON FUNCTION public.admin_upsert_user_account(
  uuid, text, text, text, text, text, text, text, text, text, text,
  text[], text[], text, boolean, text, jsonb, text, text, jsonb, integer,
  text, text, text, text
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_upsert_user_account(
  uuid, text, text, text, text, text, text, text, text, text, text,
  text[], text[], text, boolean, text, jsonb, text, text, jsonb, integer,
  text, text, text, text
) TO authenticated;

REVOKE ALL ON FUNCTION public.admin_reset_user_password(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_reset_user_password(uuid, text) TO authenticated;

REVOKE ALL ON FUNCTION public.log_permission_override_change() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.prevent_last_super_admin_removal() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.protect_submission_grading() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sync_profile_to_admin_profiles() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.normalize_galeri_foto_row() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;

ALTER FUNCTION public.sync_profile_to_admin_profiles() SET search_path = 'public', 'pg_temp';
ALTER FUNCTION public.has_perm(text, text) SET search_path = 'public', 'pg_temp';
ALTER FUNCTION public.protect_submission_grading() SET search_path = 'public', 'pg_temp';
ALTER FUNCTION public.prevent_last_super_admin_removal() SET search_path = 'public', 'pg_temp';
ALTER FUNCTION public.log_permission_override_change() SET search_path = 'public', 'pg_temp';

DROP POLICY IF EXISTS "rls_profiles_select_all_roles" ON public.profiles;
DROP POLICY IF EXISTS "guru_select_all_profiles" ON public.profiles;
DROP POLICY IF EXISTS "santri_select_own_profile" ON public.profiles;
DROP POLICY IF EXISTS "santri_insert_own_profile" ON public.profiles;
DROP POLICY IF EXISTS "santri_update_own_profile" ON public.profiles;
DROP POLICY IF EXISTS "rls_profiles_modify_all_roles" ON public.profiles;

CREATE POLICY "profiles_select_authenticated_scoped"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING (
    (id = (SELECT auth.uid()))
    OR public.is_staff_or_guru()
    OR public.is_role('super_admin')
    OR public.is_role('kepsek')
    OR public.is_role('yayasan')
    OR (status_aktif IS TRUE AND role <> 'santri')
  );

CREATE POLICY "profiles_insert_authenticated_scoped"
  ON public.profiles
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (
      (id = (SELECT auth.uid()))
      AND (role = 'santri')
    )
    OR public.is_role('super_admin')
    OR public.is_role('kepsek')
    OR public.is_role('yayasan')
  );

CREATE POLICY "profiles_update_authenticated_scoped"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING (
    (id = (SELECT auth.uid()))
    OR public.is_role('super_admin')
    OR public.is_role('kepsek')
    OR public.is_role('yayasan')
  )
  WITH CHECK (
    (
      (id = (SELECT auth.uid()))
      AND (role = (SELECT p.role FROM public.profiles p WHERE p.id = (SELECT auth.uid())))
    )
    OR public.is_role('super_admin')
    OR public.is_role('kepsek')
    OR public.is_role('yayasan')
  );

CREATE POLICY "profiles_delete_super_admin_only"
  ON public.profiles
  FOR DELETE
  TO authenticated
  USING (public.is_role('super_admin'));

CREATE OR REPLACE FUNCTION public.protect_profile_sensitive_columns()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_caller_role text;
BEGIN
  IF v_uid IS NULL THEN
    RETURN NEW;
  END IF;

  v_caller_role := lower(btrim(COALESCE(public.current_user_role(), 'santri')));

  IF v_caller_role NOT IN ('super_admin', 'kepsek', 'kepala_sekolah', 'yayasan', 'admin_yayasan') THEN
    IF NEW.role IS DISTINCT FROM OLD.role THEN
      RAISE EXCEPTION 'Akses ditolak: Anda tidak dapat mengubah role akun.';
    END IF;
    IF NEW.status_aktif IS DISTINCT FROM OLD.status_aktif THEN
      RAISE EXCEPTION 'Akses ditolak: Anda tidak dapat mengubah status aktif akun.';
    END IF;
    IF v_caller_role = 'santri' THEN
      NEW.nis := OLD.nis;
      NEW.nisn := OLD.nisn;
      NEW.kelas := OLD.kelas;
      NEW.username := OLD.username;
      NEW.email := OLD.email;
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.protect_profile_sensitive_columns() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_protect_profile_sensitive_columns ON public.profiles;
CREATE TRIGGER trg_protect_profile_sensitive_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_sensitive_columns();

INSERT INTO auth.identities (
  id, user_id, identity_data, provider, provider_id, last_sign_in_at, created_at, updated_at
)
SELECT
  gen_random_uuid(),
  u.id,
  jsonb_build_object('sub', u.id::text, 'email', u.email),
  'email',
  u.id::text,
  u.last_sign_in_at,
  COALESCE(u.created_at, now()),
  now()
FROM auth.users u
WHERE u.email IS NOT NULL
  AND NOT EXISTS (
    SELECT 1 FROM auth.identities i
    WHERE i.user_id = u.id AND i.provider = 'email'
  );

CREATE INDEX IF NOT EXISTS idx_user_permission_overrides_granted_by
  ON public.user_permission_overrides (granted_by);

CREATE INDEX IF NOT EXISTS idx_profiles_active_santri_kelas_name
  ON public.profiles (kelas, full_name)
  WHERE role = 'santri' AND status_aktif = true;

CREATE OR REPLACE FUNCTION public.admin_reset_user_password(p_user_id uuid, p_new_password text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'auth', 'extensions', 'pg_temp'
AS $function$
DECLARE
  v_caller_id uuid;
  v_caller_role text;
  v_encrypted_pw text;
BEGIN
  v_caller_id := (SELECT auth.uid());
  IF v_caller_id IS NULL THEN
    RAISE EXCEPTION 'Akses ditolak: Anda belum terotentikasi.';
  END IF;

  IF p_new_password IS NULL OR length(btrim(p_new_password)) < 8 THEN
    RAISE EXCEPTION 'Kata sandi baru minimal 8 karakter.';
  END IF;

  SELECT role::text INTO v_caller_role
  FROM public.admin_profiles
  WHERE id = v_caller_id AND is_active = true;

  IF v_caller_role IS NULL OR v_caller_role NOT IN ('super_admin', 'kepsek', 'yayasan') THEN
    RAISE EXCEPTION 'Akses ditolak: Hanya Pimpinan / Super Admin yang berhak mereset password.';
  END IF;

  v_encrypted_pw := extensions.crypt(p_new_password, extensions.gen_salt('bf', 10));

  UPDATE auth.users
  SET encrypted_password = v_encrypted_pw,
      updated_at = now()
  WHERE id = p_user_id;

  UPDATE public.admin_profiles
  SET must_change_password = true,
      last_password_change = now(),
      updated_at = now()
  WHERE id = p_user_id;

  INSERT INTO public.audit_logs (user_id, role, action, module, section_id, new_data)
  VALUES (
    v_caller_id,
    v_caller_role,
    'reset_user_password',
    'users',
    p_user_id::text,
    jsonb_build_object('reset_by', v_caller_id)
  );

  RETURN jsonb_build_object('success', true);
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_reset_user_password(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_reset_user_password(uuid, text) TO authenticated;
