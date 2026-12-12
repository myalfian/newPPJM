-- Migration: 20261212_harden_8_roles_rls_and_storage.sql
-- Hardening, ownership scoping, and frontend<->backend permission synchronization
-- for the 8 staff/educator/student-org roles:
--   yayasan, kepsek, guru, musyrif, ppdb, keuangan, humas, osis_pengurus
-- Without modifying santri or super_admin workflows.

-- ============================================================================
-- 1. SYNC public.role_permissions WITH SINGLE SOURCE OF TRUTH MATRIX
-- ============================================================================

-- CRITICAL #1 FIX: Revoke privilege escalation on 'roles' & 'site_settings' from humas/kepsek
UPDATE public.role_permissions
SET can_view = false, can_create = false, can_edit = false, can_delete = false, can_publish = false, updated_at = now()
WHERE role = 'humas' AND section IN ('roles', 'site_settings', 'users', 'slider_settings');

UPDATE public.role_permissions
SET can_view = true, can_create = false, can_edit = false, can_delete = false, can_publish = false, updated_at = now()
WHERE role = 'kepsek' AND section = 'roles';

-- Least-privilege cleanup for keuangan: keep spmb_info (edit biaya) & profile (own), remove unrelated CMS noise
UPDATE public.role_permissions
SET can_view = false, can_create = false, can_edit = false, can_delete = false, can_publish = false, updated_at = now()
WHERE role = 'keuangan' AND section NOT IN ('spmb_info', 'profile');

INSERT INTO public.role_permissions (role, section, can_view, can_create, can_edit, can_delete, can_publish)
VALUES
  ('keuangan', 'spmb_info', true, false, true, false, false),
  ('keuangan', 'profile', true, false, true, false, false),
  ('ppdb', 'spmb_info', true, true, true, false, true),
  ('ppdb', 'user_approvals', true, false, true, false, false),
  ('ppdb', 'profile', true, false, true, false, false),
  ('yayasan', 'users', true, true, true, false, false),
  ('yayasan', 'user_approvals', true, false, true, false, false),
  ('kepsek', 'users', true, true, true, false, false),
  ('kepsek', 'user_approvals', true, false, true, false, false),
  ('guru', 'berita', true, true, true, false, false),
  ('musyrif', 'hafalan_setoran', true, true, true, false, false),
  ('guru', 'hafalan_setoran', true, true, true, false, false),
  ('kepsek', 'hafalan_setoran', true, true, true, true, false),
  ('yayasan', 'hafalan_setoran', true, false, false, false, false),
  ('osis_pengurus', 'profile', true, false, true, false, false)
ON CONFLICT (role, section) DO UPDATE SET
  can_view = EXCLUDED.can_view,
  can_create = EXCLUDED.can_create,
  can_edit = EXCLUDED.can_edit,
  can_delete = EXCLUDED.can_delete,
  can_publish = EXCLUDED.can_publish,
  updated_at = now();

-- Lock public.role_permissions writes STRICTLY to super_admin only
DROP POLICY IF EXISTS "perm_write_super_admin" ON public.role_permissions;
DROP POLICY IF EXISTS "rls_role_permissions_all" ON public.role_permissions;
DROP POLICY IF EXISTS "role_permissions_write_super_admin_only" ON public.role_permissions;

CREATE POLICY "role_permissions_write_super_admin_only"
  ON public.role_permissions
  FOR ALL
  TO authenticated
  USING (public.is_role('super_admin'))
  WITH CHECK (public.is_role('super_admin'));

-- ============================================================================
-- 2. CANONICAL ROLE & OWNERSHIP SCOPE HELPER FUNCTIONS
-- ============================================================================

-- Strict educator check: ONLY super_admin, kepsek, guru, musyrif (active accounts)
CREATE OR REPLACE FUNCTION public.is_academic_educator()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path = 'public', 'pg_temp'
AS $function$
  SELECT COALESCE(
    (
      SELECT lower(btrim(p.role)) IN ('super_admin', 'kepsek', 'kepala_sekolah', 'guru', 'guru_akademik', 'musyrif', 'musyrifah')
      FROM public.profiles p
      WHERE p.id = (SELECT auth.uid())
        AND COALESCE(p.status_aktif, true) = true
      LIMIT 1
    ),
    false
  );
$function$;

-- Ownership scope check for santri records (kelas_ampu / asrama_kamar / leadership)
CREATE OR REPLACE FUNCTION public.can_access_santri_scope(p_santri_id uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path = 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_caller_role text;
  v_caller_kelas text[];
  v_caller_asrama text;
  v_santri_kelas text;
  v_santri_asrama text;
BEGIN
  IF v_uid IS NULL THEN
    RETURN false;
  END IF;

  IF p_santri_id = v_uid THEN
    RETURN true;
  END IF;

  SELECT lower(btrim(p.role)), p.kelas_ampu, p.asrama_kamar
  INTO v_caller_role, v_caller_kelas, v_caller_asrama
  FROM public.profiles p
  WHERE p.id = v_uid
    AND COALESCE(p.status_aktif, true) = true
  LIMIT 1;

  IF v_caller_role IS NULL THEN
    RETURN false;
  END IF;

  IF v_caller_role IN ('super_admin', 'kepsek', 'kepala_sekolah', 'yayasan', 'admin_yayasan') THEN
    RETURN true;
  END IF;

  IF v_caller_role NOT IN ('guru', 'guru_akademik', 'musyrif', 'musyrifah') THEN
    RETURN false;
  END IF;

  IF v_caller_kelas IS NOT NULL AND ('Semua Kelas' = ANY(v_caller_kelas)) THEN
    RETURN true;
  END IF;

  SELECT s.kelas, COALESCE(s.asrama_kamar, s.kamar_asrama)
  INTO v_santri_kelas, v_santri_asrama
  FROM public.profiles s
  WHERE s.id = p_santri_id
  LIMIT 1;

  IF v_santri_kelas IS NOT NULL AND v_caller_kelas IS NOT NULL AND (v_santri_kelas = ANY(v_caller_kelas)) THEN
    RETURN true;
  END IF;

  IF v_caller_role IN ('musyrif', 'musyrifah')
     AND NULLIF(btrim(v_caller_asrama), '') IS NOT NULL
     AND NULLIF(btrim(v_santri_asrama), '') IS NOT NULL
     AND lower(btrim(v_santri_asrama)) = lower(btrim(v_caller_asrama)) THEN
    RETURN true;
  END IF;

  RETURN false;
END;
$function$;

REVOKE ALL ON FUNCTION public.is_academic_educator() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_academic_educator() TO authenticated;
REVOKE ALL ON FUNCTION public.can_access_santri_scope(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.can_access_santri_scope(uuid) TO authenticated;

-- Align is_staff_or_guru() with canonical active staff roles only (used by profiles & storage)
CREATE OR REPLACE FUNCTION public.is_staff_or_guru()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path = 'public', 'pg_temp'
AS $function$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles p
    WHERE p.id = (SELECT auth.uid())
      AND COALESCE(p.status_aktif, true) = true
      AND lower(btrim(p.role)) IN (
        'super_admin', 'yayasan', 'admin_yayasan', 'kepsek', 'kepala_sekolah',
        'guru', 'guru_akademik', 'musyrif', 'musyrifah',
        'ppdb', 'staff_ppdb', 'keuangan', 'humas', 'pengurus_konten', 'osis_pengurus'
      )
  );
$function$;

-- Align current_user_role() & is_role() with locked search_path and canonical aliases
CREATE OR REPLACE FUNCTION public.current_user_role()
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path = 'public', 'pg_temp'
AS $function$
  SELECT COALESCE(
    (SELECT lower(btrim(p.role)) FROM public.profiles p WHERE p.id = (SELECT auth.uid()) AND COALESCE(p.status_aktif, true) = true LIMIT 1),
    (SELECT lower(btrim(ap.role::text)) FROM public.admin_profiles ap WHERE ap.id = (SELECT auth.uid()) AND ap.is_active IS DISTINCT FROM false LIMIT 1),
    'santri'
  );
$function$;

CREATE OR REPLACE FUNCTION public.is_role(target_role text)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path = 'public', 'pg_temp'
AS $function$
  SELECT
    public.current_user_role() = lower(btrim(target_role))
    OR (target_role = 'yayasan' AND public.current_user_role() IN ('yayasan', 'admin_yayasan'))
    OR (target_role = 'kepsek' AND public.current_user_role() IN ('kepsek', 'kepala_sekolah'))
    OR (target_role = 'ppdb' AND public.current_user_role() IN ('ppdb', 'staff_ppdb'))
    OR (target_role = 'guru' AND public.current_user_role() IN ('guru', 'guru_akademik'))
    OR (target_role = 'musyrif' AND public.current_user_role() IN ('musyrif', 'musyrifah'))
    OR (target_role = 'humas' AND public.current_user_role() IN ('humas', 'pengurus_konten'))
    OR (target_role = 'osis_pengurus' AND public.current_user_role() IN ('osis_pengurus', 'pengurus_osis', 'osis'))
    OR public.current_user_role() = 'super_admin';
$function$;

-- ============================================================================
-- 3. HARDEN ACADEMIC TABLES RLS (OWNERSHIP + BLOCK NON-ACADEMIC ROLES)
-- ============================================================================

-- 3A. public.tugas (fixes cross-guru IDOR & blocks ppdb/keuangan/humas/osis/yayasan writes)
DROP POLICY IF EXISTS "staff_manage_tugas" ON public.tugas;
DROP POLICY IF EXISTS "guru_insert_own_tugas" ON public.tugas;
DROP POLICY IF EXISTS "guru_update_own_tugas" ON public.tugas;
DROP POLICY IF EXISTS "guru_delete_own_tugas" ON public.tugas;
DROP POLICY IF EXISTS "santri_select_tugas" ON public.tugas;

CREATE POLICY "tugas_select_scoped"
  ON public.tugas
  FOR SELECT
  TO authenticated
  USING (
    public.is_role('super_admin')
    OR public.is_role('kepsek')
    OR public.is_role('yayasan')
    OR (public.is_academic_educator() AND guru_id = (SELECT auth.uid()))
    OR (public.current_user_role() = 'santri' AND COALESCE(status_publish, 'published') = 'published')
  );

CREATE POLICY "tugas_insert_educator_own"
  ON public.tugas
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_role('super_admin')
    OR public.is_role('kepsek')
    OR (public.is_academic_educator() AND guru_id = (SELECT auth.uid()))
  );

CREATE POLICY "tugas_update_educator_own"
  ON public.tugas
  FOR UPDATE
  TO authenticated
  USING (
    public.is_role('super_admin')
    OR public.is_role('kepsek')
    OR (public.is_academic_educator() AND guru_id = (SELECT auth.uid()))
  )
  WITH CHECK (
    public.is_role('super_admin')
    OR public.is_role('kepsek')
    OR (public.is_academic_educator() AND guru_id = (SELECT auth.uid()))
  );

CREATE POLICY "tugas_delete_guru_own_or_kepsek"
  ON public.tugas
  FOR DELETE
  TO authenticated
  USING (
    public.is_role('super_admin')
    OR public.is_role('kepsek')
    OR (public.is_role('guru') AND guru_id = (SELECT auth.uid()))
  );

-- 3B. public.tugas_submission (educators only grade own tasks/classes; santri own only)
DROP POLICY IF EXISTS "guru_grade_submissions" ON public.tugas_submission;
DROP POLICY IF EXISTS "public_read_submissions_preview" ON public.tugas_submission;
DROP POLICY IF EXISTS "santri_select_own_submission" ON public.tugas_submission;
DROP POLICY IF EXISTS "santri_insert_own_submission" ON public.tugas_submission;
DROP POLICY IF EXISTS "santri_update_own_submission" ON public.tugas_submission;

CREATE POLICY "tugas_submission_select_scoped"
  ON public.tugas_submission
  FOR SELECT
  TO authenticated
  USING (
    santri_id = (SELECT auth.uid())
    OR public.is_role('super_admin')
    OR public.is_role('kepsek')
    OR public.is_role('yayasan')
    OR (
      public.is_academic_educator()
      AND (
        public.can_access_santri_scope(santri_id)
        OR EXISTS (SELECT 1 FROM public.tugas t WHERE t.id = tugas_id AND t.guru_id = (SELECT auth.uid()))
      )
    )
  );

CREATE POLICY "tugas_submission_insert_santri_own"
  ON public.tugas_submission
  FOR INSERT
  TO authenticated
  WITH CHECK (
    santri_id = (SELECT auth.uid())
    OR public.is_role('super_admin')
  );

CREATE POLICY "tugas_submission_update_scoped"
  ON public.tugas_submission
  FOR UPDATE
  TO authenticated
  USING (
    (santri_id = (SELECT auth.uid()) AND status IN ('draft', 'revisi', 'dikumpulkan'))
    OR public.is_role('super_admin')
    OR public.is_role('kepsek')
    OR (
      public.is_academic_educator()
      AND (
        public.can_access_santri_scope(santri_id)
        OR EXISTS (SELECT 1 FROM public.tugas t WHERE t.id = tugas_id AND t.guru_id = (SELECT auth.uid()))
      )
    )
  )
  WITH CHECK (
    santri_id = (SELECT auth.uid())
    OR public.is_role('super_admin')
    OR public.is_role('kepsek')
    OR (
      public.is_academic_educator()
      AND (
        public.can_access_santri_scope(santri_id)
        OR EXISTS (SELECT 1 FROM public.tugas t WHERE t.id = tugas_id AND t.guru_id = (SELECT auth.uid()))
      )
    )
  );

CREATE POLICY "tugas_submission_delete_kepsek_or_super"
  ON public.tugas_submission
  FOR DELETE
  TO authenticated
  USING (public.is_role('super_admin') OR public.is_role('kepsek'));

-- 3C. public.performance (educators scoped to kelas_ampu; yayasan read-only; others denied)
DROP POLICY IF EXISTS "staff_manage_performance" ON public.performance;
DROP POLICY IF EXISTS "public_read_performance_preview" ON public.performance;
DROP POLICY IF EXISTS "santri_select_own_performance" ON public.performance;

CREATE POLICY "performance_select_scoped"
  ON public.performance
  FOR SELECT
  TO authenticated
  USING (
    santri_id = (SELECT auth.uid())
    OR public.is_role('super_admin')
    OR public.is_role('kepsek')
    OR public.is_role('yayasan')
    OR (public.is_academic_educator() AND public.can_access_santri_scope(santri_id))
  );

CREATE POLICY "performance_insert_educator_scoped"
  ON public.performance
  FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_role('super_admin')
    OR public.is_role('kepsek')
    OR (public.is_academic_educator() AND public.can_access_santri_scope(santri_id))
  );

CREATE POLICY "performance_update_educator_scoped"
  ON public.performance
  FOR UPDATE
  TO authenticated
  USING (
    public.is_role('super_admin')
    OR public.is_role('kepsek')
    OR (public.is_academic_educator() AND public.can_access_santri_scope(santri_id))
  )
  WITH CHECK (
    public.is_role('super_admin')
    OR public.is_role('kepsek')
    OR (public.is_academic_educator() AND public.can_access_santri_scope(santri_id))
  );

CREATE POLICY "performance_delete_kepsek_or_super"
  ON public.performance
  FOR DELETE
  TO authenticated
  USING (public.is_role('super_admin') OR public.is_role('kepsek'));

-- 3D. public.hafalan_setoran (musyrif/guru scoped to kelas_ampu/asrama; yayasan read-only)
DROP POLICY IF EXISTS "staff_manage_hafalan" ON public.hafalan_setoran;
DROP POLICY IF EXISTS "santri_insert_own_hafalan" ON public.hafalan_setoran;
DROP POLICY IF EXISTS "public_read_hafalan_preview" ON public.hafalan_setoran;
DROP POLICY IF EXISTS "santri_select_own_hafalan" ON public.hafalan_setoran;

CREATE POLICY "hafalan_select_scoped"
  ON public.hafalan_setoran
  FOR SELECT
  TO authenticated
  USING (
    santri_id = (SELECT auth.uid())
    OR public.is_role('super_admin')
    OR public.is_role('kepsek')
    OR public.is_role('yayasan')
    OR (public.is_academic_educator() AND public.can_access_santri_scope(santri_id))
  );

CREATE POLICY "hafalan_insert_scoped"
  ON public.hafalan_setoran
  FOR INSERT
  TO authenticated
  WITH CHECK (
    santri_id = (SELECT auth.uid())
    OR public.is_role('super_admin')
    OR public.is_role('kepsek')
    OR (public.is_academic_educator() AND public.can_access_santri_scope(santri_id))
  );

CREATE POLICY "hafalan_update_educator_scoped"
  ON public.hafalan_setoran
  FOR UPDATE
  TO authenticated
  USING (
    public.is_role('super_admin')
    OR public.is_role('kepsek')
    OR (public.is_academic_educator() AND public.can_access_santri_scope(santri_id))
  )
  WITH CHECK (
    public.is_role('super_admin')
    OR public.is_role('kepsek')
    OR (public.is_academic_educator() AND public.can_access_santri_scope(santri_id))
  );

CREATE POLICY "hafalan_delete_kepsek_or_super"
  ON public.hafalan_setoran
  FOR DELETE
  TO authenticated
  USING (public.is_role('super_admin') OR public.is_role('kepsek'));

-- ============================================================================
-- 4. DROP LEGACY cmd=ALL BYPASS POLICIES ON 22+ CMS TABLES
--    (so can_create=false and can_delete=false are strictly enforced at DB!)
-- ============================================================================

DROP POLICY IF EXISTS "Admin can manage agendas" ON public.agendas;
DROP POLICY IF EXISTS "Pengurus Write Agendas" ON public.agendas;

DROP POLICY IF EXISTS "Admin can manage berita" ON public.berita;
DROP POLICY IF EXISTS "guru_insert_berita" ON public.berita;
DROP POLICY IF EXISTS "guru_update_berita" ON public.berita;
DROP POLICY IF EXISTS "perm_insert_berita" ON public.berita;
DROP POLICY IF EXISTS "perm_update_berita" ON public.berita;

-- Granular berita policies: full publish requires has_perm('berita','publish'); guru may save own drafts only
CREATE POLICY "perm_insert_berita"
  ON public.berita
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (public.has_perm('berita', 'create') AND (COALESCE(is_published, false) = false OR public.has_perm('berita', 'publish')))
    OR (public.is_role('guru') AND author_id = (SELECT auth.uid()) AND COALESCE(is_published, false) = false)
  );

CREATE POLICY "perm_update_berita"
  ON public.berita
  FOR UPDATE
  TO authenticated
  USING (
    public.has_perm('berita', 'edit')
    OR (public.is_role('guru') AND author_id = (SELECT auth.uid()) AND COALESCE(is_published, false) = false)
  )
  WITH CHECK (
    (public.has_perm('berita', 'edit') AND (COALESCE(is_published, false) = false OR public.has_perm('berita', 'publish')))
    OR (public.is_role('guru') AND author_id = (SELECT auth.uid()) AND COALESCE(is_published, false) = false)
  );

DROP POLICY IF EXISTS "Admin can manage ekskul" ON public.ekskul;
DROP POLICY IF EXISTS "Admin write ekskul" ON public.ekskul;

DROP POLICY IF EXISTS "Admin can manage facilities" ON public.facilities;
DROP POLICY IF EXISTS "Admin write facilities" ON public.facilities;

DROP POLICY IF EXISTS "Admin can manage galeri_foto" ON public.galeri_foto;
DROP POLICY IF EXISTS "Admin write galeri_foto" ON public.galeri_foto;
DROP POLICY IF EXISTS "perm_insert_galeri_foto" ON public.galeri_foto;
DROP POLICY IF EXISTS "perm_update_galeri_foto" ON public.galeri_foto;
DROP POLICY IF EXISTS "perm_delete_galeri_foto" ON public.galeri_foto;
CREATE POLICY "perm_insert_galeri_foto" ON public.galeri_foto FOR INSERT TO authenticated
  WITH CHECK (public.has_perm('galeri_foto', 'create') OR public.has_perm('osis_foto', 'create'));
CREATE POLICY "perm_update_galeri_foto" ON public.galeri_foto FOR UPDATE TO authenticated
  USING (public.has_perm('galeri_foto', 'edit') OR public.has_perm('osis_foto', 'edit'))
  WITH CHECK (public.has_perm('galeri_foto', 'edit') OR public.has_perm('osis_foto', 'edit'));
CREATE POLICY "perm_delete_galeri_foto" ON public.galeri_foto FOR DELETE TO authenticated
  USING (public.has_perm('galeri_foto', 'delete') OR public.has_perm('osis_foto', 'delete'));

DROP POLICY IF EXISTS "allow_admin_manage_galeri_videos" ON public.galeri_videos;
DROP POLICY IF EXISTS "perm_insert_galeri_videos" ON public.galeri_videos;
DROP POLICY IF EXISTS "perm_update_galeri_videos" ON public.galeri_videos;
DROP POLICY IF EXISTS "perm_delete_galeri_videos" ON public.galeri_videos;
CREATE POLICY "perm_insert_galeri_videos" ON public.galeri_videos FOR INSERT TO authenticated
  WITH CHECK (public.has_perm('galeri_videos', 'create') OR public.has_perm('osis_video', 'create'));
CREATE POLICY "perm_update_galeri_videos" ON public.galeri_videos FOR UPDATE TO authenticated
  USING (public.has_perm('galeri_videos', 'edit') OR public.has_perm('osis_video', 'edit'))
  WITH CHECK (public.has_perm('galeri_videos', 'edit') OR public.has_perm('osis_video', 'edit'));
CREATE POLICY "perm_delete_galeri_videos" ON public.galeri_videos FOR DELETE TO authenticated
  USING (public.has_perm('galeri_videos', 'delete') OR public.has_perm('osis_video', 'delete'));

DROP POLICY IF EXISTS "ppjm_info_terkini_admin_manage" ON public.info_terkini;
CREATE POLICY "perm_insert_info_terkini" ON public.info_terkini FOR INSERT TO authenticated
  WITH CHECK (public.has_perm('info_terkini', 'create') OR public.has_perm('osis_naskah', 'create'));
CREATE POLICY "perm_update_info_terkini" ON public.info_terkini FOR UPDATE TO authenticated
  USING (public.has_perm('info_terkini', 'edit') OR public.has_perm('osis_naskah', 'edit'))
  WITH CHECK (public.has_perm('info_terkini', 'edit') OR public.has_perm('osis_naskah', 'edit'));
CREATE POLICY "perm_delete_info_terkini" ON public.info_terkini FOR DELETE TO authenticated
  USING (public.has_perm('info_terkini', 'delete') OR public.has_perm('osis_naskah', 'delete'));

DROP POLICY IF EXISTS "Admin Manage Institutions" ON public.institutions;
DROP POLICY IF EXISTS "Admin write institutions" ON public.institutions;

DROP POLICY IF EXISTS "Admin manage jm_center_pages" ON public.jm_center_pages;
DROP POLICY IF EXISTS "Pengurus Write JM Center" ON public.jm_center_pages;

DROP POLICY IF EXISTS "Auth CRUD karya_siswa" ON public.karya_siswa;
CREATE POLICY "perm_insert_karya_siswa" ON public.karya_siswa FOR INSERT TO authenticated
  WITH CHECK (public.has_perm('karya_siswa', 'create'));
CREATE POLICY "perm_update_karya_siswa" ON public.karya_siswa FOR UPDATE TO authenticated
  USING (public.has_perm('karya_siswa', 'edit'))
  WITH CHECK (public.has_perm('karya_siswa', 'edit'));
CREATE POLICY "perm_delete_karya_siswa" ON public.karya_siswa FOR DELETE TO authenticated
  USING (public.has_perm('karya_siswa', 'delete'));

DROP POLICY IF EXISTS "Admin can manage kontak_medsos" ON public.kontak_medsos;
DROP POLICY IF EXISTS "Admin Manage Madin Flyers" ON public.madin_flyers;
DROP POLICY IF EXISTS "Akademik Write Mandarin Lessons" ON public.mandarin_lessons;
DROP POLICY IF EXISTS "Akademik Write Mandarin Quizzes" ON public.mandarin_quizzes;
DROP POLICY IF EXISTS "allow_admin_manage_mandarin_vocabularies" ON public.mandarin_vocabularies;

DROP POLICY IF EXISTS "Admin Manage Osis Events" ON public.osis_events;
DROP POLICY IF EXISTS "perm_insert_osis_events" ON public.osis_events;
DROP POLICY IF EXISTS "perm_update_osis_events" ON public.osis_events;
DROP POLICY IF EXISTS "perm_delete_osis_events" ON public.osis_events;
CREATE POLICY "perm_insert_osis_events" ON public.osis_events FOR INSERT TO authenticated
  WITH CHECK (public.has_perm('osis_events', 'create') OR public.has_perm('osis_dokumen', 'create'));
CREATE POLICY "perm_update_osis_events" ON public.osis_events FOR UPDATE TO authenticated
  USING (public.has_perm('osis_events', 'edit') OR public.has_perm('osis_dokumen', 'edit'))
  WITH CHECK (public.has_perm('osis_events', 'edit') OR public.has_perm('osis_dokumen', 'edit'));
CREATE POLICY "perm_delete_osis_events" ON public.osis_events FOR DELETE TO authenticated
  USING (public.has_perm('osis_events', 'delete') OR public.has_perm('osis_dokumen', 'delete'));

DROP POLICY IF EXISTS "Admin Manage Osis Programs" ON public.osis_programs;

DROP POLICY IF EXISTS "Admin Manage Osis Structure" ON public.osis_structure;
DROP POLICY IF EXISTS "perm_insert_osis_structure" ON public.osis_structure;
DROP POLICY IF EXISTS "perm_update_osis_structure" ON public.osis_structure;
DROP POLICY IF EXISTS "perm_delete_osis_structure" ON public.osis_structure;
CREATE POLICY "perm_insert_osis_structure" ON public.osis_structure FOR INSERT TO authenticated
  WITH CHECK (public.has_perm('osis_structure', 'create') OR public.has_perm('osis_data_tabel', 'create'));
CREATE POLICY "perm_update_osis_structure" ON public.osis_structure FOR UPDATE TO authenticated
  USING (public.has_perm('osis_structure', 'edit') OR public.has_perm('osis_data_tabel', 'edit'))
  WITH CHECK (public.has_perm('osis_structure', 'edit') OR public.has_perm('osis_data_tabel', 'edit'));
CREATE POLICY "perm_delete_osis_structure" ON public.osis_structure FOR DELETE TO authenticated
  USING (public.has_perm('osis_structure', 'delete') OR public.has_perm('osis_data_tabel', 'delete'));

DROP POLICY IF EXISTS "Admin can manage prestasi" ON public.prestasi;
DROP POLICY IF EXISTS "Admin write prestasi" ON public.prestasi;

DROP POLICY IF EXISTS "Auth CRUD program_activity_photos" ON public.program_activity_photos;
CREATE POLICY "perm_insert_program_activity_photos" ON public.program_activity_photos FOR INSERT TO authenticated
  WITH CHECK (public.has_perm('program_photos', 'create'));
CREATE POLICY "perm_update_program_activity_photos" ON public.program_activity_photos FOR UPDATE TO authenticated
  USING (public.has_perm('program_photos', 'edit'))
  WITH CHECK (public.has_perm('program_photos', 'edit'));
CREATE POLICY "perm_delete_program_activity_photos" ON public.program_activity_photos FOR DELETE TO authenticated
  USING (public.has_perm('program_photos', 'delete'));

DROP POLICY IF EXISTS "Admin Manage Programs Pondok" ON public.programs_pondok;
DROP POLICY IF EXISTS "Admin Manage Programs Sekolah" ON public.programs_sekolah;
DROP POLICY IF EXISTS "Admin can manage quick_menus" ON public.quick_menus;
DROP POLICY IF EXISTS "Admin can manage sambutan" ON public.sambutan_persons;
DROP POLICY IF EXISTS "Admin Write Settings" ON public.site_settings;
DROP POLICY IF EXISTS "Admin manage site_settings" ON public.site_settings;
DROP POLICY IF EXISTS "Admin can manage sliders" ON public.sliders;

DROP POLICY IF EXISTS "Admin write spmb_info" ON public.spmb_info;
DROP POLICY IF EXISTS "allow_admin_manage_spmb_info" ON public.spmb_info;

DROP POLICY IF EXISTS "Akademik Write STEM" ON public.stem_projects;
DROP POLICY IF EXISTS "allow_admin_manage_stem_worksheets" ON public.stem_worksheets;
DROP POLICY IF EXISTS "Admin manage sub_items" ON public.sub_items;

-- Sync user_registrations so PPDB, Kepsek, Yayasan, Super Admin can review/approve
DROP POLICY IF EXISTS "ppjm_registration_admin_manage" ON public.user_registrations;
CREATE POLICY "user_registrations_select_reviewers" ON public.user_registrations FOR SELECT TO authenticated
  USING (private.is_ppjm_admin() OR public.has_perm('user_approvals', 'view') OR public.has_perm('user_registrations', 'view'));
CREATE POLICY "user_registrations_update_reviewers" ON public.user_registrations FOR UPDATE TO authenticated
  USING (private.is_ppjm_admin() OR public.has_perm('user_approvals', 'edit') OR public.has_perm('user_registrations', 'edit'))
  WITH CHECK (private.is_ppjm_admin() OR public.has_perm('user_approvals', 'edit') OR public.has_perm('user_registrations', 'edit'));
CREATE POLICY "user_registrations_delete_super_admin" ON public.user_registrations FOR DELETE TO authenticated
  USING (public.is_role('super_admin'));

-- ============================================================================
-- 5. MAKE public.audit_logs APPEND-ONLY + ADD AUTOMATIC AUDIT TRIGGERS
-- ============================================================================

DROP POLICY IF EXISTS "allow_admin_manage_audit_logs" ON public.audit_logs;
DROP POLICY IF EXISTS "allow_public_read_audit_logs" ON public.audit_logs;

CREATE POLICY "audit_logs_select_leaders"
  ON public.audit_logs
  FOR SELECT
  TO authenticated
  USING (public.is_role('super_admin') OR public.is_role('kepsek') OR public.is_role('yayasan'));

CREATE POLICY "audit_logs_insert_authenticated"
  ON public.audit_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (
    (user_id IS NULL OR user_id = (SELECT auth.uid()))
    AND public.is_staff_or_guru()
  );

-- Automatic audit logging for sensitive SPMB / Keuangan & Registration actions
CREATE OR REPLACE FUNCTION public.audit_sensitive_table_change()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path = 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := (SELECT auth.uid());
  v_role text := public.current_user_role();
BEGIN
  IF v_uid IS NULL THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  INSERT INTO public.audit_logs (user_id, role, action, module, section_id, old_data, new_data)
  VALUES (
    v_uid,
    v_role,
    lower(TG_OP) || '_' || TG_TABLE_NAME,
    TG_TABLE_NAME,
    COALESCE((CASE WHEN TG_OP = 'DELETE' THEN OLD.id ELSE NEW.id END)::text, ''),
    CASE WHEN TG_OP IN ('UPDATE', 'DELETE') THEN to_jsonb(OLD) ELSE NULL END,
    CASE WHEN TG_OP IN ('INSERT', 'UPDATE') THEN to_jsonb(NEW) ELSE NULL END
  );

  RETURN COALESCE(NEW, OLD);
END;
$function$;

REVOKE ALL ON FUNCTION public.audit_sensitive_table_change() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS trg_audit_spmb_info ON public.spmb_info;
CREATE TRIGGER trg_audit_spmb_info
  AFTER INSERT OR UPDATE OR DELETE ON public.spmb_info
  FOR EACH ROW
  EXECUTE FUNCTION public.audit_sensitive_table_change();

DROP TRIGGER IF EXISTS trg_audit_user_registrations ON public.user_registrations;
CREATE TRIGGER trg_audit_user_registrations
  AFTER UPDATE OR DELETE ON public.user_registrations
  FOR EACH ROW
  EXECUTE FUNCTION public.audit_sensitive_table_change();

-- ============================================================================
-- 6. SERVER-SIDE INPUT VALIDATION CONSTRAINTS
-- ============================================================================

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_performance_nilai_range') THEN
    ALTER TABLE public.performance
      ADD CONSTRAINT chk_performance_nilai_range CHECK (nilai >= 0 AND nilai <= 100);
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_tugas_submission_nilai_range') THEN
    ALTER TABLE public.tugas_submission
      ADD CONSTRAINT chk_tugas_submission_nilai_range CHECK (nilai IS NULL OR (nilai >= 0 AND nilai <= 100));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_hafalan_juz_ayat_range') THEN
    ALTER TABLE public.hafalan_setoran
      ADD CONSTRAINT chk_hafalan_juz_ayat_range CHECK (juz >= 1 AND juz <= 30 AND ayat_dari >= 1 AND ayat_sampai >= ayat_dari);
  END IF;
END $$;

-- ============================================================================
-- 7. HARDEN storage.objects UPLOAD POLICIES (REMOVE UNAUTHENTICATED PUBLIC INSERT)
-- ============================================================================

DROP POLICY IF EXISTS "Allow upload to public image buckets" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated Upload" ON storage.objects;
DROP POLICY IF EXISTS "Allow update to public image buckets" ON storage.objects;
DROP POLICY IF EXISTS "santri_uploads_auth_insert" ON storage.objects;
DROP POLICY IF EXISTS "santri_uploads_auth_update" ON storage.objects;
DROP POLICY IF EXISTS "tugas_bucket_auth_insert" ON storage.objects;
DROP POLICY IF EXISTS "tugas_bucket_auth_update" ON storage.objects;

CREATE POLICY "storage_cms_buckets_staff_insert"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = ANY (ARRAY[
      'cms-images', 'berita-images', 'galeri-foto', 'prestasi-certificates',
      'stem-portfolios', 'mandarin-audios', 'hafidz-audios', 'madin-flyers'
    ])
    AND public.is_staff_or_guru()
  );

CREATE POLICY "storage_cms_buckets_staff_update"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = ANY (ARRAY[
      'cms-images', 'berita-images', 'galeri-foto', 'prestasi-certificates',
      'stem-portfolios', 'mandarin-audios', 'hafidz-audios', 'madin-flyers'
    ])
    AND public.is_staff_or_guru()
  );

CREATE POLICY "storage_avatars_scoped_insert"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND (
      (storage.foldername(name))[1] = ((SELECT auth.uid()))::text
      OR public.is_staff_or_guru()
    )
  );

CREATE POLICY "storage_avatars_scoped_update"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'avatars'
    AND (
      (storage.foldername(name))[1] = ((SELECT auth.uid()))::text
      OR public.is_staff_or_guru()
    )
  );

CREATE POLICY "storage_tugas_educator_insert"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'tugas'
    AND public.is_academic_educator()
    AND (
      (storage.foldername(name))[1] = ((SELECT auth.uid()))::text
      OR public.is_role('super_admin')
      OR public.is_role('kepsek')
    )
  );

CREATE POLICY "storage_tugas_educator_update"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'tugas'
    AND public.is_academic_educator()
    AND (
      (storage.foldername(name))[1] = ((SELECT auth.uid()))::text
      OR public.is_role('super_admin')
      OR public.is_role('kepsek')
    )
  );

CREATE POLICY "storage_santri_uploads_own_insert"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'santri-uploads'
    AND (
      (storage.foldername(name))[1] = ((SELECT auth.uid()))::text
      OR public.is_role('super_admin')
    )
  );

CREATE POLICY "storage_santri_uploads_own_update"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'santri-uploads'
    AND (
      (storage.foldername(name))[1] = ((SELECT auth.uid()))::text
      OR public.is_role('super_admin')
    )
  );
