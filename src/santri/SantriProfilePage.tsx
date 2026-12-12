import React, { useState, useEffect, useRef } from 'react';
import {
  Camera,
  Save,
  UserCheck,
  Building2,
  Phone,
  Award,
  Sparkles,
  CheckCircle2,
  Loader2,
  ShieldCheck,
  KeyRound,
  Eye,
  EyeOff,
  Lock,
} from 'lucide-react';
import { useSantri } from './SantriContext';
import { SantriTipTapEditor, parseRichJsonb } from './SantriTipTap';
import {
  DEFAULT_SANTRI_KELAS,
  getDefaultSantriAvatar,
  isSafeAvatarUrl,
  useMasterKelas,
} from '../constants/kelas';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { useAuth } from '../hooks/useAuth';

const KAMAR_OPTIONS = [
  'Al-Ghazali 01',
  'Al-Ghazali 02',
  'Al-Ghazali 03',
  'Imam Syafi’i 01',
  'Imam Syafi’i 02',
  'Rabi’ah Al-Adawiyah 01 (Putri)',
  'Khadijah Al-Kubra 02 (Putri)',
];

export const SantriProfilePage: React.FC = () => {
  const KELAS_OPTIONS = useMasterKelas();
  const { profile, updateSantriProfile, uploadSantriFile, showToast, loading } = useSantri();
  const { user, profile: authProfile, updateProfile: updateAuthProfile } = useAuth();

  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPw, setShowNewPw] = useState(false);
  const [updatingPw, setUpdatingPw] = useState(false);
  const [pwError, setPwError] = useState<string | null>(null);
  const [pwSuccess, setPwSuccess] = useState<string | null>(null);

  const [fullName, setFullName] = useState(profile.full_name || '');
  const [nis, setNis] = useState(profile.nisn || profile.nis || '');
  const [tempatLahir, setTempatLahir] = useState(
    profile.tempat_lahir || (profile.ttl ? profile.ttl.split(',')[0]?.trim() : '') || ''
  );
  const [tanggalLahir, setTanggalLahir] = useState(
    profile.tanggal_lahir ||
      (profile.ttl && profile.ttl.includes(',') ? profile.ttl.split(',').slice(1).join(',').trim() : '') ||
      ''
  );
  const [alamatLengkap, setAlamatLengkap] = useState(profile.alamat_lengkap || '');
  const [kelas, setKelas] = useState(profile.kelas || DEFAULT_SANTRI_KELAS);
  const [angkatan, setAngkatan] = useState(profile.angkatan || '2025');
  const [kamarAsrama, setKamarAsrama] = useState(profile.kamar_asrama || 'Al-Ghazali 03');
  const [waliSantri, setWaliSantri] = useState(profile.wali_santri || '');
  const [noWaWali, setNoWaWali] = useState(profile.no_wa_wali || '');
  const [hafalanJuz, setHafalanJuz] = useState<number>(profile.hafalan_juz ?? 6);
  const [fotoUrl, setFotoUrl] = useState(profile.foto_url || '');
  const [bioJson, setBioJson] = useState<any>(() => parseRichJsonb(profile.bio));

  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setFullName(profile.full_name || '');
    setNis(profile.nisn || profile.nis || '');
    setTempatLahir(
      profile.tempat_lahir || (profile.ttl ? profile.ttl.split(',')[0]?.trim() : '') || ''
    );
    setTanggalLahir(
      profile.tanggal_lahir ||
        (profile.ttl && profile.ttl.includes(',') ? profile.ttl.split(',').slice(1).join(',').trim() : '') ||
        ''
    );
    setAlamatLengkap(profile.alamat_lengkap || '');
    setKelas(profile.kelas || DEFAULT_SANTRI_KELAS);
    setAngkatan(profile.angkatan || '2025');
    setKamarAsrama(profile.kamar_asrama || 'Al-Ghazali 03');
    setWaliSantri(profile.wali_santri || '');
    setNoWaWali(profile.no_wa_wali || '');
    setHafalanJuz(profile.hafalan_juz ?? 6);
    setFotoUrl(profile.foto_url || '');
    setBioJson(parseRichJsonb(profile.bio));
  }, [profile]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingPhoto(true);
    const { url } = await uploadSantriFile(file, 'avatars');
    if (url) {
      setFotoUrl(url);
    }
    setUploadingPhoto(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const computedTtl =
      tempatLahir.trim() && tanggalLahir.trim()
        ? `${tempatLahir.trim()}, ${tanggalLahir.trim()}`
        : tempatLahir.trim() || tanggalLahir.trim() || null;
    const safeFoto = isSafeAvatarUrl(fotoUrl) ? fotoUrl.trim() : getDefaultSantriAvatar(kelas);
    await updateSantriProfile({
      full_name: fullName.trim() || 'Santri SMP Plus JM',
      tempat_lahir: tempatLahir.trim() || null,
      tanggal_lahir: tanggalLahir.trim() || null,
      ttl: computedTtl,
      alamat_lengkap: alamatLengkap.trim() || null,
      angkatan: angkatan.trim(),
      kamar_asrama: kamarAsrama,
      wali_santri: waliSantri.trim(),
      no_wa_wali: noWaWali.trim(),
      hafalan_juz: Math.max(0, Math.min(30, Number(hafalanJuz) || 0)),
      foto_url: safeFoto,
      bio: bioJson,
    });
    setSaving(false);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwError(null);
    setPwSuccess(null);

    if (newPassword.length < 8) {
      setPwError('Kata sandi baru minimal 8 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPwError('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    if (!isSupabaseConfigured() || !user) {
      setPwError('Sesi login tidak aktif. Silakan masuk ulang terlebih dahulu.');
      return;
    }

    setUpdatingPw(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      setUpdatingPw(false);
      setPwError(error.message || 'Gagal memperbarui kata sandi.');
      return;
    }

    await (supabase as any)
      .from('admin_profiles')
      .update({
        must_change_password: false,
        last_password_change: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', user.id);

    await updateAuthProfile({ must_change_password: false });
    setNewPassword('');
    setConfirmPassword('');
    setUpdatingPw(false);
    setPwSuccess('Kata sandi berhasil diperbarui. Gunakan kata sandi baru ini pada login berikutnya.');
    showToast('Kata Sandi Diperbarui', 'Akun santri Anda kini terlindungi dengan kata sandi pribadi.');
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-40 rounded-2xl bg-white border border-slate-200/70" />
        <div className="h-96 rounded-2xl bg-white border border-slate-200/70" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="relative group">
            <img
              src={fotoUrl || getDefaultSantriAvatar(kelas)}
              alt={fullName}
              className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover border-2 border-[#115E59]/30 shadow-sm bg-emerald-50"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploadingPhoto}
              className="absolute -bottom-1.5 -right-1.5 w-8 h-8 rounded-xl bg-[#115E59] hover:bg-emerald-900 text-white flex items-center justify-center shadow-md cursor-pointer transition-transform active:scale-95"
              title="Ubah Foto Profil Santri"
            >
              {uploadingPhoto ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Camera className="w-4 h-4" />
              )}
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="hidden"
            />
          </div>

          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[#115E59] text-[11px] font-extrabold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Role: Santri Aktif • Terverifikasi RLS</span>
            </div>
            <h2 className="text-lg sm:text-xl font-black text-slate-900">{fullName}</h2>
            <p className="text-xs text-slate-500">
              NISN: <strong>{nis || '-'}</strong> • Username: <strong>@{profile.username || nis || '-'}</strong> • <strong>{kelas}</strong>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={uploadingPhoto}
          className="self-start sm:self-center px-4 py-2 rounded-xl border border-slate-200 hover:border-[#115E59] bg-[#FAF8F5] hover:bg-white text-xs font-bold text-slate-700 flex items-center gap-2 transition-colors cursor-pointer"
        >
          <Camera className="w-4 h-4 text-[#115E59]" />
          <span>{uploadingPhoto ? 'Mengunggah Foto…' : 'Ganti Foto Santri'}</span>
        </button>
      </div>

      {/* Form Biodata & WYSIWYG Bio Santri */}
      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left 7 Cols: Identitas Akademik & Asrama */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4">
          <div className="border-b border-slate-100 pb-3">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#115E59]">
              Data Induk Santri
            </span>
            <h3 className="text-base font-extrabold text-slate-900">
              Biodata Akademik &amp; Kamar Asrama
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="santri-fullname" className="block text-xs font-bold text-slate-700 mb-1">
                Nama Lengkap Santri
              </label>
              <input
                id="santri-fullname"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:border-[#115E59]"
              />
            </div>

            <div>
              <label htmlFor="santri-nis" className="block text-xs font-bold text-slate-700 mb-1">
                NISN (Dikelola Tata Usaha)
              </label>
              <input
                id="santri-nis"
                type="text"
                readOnly
                disabled
                value={nis}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-100 text-slate-600 text-sm font-mono font-semibold cursor-not-allowed"
              />
            </div>

            <div>
              <label htmlFor="santri-angkatan" className="block text-xs font-bold text-slate-700 mb-1">
                Tahun Angkatan Masuk
              </label>
              <input
                id="santri-angkatan"
                type="text"
                value={angkatan}
                onChange={(e) => setAngkatan(e.target.value)}
                placeholder="2026/2027"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:border-[#115E59]"
              />
            </div>

            <div>
              <label htmlFor="santri-kelas" className="block text-xs font-bold text-slate-700 mb-1">
                Kelas SMP Plus JM (Dikelola Tata Usaha)
              </label>
              <select
                id="santri-kelas"
                value={kelas}
                disabled
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold bg-slate-100 text-slate-600 cursor-not-allowed"
              >
                {KELAS_OPTIONS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="santri-kamar" className="block text-xs font-bold text-slate-700 mb-1">
                Kamar Asrama Pondok
              </label>
              <select
                id="santri-kamar"
                value={kamarAsrama}
                onChange={(e) => setKamarAsrama(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium bg-white focus:outline-none focus:border-[#115E59]"
              >
                {KAMAR_OPTIONS.map((km) => (
                  <option key={km} value={km}>
                    {km}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="santri-tempat-lahir" className="block text-xs font-bold text-slate-700 mb-1">
                Tempat Lahir
              </label>
              <input
                id="santri-tempat-lahir"
                type="text"
                value={tempatLahir}
                onChange={(e) => setTempatLahir(e.target.value)}
                placeholder="Gresik"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:border-[#115E59]"
              />
            </div>

            <div>
              <label htmlFor="santri-tanggal-lahir" className="block text-xs font-bold text-slate-700 mb-1">
                Tanggal Lahir
              </label>
              <input
                id="santri-tanggal-lahir"
                type="date"
                value={/^\d{4}-\d{2}-\d{2}$/.test(tanggalLahir) ? tanggalLahir : ''}
                onChange={(e) => setTanggalLahir(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:border-[#115E59]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="santri-alamat" className="block text-xs font-bold text-slate-700 mb-1">
                Alamat Lengkap
              </label>
              <input
                id="santri-alamat"
                type="text"
                value={alamatLengkap}
                onChange={(e) => setAlamatLengkap(e.target.value)}
                placeholder="Desa/Kel., Kecamatan, Kabupaten"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:border-[#115E59]"
              />
            </div>

            <div>
              <label htmlFor="santri-wali" className="block text-xs font-bold text-slate-700 mb-1">
                Nama Orang Tua / Wali Santri
              </label>
              <input
                id="santri-wali"
                type="text"
                value={waliSantri}
                onChange={(e) => setWaliSantri(e.target.value)}
                placeholder="Nama Ayah / Ibu / Wali"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:border-[#115E59]"
              />
            </div>

            <div>
              <label htmlFor="santri-wa" className="block text-xs font-bold text-slate-700 mb-1">
                Nomor WhatsApp Wali Santri
              </label>
              <input
                id="santri-wa"
                type="text"
                value={noWaWali}
                onChange={(e) => setNoWaWali(e.target.value)}
                placeholder="0821-xxxx-xxxx"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-medium focus:outline-none focus:border-[#115E59]"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="santri-juz" className="block text-xs font-bold text-slate-700 mb-1">
                Capaian Hafalan Al-Qur&apos;an Saat Ini (Juz 1–30)
              </label>
              <div className="flex items-center gap-4">
                <input
                  id="santri-juz"
                  type="range"
                  min={0}
                  max={30}
                  value={hafalanJuz}
                  onChange={(e) => setHafalanJuz(Number(e.target.value))}
                  className="flex-1 accent-[#115E59] cursor-pointer"
                />
                <span className="px-3.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[#115E59] font-black text-sm shrink-0">
                  {hafalanJuz} Juz
                </span>
              </div>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="santri-foto-url" className="block text-xs font-bold text-slate-700 mb-1">
                Tautan Foto Profil (Otomatis terisi saat upload foto)
              </label>
              <input
                id="santri-foto-url"
                type="url"
                value={fotoUrl}
                onChange={(e) => setFotoUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3.5 py-2 rounded-xl border border-slate-200 text-xs text-slate-600 focus:outline-none focus:border-[#115E59]"
              />
            </div>
          </div>
        </div>

        {/* Right 5 Cols: Bio & Target Belajar WYSIWYG + Simpan */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-3.5">
            <div className="border-b border-slate-100 pb-3">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#115E59]">
                Editor WYSIWYG Santri
              </span>
              <h3 className="text-base font-extrabold text-slate-900">
                Bio, Motto &amp; Target Belajar
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Tuliskan cita-cita, target khatam hafalan, dan bidang riset/ekskul yang sedang ditekuni.
              </p>
            </div>

            <SantriTipTapEditor
              value={bioJson}
              onChange={setBioJson}
              placeholder="Tuliskan bio singkat, motto hidup santri, dan target hafalan Al-Qur'an Anda..."
              minHeight="170px"
            />

            <div className="pt-2">
              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 px-5 rounded-2xl bg-[#115E59] hover:bg-emerald-900 text-white font-extrabold text-sm shadow-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Menyimpan ke Database…</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4 text-amber-300" />
                    <span>Simpan Perubahan Profil</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Info Keamanan Data Santri */}
          <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200/80 text-xs text-emerald-950 space-y-1.5">
            <div className="font-extrabold flex items-center gap-1.5 text-[#115E59]">
              <CheckCircle2 className="w-4 h-4" />
              <span>Privasi &amp; Keamanan Data Santri (RLS Aktif)</span>
            </div>
            <p className="text-[11.5px] text-emerald-900/85 leading-relaxed">
              Biodata ini tersimpan di tabel <code>public.profiles</code> Supabase dan dilindungi kebijakan{' '}
              <code>auth.uid() = id</code> sehingga hanya Anda, Wali Kelas, dan Pengasuh Pondok yang berwenang mengaksesnya.
            </p>
          </div>
        </div>
      </form>

      {/* Keamanan Akun: Ubah Kata Sandi Login */}
      <section
        id="keamanan-akun"
        aria-label="Keamanan Akun dan Ubah Kata Sandi"
        className="bg-white rounded-2xl border border-slate-200/80 p-5 sm:p-6 shadow-xs space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-amber-50 border border-amber-200 text-amber-700 grid place-items-center shrink-0">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                Keamanan Akun • Ubah Kata Sandi Login
              </h3>
              <p className="text-xs text-slate-500">
                Login dengan Username / NISN <strong className="font-mono">{profile.username || nis || '-'}</strong>.
                {authProfile?.must_change_password
                  ? ' Anda masih menggunakan kata sandi awal — segera ganti demi keamanan.'
                  : ' Gunakan minimal 8 karakter kombinasi huruf dan angka.'}
              </p>
            </div>
          </div>
          {authProfile?.must_change_password && (
            <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-[11px] font-bold">
              Wajib Ganti Sandi Awal
            </span>
          )}
        </div>

        <form onSubmit={handleChangePassword} className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-end">
          <div>
            <label htmlFor="santri-new-pw" className="block text-xs font-bold text-slate-700 mb-1">
              Kata Sandi Baru (min. 8 karakter)
            </label>
            <div className="relative">
              <input
                id="santri-new-pw"
                type={showNewPw ? 'text' : 'password'}
                required
                minLength={8}
                autoComplete="new-password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                className="w-full px-3.5 py-2.5 pr-10 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#115E59]"
              />
              <button
                type="button"
                onClick={() => setShowNewPw((v) => !v)}
                aria-label={showNewPw ? 'Sembunyikan sandi' : 'Tampilkan sandi'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                {showNewPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <div>
            <label htmlFor="santri-confirm-pw" className="block text-xs font-bold text-slate-700 mb-1">
              Ulangi Kata Sandi Baru
            </label>
            <input
              id="santri-confirm-pw"
              type={showNewPw ? 'text' : 'password'}
              required
              minLength={8}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ketik ulang kata sandi"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-[#115E59]"
            />
          </div>

          <button
            type="submit"
            disabled={updatingPw}
            className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#115E59] hover:bg-emerald-900 disabled:opacity-50 text-xs font-extrabold text-white inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            {updatingPw ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Memperbarui...</span>
              </>
            ) : (
              <>
                <Lock className="w-3.5 h-3.5 text-amber-300" />
                <span>Simpan Kata Sandi Baru</span>
              </>
            )}
          </button>
        </form>

        {pwError && (
          <p role="alert" className="text-xs font-semibold text-rose-600">
            {pwError}
          </p>
        )}
        {pwSuccess && (
          <p role="status" className="text-xs font-semibold text-emerald-700">
            {pwSuccess}
          </p>
        )}
      </section>
    </div>
  );
};

export default SantriProfilePage;

