import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useSpring,
  useReducedMotion,
} from 'framer-motion';
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  HelpCircle,
  Loader2,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Phone,
  Presentation,
  ShieldCheck,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { useAuth } from '../../hooks/useAuth';
import {
  AppRole,
  ROLE_LABEL,
  canAccessPath,
  homeForRole,
  parseAppRole,
  safeRedirectPath,
} from '../../lib/roles';
import {
  AUTH_MODAL_EVENT,
  type AuthModalDetail,
  type AuthModalTab,
  type AuthModalView,
} from '../../lib/authModal';
import { SantriSchoolIllustration } from '../../assets/login/SantriSchoolIllustration';

const INTERNAL_EMAIL_DOMAIN = 'jm.internal';
const SANTRI_EMAIL_DOMAIN = 'santri.ppjm.sch.id';
const SCHOOL_EMAIL_DOMAIN = 'ppjauharulmaknuun.sch.id';
const REMEMBER_ID_KEY = 'ppjm_remembered_identifier';
const AUTH_THROTTLE_KEY = 'ppjm_auth_throttle_v1';
const MAX_ATTEMPTS = 5;
const COOLDOWN_SECONDS = 30;

type ThrottleState = { attempts: number; lockedUntil: number };

const readThrottleState = (): ThrottleState => {
  try {
    const raw = sessionStorage.getItem(AUTH_THROTTLE_KEY);
    if (!raw) return { attempts: 0, lockedUntil: 0 };
    const parsed = JSON.parse(raw) as Partial<ThrottleState>;
    const attempts = Number.isFinite(parsed.attempts) ? Math.max(0, Number(parsed.attempts)) : 0;
    const lockedUntil = Number.isFinite(parsed.lockedUntil) ? Math.max(0, Number(parsed.lockedUntil)) : 0;
    return { attempts, lockedUntil };
  } catch {
    return { attempts: 0, lockedUntil: 0 };
  }
};

const writeThrottleState = (state: ThrottleState) => {
  try {
    sessionStorage.setItem(AUTH_THROTTLE_KEY, JSON.stringify(state));
  } catch {
    /* ignore storage errors */
  }
};

const clearThrottleState = () => {
  try {
    sessionStorage.removeItem(AUTH_THROTTLE_KEY);
  } catch {
    /* ignore storage errors */
  }
};

const sanitizePlainText = (val: string, maxLen: number): string =>
  // eslint-disable-next-line no-control-regex
  val.replace(/[\u0000-\u001F\u007F]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);

// Official PP Jauharul Maknuun logo (exact same asset & fallback used in Navbar, Footer, MobileDrawer)
const OFFICIAL_LOGO_SRC = '/logo.jpg';
const OFFICIAL_LOGO_FALLBACK = '/logo-ppjm.svg';

const handleLogoFallback = (e: React.SyntheticEvent<HTMLImageElement>) => {
  const img = e.currentTarget;
  if (!img.dataset.fallbackApplied) {
    img.dataset.fallbackApplied = '1';
    img.src = OFFICIAL_LOGO_FALLBACK;
  }
};

// Semi-transparent glass input -> 16px on mobile (prevents iOS Safari auto-zoom), solid white + soft green ring + 1px lift on focus
const inputCls =
  'w-full min-h-[44px] rounded-xl border border-slate-300/75 bg-white/85 px-3.5 py-2.5 text-[16px] sm:text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all duration-200 hover:border-emerald-700/45 focus:-translate-y-[1px] focus:border-[#0D4A28] focus:bg-white focus:ring-4 focus:ring-emerald-700/14 disabled:opacity-60 shadow-[0_1px_2px_rgba(15,23,42,0.04)] touch-manipulation';

const TABS: { key: AuthModalTab; label: string; icon: React.ElementType }[] = [
  { key: 'guest', label: 'Guest', icon: User },
  { key: 'santri', label: 'Santri', icon: GraduationCap },
  { key: 'guru', label: 'Guru', icon: Presentation },
  { key: 'admin', label: 'Admin', icon: ShieldCheck },
];

const ROLE_FIELD_META: Record<
  Exclude<AuthModalTab, 'guest'>,
  { label: string; placeholder: string; hint: string }
> = {
  santri: {
    label: 'NIS / NISN / Username Santri',
    placeholder: 'mis. 134358539 atau temp001',
    hint: 'Masukkan NIS/NISN, username, atau email santri terdaftar.',
  },
  guru: {
    label: 'NIP / Email Guru & Musyrif',
    placeholder: 'mis. akademik@ppjauharulmaknuun.sch.id',
    hint: 'Masuk untuk mengelola tugas, penilaian kelas, dan setoran hafalan.',
  },
  admin: {
    label: 'Email / Username Pengelola',
    placeholder: 'mis. admin@ppjauharulmaknuun.sch.id',
    hint: 'Khusus Yayasan, Kepala Sekolah, PPDB, Keuangan, Humas, OSIS, dan Super Admin.',
  },
};

const INFO: Record<
  AuthModalTab,
  {
    title: string;
    subtitle: string;
    points: string[];
  }
> = {
  guest: {
    title: 'Mode Guest',
    subtitle: 'Akses terbuka untuk mengenal profil, program, dan berita resmi pesantren.',
    points: [
      'Jelajahi seluruh website publik tanpa akun.',
      'Lihat berita, galeri, prestasi, program, dan info SPMB.',
      'Login kapan saja untuk membuka portal sesuai peran Anda.',
    ],
  },
  santri: {
    title: 'Portal Santri',
    subtitle: 'Ruang belajar terpadu untuk tugas, tahfidz, rapor, dan presentasi project.',
    points: [
      'Lihat dan kumpulkan tugas, perbarui jawaban selama belum dinilai.',
      'Pantau nilai, feedback guru, dan progres hafalan.',
      'Kelola profil dan presentasikan project belajar Anda.',
    ],
  },
  guru: {
    title: 'Portal Guru & Musyrif',
    subtitle: 'Kendali akademik kelas, penilaian submission, dan pembinaan asrama.',
    points: [
      'Buat dan kelola tugas serta nilai pengumpulan santri.',
      'Pantau performa per kelas dan catat setoran hafalan.',
      'Susun materi pembelajaran dan artikel untuk website.',
    ],
  },
  admin: {
    title: 'Panel Admin',
    subtitle: 'Pusat manajemen konten website, sivitas, dan hak akses berbasis peran.',
    points: [
      'Kelola konten website, pengguna, dan hak akses sesuai peran.',
      'Khusus Super Admin, Yayasan, Kepsek, dan tim pengelola.',
      'Setiap aksi penting tercatat aman pada audit log.',
    ],
  },
};

type ToastMsg = { kind: 'success' | 'error' | 'info'; text: string };

/* ════════════════════════════════════════════════════════════════════════
 *   Login Form
 * ════════════════════════════════════════════════════════════════════════ */
interface LoginFormProps {
  expected: AuthModalTab | null;
  redirectTo: string | null;
  isMobile: boolean;
  onToast: (t: ToastMsg) => void;
  onClose: () => void;
}

const LoginForm: React.FC<LoginFormProps> = ({ expected, redirectTo, isMobile, onToast, onClose }) => {
  const navigate = useNavigate();
  const prefersReduced = useReducedMotion();
  const idInputRef = useRef<HTMLInputElement>(null);
  const [identifier, setIdentifier] = useState(() => {
    try {
      return localStorage.getItem(REMEMBER_ID_KEY) || '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(() => {
    try {
      return Boolean(localStorage.getItem(REMEMBER_ID_KEY));
    } catch {
      return false;
    }
  });
  const [showPw, setShowPw] = useState(false);
  const [focusedField, setFocusedField] = useState<'id' | 'pw' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [shakeTick, setShakeTick] = useState(0);
  const [attempts, setAttempts] = useState(() => readThrottleState().attempts);
  const [cooldown, setCooldown] = useState(() => {
    const { lockedUntil } = readThrottleState();
    const remaining = Math.ceil((lockedUntil - Date.now()) / 1000);
    return remaining > 0 ? remaining : 0;
  });

  const [touchedId, setTouchedId] = useState(false);
  const [touchedPw, setTouchedPw] = useState(false);

  // Smooth desktop auto-focus on credential input (skipped on mobile & when navigating role tabs via keyboard)
  useEffect(() => {
    if (isMobile) return;
    const t = window.setTimeout(() => {
      if (document.activeElement?.getAttribute('role') === 'tab') return;
      idInputRef.current?.focus();
    }, 180);
    return () => window.clearTimeout(t);
  }, [expected, isMobile]);

  const fieldMeta =
    expected && expected !== 'guest'
      ? ROLE_FIELD_META[expected]
      : {
          label: 'NIS / Username / Email',
          placeholder: 'mis. 134358539, temp001, atau nama@email.com',
          hint: 'Masuk menggunakan NIS/NISN, username, atau email terdaftar.',
        };

  useEffect(() => {
    if (cooldown <= 0) return;
    const t = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(t);
  }, [cooldown]);

  const idValidationError = useMemo(() => {
    if (!touchedId) return '';
    const val = identifier.trim();
    if (!val) return 'Kolom ini wajib diisi terlebih dahulu.';
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
    const isPhone = /^[0-9+ -]{8,20}$/.test(val);
    const isUsername = /^[a-zA-Z0-9._-]{3,30}$/.test(val);
    if (!isEmail && !isPhone && !isUsername) {
      return 'Format NIS, nomor WhatsApp, email, atau username belum valid.';
    }
    return '';
  }, [identifier, touchedId]);

  const pwValidationError = useMemo(() => {
    if (!touchedPw) return '';
    if (!password) return 'Kata sandi wajib diisi.';
    if (password.length < 6) {
      return 'Kata sandi minimal 6 karakter.';
    }
    return '';
  }, [password, touchedPw]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouchedId(true);
    setTouchedPw(true);

    if (busy || cooldown > 0) return;
    const val = identifier.trim();
    if (!val || !password || password.length < 6) return;
    if (idValidationError || pwValidationError) return;

    setBusy(true);
    setError('');

    if (!isSupabaseConfigured()) {
      setError('Layanan autentikasi belum terkonfigurasi. Hubungi administrator pondok.');
      setShakeTick((n) => n + 1);
      setBusy(false);
      return;
    }

    // Save ONLY non-sensitive identifier when Remember Me is checked (never password!)
    try {
      if (rememberMe) {
        localStorage.setItem(REMEMBER_ID_KEY, val.slice(0, 120));
      } else {
        localStorage.removeItem(REMEMBER_ID_KEY);
      }
    } catch {
      /* ignore storage errors */
    }

    const clean = val.toLowerCase();
    const looksLikeSantriId = /^(?:\d{8,12}|temp\d{3})$/i.test(clean);
    const candidateEmails = val.includes('@')
      ? [clean]
      : expected === 'santri' || looksLikeSantriId
        ? [`${clean}@${SANTRI_EMAIL_DOMAIN}`, `${clean}@${INTERNAL_EMAIL_DOMAIN}`, `${clean}@${SCHOOL_EMAIL_DOMAIN}`]
        : [`${clean}@${INTERNAL_EMAIL_DOMAIN}`, `${clean}@${SANTRI_EMAIL_DOMAIN}`, `${clean}@${SCHOOL_EMAIL_DOMAIN}`];

    try {
      let signedInUser: { id: string } | null = null;
      let lastAuthErr: unknown = null;
      for (const candidateEmail of candidateEmails) {
        const { data, error: authErr } = await supabase.auth.signInWithPassword({
          email: candidateEmail,
          password,
        });
        if (!authErr && data.user) {
          signedInUser = data.user;
          lastAuthErr = null;
          break;
        }
        lastAuthErr = authErr;
      }

      if (lastAuthErr || !signedInUser) {
        const next = attempts + 1;
        if (next >= MAX_ATTEMPTS) {
          const lockedUntil = Date.now() + COOLDOWN_SECONDS * 1000;
          writeThrottleState({ attempts: 0, lockedUntil });
          setCooldown(COOLDOWN_SECONDS);
          setAttempts(0);
        } else {
          writeThrottleState({ attempts: next, lockedUntil: 0 });
          setAttempts(next);
        }
        setError('Identitas akun atau kata sandi belum sesuai. Silakan periksa kembali.');
        setShakeTick((n) => n + 1);
        onToast({ kind: 'error', text: 'Login gagal. Periksa kembali identitas dan kata sandi Anda.' });
        return;
      }

      clearThrottleState();
      setAttempts(0);
      setCooldown(0);

      const { data: prof } = await (supabase as any)
        .from('profiles')
        .select('role, status_aktif, full_name')
        .eq('id', signedInUser.id)
        .maybeSingle();

      if (prof && prof.status_aktif === false) {
        await supabase.auth.signOut();
        setError('Akun ini sedang dinonaktifkan oleh administrator.');
        setShakeTick((n) => n + 1);
        onToast({ kind: 'error', text: 'Akun dinonaktifkan. Hubungi admin pondok.' });
        return;
      }

      const role: AppRole = parseAppRole(prof?.role) ?? 'santri';
      const wantedTab = expected;
      const roleTab: AuthModalTab | null =
        role === 'santri'
          ? 'santri'
          : role === 'guru' || role === 'musyrif'
            ? 'guru'
            : role === 'guest'
              ? null
              : 'admin';

      if (wantedTab && wantedTab !== 'guest' && roleTab && wantedTab !== roleTab) {
        onToast({ kind: 'info', text: `Akun Anda terdaftar sebagai ${ROLE_LABEL[role]}.` });
      } else {
        onToast({ kind: 'success', text: `Ahlan wa Sahlan, ${prof?.full_name ?? ROLE_LABEL[role]}!` });
      }

      const target = redirectTo && canAccessPath(role, redirectTo) ? redirectTo : homeForRole(role);
      setPassword('');
      onClose();
      navigate(target, { replace: true });
    } catch {
      setError('Gangguan koneksi ke server. Periksa internet Anda lalu coba lagi.');
      setShakeTick((n) => n + 1);
      onToast({ kind: 'error', text: 'Koneksi bermasalah. Silakan coba beberapa saat lagi.' });
    } finally {
      setBusy(false);
    }
  };

  const locked = cooldown > 0;

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <div>
        <label
          htmlFor="auth-identifier"
          className={`block text-xs font-bold mb-1 transition-all duration-200 ${
            focusedField === 'id' ? 'text-[#0D4A28] -translate-y-0.5' : 'text-slate-700'
          }`}
        >
          {fieldMeta.label}
        </label>
        <input
          ref={idInputRef}
          id="auth-identifier"
          value={identifier}
          onChange={(e) => {
            setIdentifier(e.target.value);
            if (error) setError('');
          }}
          onFocus={() => setFocusedField('id')}
          onBlur={() => {
            setFocusedField(null);
            setTouchedId(true);
          }}
          required
          maxLength={120}
          autoComplete="username"
          autoCapitalize="none"
          enterKeyHint="next"
          spellCheck={false}
          disabled={busy || locked}
          aria-invalid={Boolean(idValidationError)}
          aria-describedby={idValidationError ? 'auth-id-err' : 'auth-id-hint'}
          className={`${inputCls} ${
            idValidationError ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15' : ''
          }`}
          placeholder={fieldMeta.placeholder}
        />
        {idValidationError ? (
          <p id="auth-id-err" className="mt-1 text-[11px] font-medium text-rose-600 flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden />
            <span>{idValidationError}</span>
          </p>
        ) : (
          <p id="auth-id-hint" className="mt-1 text-[11px] text-slate-500">
            {fieldMeta.hint}
          </p>
        )}
      </div>

      <div>
        <label
          htmlFor="auth-password"
          className={`block text-xs font-bold mb-1 transition-all duration-200 ${
            focusedField === 'pw' ? 'text-[#0D4A28] -translate-y-0.5' : 'text-slate-700'
          }`}
        >
          Kata Sandi
        </label>
        <div className="relative">
          <input
            id="auth-password"
            type={showPw ? 'text' : 'password'}
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              if (error) setError('');
            }}
            onFocus={() => setFocusedField('pw')}
            onBlur={() => {
              setFocusedField(null);
              setTouchedPw(true);
            }}
            required
            maxLength={128}
            autoComplete="current-password"
            enterKeyHint="done"
            disabled={busy || locked}
            aria-invalid={Boolean(pwValidationError)}
            aria-describedby={pwValidationError ? 'auth-pw-err' : undefined}
            className={`${inputCls} pr-11 ${
              pwValidationError ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15' : ''
            }`}
            placeholder="Masukkan kata sandi Anda"
          />
          <button
            type="button"
            onClick={() => setShowPw((v) => !v)}
            aria-label={showPw ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
            className="absolute inset-y-0 right-0 min-w-[44px] min-h-[44px] flex items-center justify-center text-slate-500 hover:text-[#0D4A28] transition-colors cursor-pointer rounded-r-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
          >
            {showPw ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
          </button>
        </div>
        {pwValidationError && (
          <p id="auth-pw-err" className="mt-1 text-[11px] font-medium text-rose-600 flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden />
            <span>{pwValidationError}</span>
          </p>
        )}
      </div>

      {/* Remember Me & Forgot Password Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor="auth-remember"
          className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 cursor-pointer select-none min-h-[36px]"
        >
          <input
            id="auth-remember"
            type="checkbox"
            checked={rememberMe}
            onChange={(e) => setRememberMe(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 accent-[#0D4A28] cursor-pointer"
          />
          <span>Ingat Saya</span>
        </label>

        <button
          type="button"
          onClick={() =>
            onToast({
              kind: 'info',
              text:
                expected === 'santri'
                  ? 'Lupa NIS atau kata sandi? Hubungi Tata Usaha SMP Plus Jauharul Maknuun.'
                  : 'Hubungi admin atau Tata Usaha pondok untuk reset kata sandi akun Anda.',
            })
          }
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D4A28] hover:text-emerald-950 hover:underline min-h-[36px] cursor-pointer"
        >
          <HelpCircle className="h-3.5 w-3.5" aria-hidden />
          <span>Lupa Kata Sandi?</span>
        </button>
      </div>

      {/* Friendly Server Error Banner with subtle shake micro-feedback */}
      <AnimatePresence mode="wait">
        {(locked || error) && (
          <motion.div
            key={`${locked ? 'locked' : error}-${shakeTick}`}
            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4, x: 0 }}
            animate={
              prefersReduced
                ? { opacity: 1 }
                : { opacity: 1, y: 0, x: shakeTick > 0 ? [0, -5, 5, -3, 3, 0] : 0 }
            }
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: prefersReduced ? 0.16 : 0.28 }}
            role="alert"
            aria-live="polite"
            className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50/95 px-3 py-2 text-xs font-semibold text-rose-700"
          >
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden />
            <span>{locked ? `Terlalu banyak percobaan. Silakan coba lagi dalam ${cooldown} detik.` : error}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Solid Dark Pondok Green Primary CTA (lift 1px on hover, scale 0.98 on active, clean hover shimmer) */}
      <motion.button
        type="submit"
        disabled={busy || locked}
        whileHover={!prefersReduced && !busy && !locked ? { y: -1 } : undefined}
        whileTap={!prefersReduced && !busy && !locked ? { scale: 0.98 } : undefined}
        transition={{ duration: 0.16 }}
        className="auth-btn-shimmer flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0B4626] via-[#0E5931] to-[#116739] py-2.5 text-sm font-bold text-white shadow-[0_8px_18px_-5px_rgba(11,70,38,0.5)] transition-colors hover:from-[#08361D] hover:via-[#0B4A28] hover:to-[#0E5730] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D4A28] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer touch-manipulation"
      >
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        ) : (
          <LogIn className="h-4 w-4" aria-hidden />
        )}
        <span>{busy ? 'Memverifikasi…' : 'Login dengan Akun'}</span>
      </motion.button>
    </form>
  );
};

/* ════════════════════════════════════════════════════════════════════════
 *   Register Form
 * ════════════════════════════════════════════════════════════════════════ */
interface RegisterFormProps {
  onToast: (t: ToastMsg) => void;
  onSwitchToLogin: () => void;
}

const RegisterForm: React.FC<RegisterFormProps> = ({ onToast, onSwitchToLogin }) => {
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [requestedRole] = useState('santri');
  const [alamat, setAlamat] = useState('');
  const [alasan, setAlasan] = useState('');
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const [touchedName, setTouchedName] = useState(false);
  const [touchedPhone, setTouchedPhone] = useState(false);
  const [touchedEmail, setTouchedEmail] = useState(false);

  const nameError = useMemo(() => {
    if (!touchedName) return '';
    if (!fullName.trim()) return 'Nama lengkap wajib diisi.';
    if (fullName.trim().length < 3) return 'Nama lengkap minimal 3 karakter.';
    return '';
  }, [fullName, touchedName]);

  const phoneError = useMemo(() => {
    if (!touchedPhone) return '';
    if (!phone.trim()) return 'Nomor WhatsApp wajib diisi.';
    if (!/^[0-9+ -]{9,18}$/.test(phone.trim())) {
      return 'Format nomor WhatsApp tidak valid (mis. 081234567890).';
    }
    return '';
  }, [phone, touchedPhone]);

  const emailError = useMemo(() => {
    if (!touchedEmail || !email.trim()) return '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return 'Format email belum valid.';
    }
    return '';
  }, [email, touchedEmail]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouchedName(true);
    setTouchedPhone(true);
    setTouchedEmail(true);

    if (busy) return;
    if (nameError || phoneError || emailError || !fullName.trim() || !phone.trim()) return;
    if (email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return;

    setBusy(true);

    try {
      if (isSupabaseConfigured()) {
        const safeName = sanitizePlainText(fullName, 100);
        const safePhone = sanitizePlainText(phone, 20);
        const safeEmail = email.trim() ? sanitizePlainText(email.toLowerCase(), 120) : null;
        const safeAlamat = alamat.trim() ? sanitizePlainText(alamat, 120) : null;
        const safeAlasan = alasan.trim() ? sanitizePlainText(alasan, 400) : null;

        const { error } = await (supabase as any).from('user_registrations').insert({
          full_name: safeName,
          phone: safePhone || null,
          email: safeEmail,
          requested_role: requestedRole,
          alamat: safeAlamat,
          alasan: safeAlasan,
          status: 'pending',
        });

        if (error) {
          onToast({ kind: 'error', text: 'Gagal mengirim pendaftaran. Silakan periksa data lalu coba lagi.' });
          return;
        }
      }

      setSubmitted(true);
      onToast({ kind: 'success', text: 'Pendaftaran berhasil dikirim! Menunggu verifikasi admin pondok.' });
    } catch {
      onToast({ kind: 'error', text: 'Terjadi gangguan koneksi. Silakan coba beberapa saat lagi.' });
    } finally {
      setBusy(false);
    }
  };

  if (submitted) {
    return (
      <div className="space-y-3.5 text-center py-3">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-50 border border-emerald-200">
          <CheckCircle2 className="h-6 w-6 text-[#0D4A28]" aria-hidden />
        </div>
        <h3 className="text-base font-extrabold text-slate-900">Pendaftaran Berhasil Dikirim</h3>
        <p className="text-xs sm:text-sm leading-relaxed text-slate-600">
          Data pendaftaran akun santri telah diterima. Admin pondok akan memverifikasi data Anda dan mengirimkan kredensial masuk ke nomor WhatsApp terdaftar.
        </p>
        <button
          type="button"
          onClick={onSwitchToLogin}
          className="mt-1 flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300/80 bg-white/85 py-2.5 text-sm font-bold text-slate-800 hover:bg-white transition-colors cursor-pointer"
        >
          <LogIn className="h-4 w-4" aria-hidden /> Kembali ke Halaman Masuk
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-2.5" noValidate>
      <div className="flex items-start gap-2 rounded-xl border border-amber-200/80 bg-[#FFFBEB]/90 p-2.5 text-[11.5px] text-amber-950">
        <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600" aria-hidden />
        <p className="leading-relaxed">
          Khusus <strong>Santri / Calon Santri &amp; Wali</strong>. Akun Guru, Musyrif, &amp; Admin dibuat langsung oleh admin.
        </p>
      </div>

      <div>
        <label htmlFor="reg-name" className="block text-xs font-bold text-slate-700 mb-1">
          <span className="inline-flex items-center gap-1.5">
            <User className="h-3.5 w-3.5 text-[#0D4A28]" aria-hidden /> Nama Lengkap <span className="text-rose-500">*</span>
          </span>
        </label>
        <input
          id="reg-name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          onBlur={() => setTouchedName(true)}
          required
          maxLength={100}
          className={`${inputCls} ${nameError ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15' : ''}`}
          placeholder="Nama santri / calon santri"
        />
        {nameError && (
          <p className="mt-1 text-[11px] font-medium text-rose-600 flex items-center gap-1">
            <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden />
            <span>{nameError}</span>
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label htmlFor="reg-phone" className="block text-xs font-bold text-slate-700 mb-1">
            <span className="inline-flex items-center gap-1.5">
              <Phone className="h-3.5 w-3.5 text-[#0D4A28]" aria-hidden /> WhatsApp <span className="text-rose-500">*</span>
            </span>
          </label>
          <input
            id="reg-phone"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            onBlur={() => setTouchedPhone(true)}
            required
            maxLength={20}
            type="tel"
            inputMode="tel"
            enterKeyHint="next"
            className={`${inputCls} ${phoneError ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15' : ''}`}
            placeholder="081234567890"
          />
          {phoneError && (
            <p className="mt-1 text-[11px] font-medium text-rose-600 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden />
              <span>{phoneError}</span>
            </p>
          )}
        </div>

        <div>
          <label htmlFor="reg-email" className="block text-xs font-bold text-slate-700 mb-1">
            <span className="inline-flex items-center gap-1.5">
              <Mail className="h-3.5 w-3.5 text-[#0D4A28]" aria-hidden /> Email (opsional)
            </span>
          </label>
          <input
            id="reg-email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            onBlur={() => setTouchedEmail(true)}
            maxLength={120}
            type="email"
            inputMode="email"
            enterKeyHint="next"
            aria-invalid={Boolean(emailError)}
            className={`${inputCls} ${emailError ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15' : ''}`}
            placeholder="email@contoh.com"
          />
          {emailError && (
            <p className="mt-1 text-[11px] font-medium text-rose-600 flex items-center gap-1">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" aria-hidden />
              <span>{emailError}</span>
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block text-xs font-bold text-slate-700 mb-1">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-3.5 w-3.5 text-[#0D4A28]" aria-hidden /> Kategori
            </span>
          </label>
          <div className="min-h-[44px] flex items-center justify-between px-3 py-2 rounded-xl border border-slate-300/70 bg-[#FAF7F0]/90 text-xs font-bold text-slate-700">
            <span>Santri &amp; Wali</span>
            <span className="text-[10px] uppercase font-extrabold px-2 py-0.5 rounded-full bg-emerald-100 text-[#0D4A28]">
              Santri
            </span>
          </div>
        </div>

        <div>
          <label htmlFor="reg-alamat" className="block text-xs font-bold text-slate-700 mb-1">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="h-3.5 w-3.5 text-[#0D4A28]" aria-hidden /> Kota / Asal
            </span>
          </label>
          <input
            id="reg-alamat"
            value={alamat}
            onChange={(e) => setAlamat(e.target.value)}
            maxLength={120}
            className={inputCls}
            placeholder="mis. Gresik, Surabaya"
          />
        </div>
      </div>

      <div>
        <label htmlFor="reg-alasan" className="block text-xs font-bold text-slate-700 mb-1">
          Keterangan Tambahan (opsional)
        </label>
        <textarea
          id="reg-alasan"
          value={alasan}
          onChange={(e) => setAlasan(e.target.value)}
          maxLength={400}
          rows={2}
          className={`${inputCls} min-h-0 resize-none`}
          placeholder="Catatan kelas, tahun angkatan, atau info pendaftaran..."
        />
      </div>

      <motion.button
        type="submit"
        disabled={busy}
        whileHover={!busy ? { y: -1 } : undefined}
        whileTap={!busy ? { scale: 0.98 } : undefined}
        transition={{ duration: 0.16 }}
        className="auth-btn-shimmer flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0B4626] via-[#0E5931] to-[#116739] py-2.5 text-sm font-bold text-white shadow-[0_8px_18px_-5px_rgba(11,70,38,0.48)] transition-colors hover:from-[#08361D] hover:via-[#0B4A28] hover:to-[#0E5730] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D4A28] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer touch-manipulation"
      >
        {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <UserPlus className="h-4 w-4" aria-hidden />}
        <span>{busy ? 'Mengirim Pendaftaran…' : 'Kirim Pendaftaran Santri'}</span>
      </motion.button>
    </form>
  );
};

/* ════════════════════════════════════════════════════════════════════════
 *   AuthModal — Compact Abstract Irregular Glass Card Floating Over Site
 *   + Dedicated Mobile Bottom-Sheet Vertical Layout + Tablet 720px View
 * ════════════════════════════════════════════════════════════════════════ */
export const AuthModal: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [view, setView] = useState<AuthModalView>('login');
  const [viewDir, setViewDir] = useState<1 | -1>(1);
  const [tab, setTab] = useState<AuthModalTab>('guest');
  const [tabDir, setTabDir] = useState<1 | -1>(1);
  const [showAccountForm, setShowAccountForm] = useState(false);
  const [highlight, setHighlight] = useState(false);
  const [redirectTo, setRedirectTo] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastMsg | null>(null);
  const [viewportMode, setViewportMode] = useState<'mobile' | 'tablet' | 'desktop'>(() => {
    if (typeof window === 'undefined') return 'desktop';
    if (window.innerWidth < 768) return 'mobile';
    if (window.innerWidth < 1024) return 'tablet';
    return 'desktop';
  });

  const navigate = useNavigate();
  const { isGuest, loading, displayName, roleLabel, homePath, signOut } = useAuth();
  const prefersReduced = useReducedMotion();

  const backdropRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const switchView = useCallback((nextView: AuthModalView) => {
    setView((prev) => {
      if (prev === nextView) return prev;
      setViewDir(nextView === 'register' ? 1 : -1);
      return nextView;
    });
  }, []);

  const switchTab = useCallback((nextTab: AuthModalTab) => {
    setTab((prev) => {
      if (prev === nextTab) return prev;
      const prevIdx = TABS.findIndex((t) => t.key === prev);
      const nextIdx = TABS.findIndex((t) => t.key === nextTab);
      setTabDir(nextIdx >= prevIdx ? 1 : -1);
      return nextTab;
    });
    setShowAccountForm(false);
  }, []);

  const handleRoleTabKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLButtonElement>, idx: number) => {
      let nextIdx: number | null = null;
      if (e.key === 'ArrowRight') nextIdx = (idx + 1) % TABS.length;
      else if (e.key === 'ArrowLeft') nextIdx = (idx - 1 + TABS.length) % TABS.length;
      else if (e.key === 'Home') nextIdx = 0;
      else if (e.key === 'End') nextIdx = TABS.length - 1;
      if (nextIdx !== null) {
        e.preventDefault();
        switchTab(TABS[nextIdx].key);
        tabRefs.current[nextIdx]?.focus();
      }
    },
    [switchTab],
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const updateViewport = () => {
      if (window.innerWidth < 768) setViewportMode('mobile');
      else if (window.innerWidth < 1024) setViewportMode('tablet');
      else setViewportMode('desktop');
    };
    updateViewport();
    window.addEventListener('resize', updateViewport);
    return () => window.removeEventListener('resize', updateViewport);
  }, []);

  // Subtle desktop mouse parallax on green panel illustration
  const rawX = useMotionValue(0);
  const rawY = useMotionValue(0);
  const parallaxX = useSpring(rawX, { stiffness: 120, damping: 20 });
  const parallaxY = useSpring(rawY, { stiffness: 120, damping: 20 });

  const handleStageMouseMove = useCallback(
    (e: React.MouseEvent<HTMLElement>) => {
      if (prefersReduced || viewportMode === 'mobile') return;
      const rect = e.currentTarget.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      rawX.set(nx * 10);
      rawY.set(ny * 8);
    },
    [prefersReduced, viewportMode, rawX, rawY],
  );

  const handleStageMouseLeave = useCallback(() => {
    rawX.set(0);
    rawY.set(0);
  }, [rawX, rawY]);

  useEffect(() => {
    const onOpen = (e: Event) => {
      previousFocusRef.current = document.activeElement as HTMLElement | null;
      const detail = (e as CustomEvent<AuthModalDetail>).detail ?? {};
      setView(detail.view ?? 'login');
      setTab((detail.tab as AuthModalTab) ?? 'guest');
      setRedirectTo(safeRedirectPath(detail.redirect ?? null));
      setShowAccountForm(false);
      setHighlight(detail.from === 'guest');
      setIsOpen(true);
    };
    window.addEventListener(AUTH_MODAL_EVENT, onOpen);
    return () => window.removeEventListener(AUTH_MODAL_EVENT, onOpen);
  }, []);

  useEffect(() => {
    if (!highlight) return;
    const t = window.setTimeout(() => setHighlight(false), 2800);
    return () => window.clearTimeout(t);
  }, [highlight]);

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 4200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const close = useCallback(() => {
    setIsOpen(false);
    window.setTimeout(() => {
      previousFocusRef.current?.focus?.();
    }, 60);
  }, []);

  // Escape dismissal + strict Tab/Shift+Tab focus trap inside modal dialog
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
        return;
      }
      if (e.key !== 'Tab' || !panelRef.current) return;
      const focusables = Array.from(
        panelRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement as HTMLElement | null;
      if (e.shiftKey) {
        if (!active || active === first || !panelRef.current.contains(active)) {
          e.preventDefault();
          last.focus();
        }
      } else if (!active || active === last || !panelRef.current.contains(active)) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, close]);

  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isOpen]);

  const continueAsGuest = useCallback(() => {
    close();
    if (redirectTo && canAccessPath('guest', redirectTo)) {
      navigate(redirectTo);
    }
  }, [close, navigate, redirectTo]);

  const info = INFO[tab];
  const showForm = tab !== 'guest' || showAccountForm;
  const isMobile = viewportMode === 'mobile';

  // Responsive entrance animation: mobile = bottom-sheet slide-up (300ms), desktop = scale 0.92 + y 12 + fade (350ms)
  const shellInitial = prefersReduced
    ? { opacity: 0 }
    : isMobile
      ? { opacity: 0, y: 44 }
      : { opacity: 0, scale: 0.92, y: 12 };

  const shellAnimate = prefersReduced
    ? { opacity: 1 }
    : isMobile
      ? { opacity: 1, y: 0 }
      : { opacity: 1, scale: 1, y: 0 };

  const shellExit = prefersReduced
    ? { opacity: 0 }
    : isMobile
      ? { opacity: 0, y: 36 }
      : { opacity: 0, scale: 0.94, y: 10 };

  const shellTransition = prefersReduced
    ? { duration: 0.2 }
    : isMobile
      ? { duration: 0.3, ease: [0.22, 1, 0.36, 1] as const }
      : { duration: 0.35, ease: [0.22, 1, 0.36, 1] as const };

  return (
    <AnimatePresence>
      {isOpen && (
        <div
          className="fixed inset-0 z-[80] flex items-end sm:items-center justify-center px-2.5 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] md:p-5 overflow-hidden"
          role="presentation"
        >
          {/* Translucent Blurred Veil over REAL Public Website */}
          <motion.div
            ref={backdropRef}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="auth-glass-backdrop absolute inset-0"
            onClick={close}
          />

          {/* Floating Toast Notification */}
          <AnimatePresence>
            {toast && (
              <motion.div
                initial={{ opacity: 0, y: -12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.2 }}
                role="status"
                aria-live="polite"
                className={`fixed left-1/2 top-4 z-[95] flex max-w-[92vw] -translate-x-1/2 items-center gap-2 rounded-full border px-4 py-2 text-xs sm:text-sm font-semibold shadow-lg ${
                  toast.kind === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                    : toast.kind === 'error'
                      ? 'border-rose-200 bg-rose-50 text-rose-900'
                      : 'border-amber-200 bg-[#FFFBEB] text-amber-950'
                }`}
              >
                {toast.kind === 'success' ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden />
                )}
                <span>{toast.text}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Relative Positioning Wrapper for Floating Card + Behind-Card Abstract Blobs */}
          <div className="relative z-10 w-[94vw] md:w-[92vw] md:max-w-[720px] lg:max-w-[880px]">
            {/* ── 3 ABSTRACT MORPHING BLOBS STRICTLY BEHIND THE CARD (never cover text/buttons) ── */}
            <div className="pointer-events-none absolute -inset-6 md:-inset-10 z-0 overflow-visible" aria-hidden="true">
              {/* Blob 1: Soft Emerald Green (Top-Left) */}
              <div className="auth-blob auth-blob-1 absolute -left-3 -top-3 md:-left-6 md:-top-5 h-28 w-28 md:h-48 md:w-48 opacity-45 md:opacity-75" />
              {/* Blob 2: Soft Golden Yellow (Bottom-Right) */}
              <div className="auth-blob auth-blob-2 absolute -right-2 -bottom-3 md:-right-5 md:-bottom-5 h-24 w-28 md:h-44 md:w-52 opacity-40 md:opacity-70" />
              {/* Blob 3: Soft Warm Cream (Top-Right / Mid-Left) */}
              <div className="auth-blob auth-blob-3 absolute right-6 -top-4 md:left-1/3 md:-bottom-6 h-20 w-24 md:h-36 md:w-44 opacity-35 md:opacity-65" />
            </div>

            {/* ── FLOATING COMPACT ASYMMETRIC GLASS CARD ── */}
            <motion.div
              ref={panelRef}
              initial={shellInitial}
              animate={shellAnimate}
              exit={shellExit}
              transition={shellTransition}
              role="dialog"
              aria-modal="true"
              aria-labelledby="auth-modal-heading"
              className="auth-glass-shell relative z-10 grid w-full overflow-hidden max-h-[92dvh] md:max-h-[88dvh] md:grid-cols-[60%_40%] lg:grid-cols-[61%_39%]"
            >
              {/* Desktop/Tablet Floating Close Button (X) inside Green Panel top-right */}
              <button
                type="button"
                onClick={close}
                aria-label="Tutup login dan kembali ke website"
                title="Kembali ke Website (Esc)"
                className="hidden md:grid absolute right-4 top-4 z-30 min-w-[44px] min-h-[44px] place-items-center rounded-full bg-white/15 text-white border border-white/25 shadow-xs backdrop-blur-md hover:bg-white/25 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
              >
                <X className="h-4.5 w-4.5" aria-hidden />
              </button>

              {/* ═══ MOBILE TOP COMPACT GREEN GLASS HEADER (< 768px ONLY) ═══ */}
              <div className="md:hidden auth-glass-right relative overflow-hidden rounded-none border-b border-white/20 px-4 pt-2 pb-2.5 text-white shrink-0">
                <div className="auth-glass-right-shift pointer-events-none absolute inset-0" aria-hidden="true" />
                {/* Ergonomic bottom-sheet handle pill */}
                <div className="relative z-10 mx-auto mb-1.5 h-1 w-9 rounded-full bg-white/35" aria-hidden="true" />
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="h-6 w-6 rounded-full bg-white/95 p-0.5 shadow-xs ring-1 ring-white/75 flex items-center justify-center shrink-0">
                      <img
                        src={OFFICIAL_LOGO_SRC}
                        alt="Logo PP Jauharul Maknuun"
                        width={24}
                        height={24}
                        loading="eager"
                        onError={handleLogoFallback}
                        className="h-full w-full aspect-square object-contain rounded-full block select-none"
                      />
                    </div>
                    <div className="min-w-0 leading-tight">
                      <p className="text-xs font-extrabold text-white truncate">PP Jauharul Maknuun</p>
                      <p className="text-[10px] text-emerald-100/85 truncate">Portal Resmi Pesantren</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={close}
                    aria-label="Tutup login dan kembali ke website"
                    className="min-w-[44px] min-h-[44px] -mr-1.5 grid place-items-center rounded-full bg-white/15 text-white border border-white/25 hover:bg-white/25 active:scale-95 transition-all cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
                  >
                    <X className="h-4 w-4" aria-hidden />
                  </button>
                </div>
              </div>

              {/* ═══ LEFT COLUMN (DESKTOP/TABLET) / MIDDLE + BOTTOM STACK (MOBILE) ═══ */}
              <div className="auth-glass-left auth-scroll-area overflow-y-auto max-h-[calc(92dvh-66px)] md:max-h-[88dvh]">
                <div className="auth-landscape-compact px-4 py-4 sm:px-5 md:px-6 lg:px-7 md:py-5">
                  {/* Top Action: Back to Public Website (Desktop/Tablet — Mobile uses compact green header dismiss to save ~42px vertical height) */}
                  <div className="hidden md:flex mb-2.5 items-center justify-between">
                    <button
                      type="button"
                      onClick={close}
                      className="inline-flex items-center gap-1.5 rounded-full bg-white/70 px-3 py-1 text-[11.5px] font-semibold text-slate-600 border border-white/80 shadow-2xs backdrop-blur-sm hover:bg-white hover:text-[#0D4A28] active:scale-95 transition-all cursor-pointer min-h-[34px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D4A28]"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden />
                      <span>Kembali ke Website</span>
                    </button>
                  </div>

                  {/* ── OFFICIAL PPJM LOGO (Scaled to 44-46px in clean glass badge, persistent across tabs) ── */}
                  <motion.div
                    initial={prefersReduced ? { opacity: 0 } : { opacity: 0, scale: 0.92, y: 4 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    transition={{ duration: 0.26, ease: [0.22, 1, 0.36, 1] }}
                    className="mb-3 flex flex-col items-center text-center"
                  >
                    <div className="auth-logo-badge p-2 inline-flex items-center justify-center">
                      <img
                        src={OFFICIAL_LOGO_SRC}
                        alt="Logo Resmi Pondok Pesantren Jauharul Maknuun"
                        width={46}
                        height={46}
                        loading="eager"
                        decoding="async"
                        onError={handleLogoFallback}
                        className="h-[44px] w-[44px] md:h-[46px] md:w-[46px] aspect-square object-contain rounded-full block select-none pointer-events-none"
                      />
                    </div>
                    <div className="mt-1.5 space-y-0.5 select-none">
                      <p className="text-[9.5px] font-extrabold uppercase tracking-[0.22em] text-[#0D4A28] leading-tight">
                        PONDOK PESANTREN
                      </p>
                      <p className="text-[12px] font-black uppercase tracking-[0.15em] text-[#B88917] leading-tight">
                        JAUHARUL MAKNUUN
                      </p>
                    </div>
                  </motion.div>

                  {/* Compact Heading & Subtitle */}
                  <motion.div
                    initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.24, delay: prefersReduced ? 0 : 0.04, ease: [0.22, 1, 0.36, 1] }}
                    className="text-center mb-3 space-y-0.5"
                  >
                    <h2
                      id="auth-modal-heading"
                      className="text-lg sm:text-[21px] font-black tracking-tight text-slate-900 leading-tight"
                    >
                      {view === 'login' ? 'Masuk ke Jauharul Maknuun' : 'Daftar Akun Baru'}
                    </h2>
                    <p className="text-[12.5px] sm:text-[13px] text-slate-600 leading-snug max-w-sm mx-auto">
                      {view === 'login'
                        ? 'Pilih peran Anda, atau lanjutkan menjelajah sebagai Guest.'
                        : 'Isi data Anda untuk verifikasi kredensial oleh admin pondok.'}
                    </p>
                  </motion.div>

                  {/* Glass Pill Switch: Masuk / Daftar Akun (active = solid white + soft shadow) */}
                  <div className="mb-3 grid grid-cols-2 items-center gap-1 rounded-2xl bg-white/45 p-1 border border-white/70 backdrop-blur-md shadow-[inset_0_1px_2px_rgba(15,23,42,0.05)]">
                    {(
                      [
                        { key: 'login', label: 'Masuk', icon: LogIn },
                        { key: 'register', label: 'Daftar Akun', icon: UserPlus },
                      ] as const
                    ).map(({ key, label, icon: Icon }) => {
                      const active = view === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => switchView(key)}
                          className={`relative min-h-[42px] md:min-h-[40px] rounded-xl px-2.5 py-1.5 text-xs sm:text-[13px] font-bold transition-colors cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D4A28] ${
                            active ? 'text-[#0D4A28]' : 'text-slate-600 hover:text-slate-900'
                          }`}
                        >
                          {active && (
                            <motion.span
                              layoutId="auth-view-pill"
                              transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                              className="absolute inset-0 rounded-xl bg-white shadow-sm ring-1 ring-emerald-950/8"
                            />
                          )}
                          <span className="relative z-10 inline-flex items-center justify-center gap-1.5">
                            <Icon className="h-3.5 w-3.5" aria-hidden />
                            <span>{label}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Animated Form Area with clean directional glide */}
                  <AnimatePresence mode="wait">
                    {view === 'login' ? (
                      <motion.div
                        key="view-login"
                        initial={prefersReduced ? { opacity: 0 } : { opacity: 0, x: viewDir * 12 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -viewDir * 10 }}
                        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                      >
                        {/* Glass Pill Role Tabs (WAI-ARIA ArrowLeft/Right keyboard nav + 320px safe) */}
                        <div
                          role="tablist"
                          aria-label="Pilih peran login"
                          className="grid grid-cols-4 gap-1 rounded-2xl bg-white/45 p-1 border border-white/70 backdrop-blur-md shadow-[inset_0_1px_2px_rgba(15,23,42,0.05)]"
                        >
                          {TABS.map(({ key, label, icon: Icon }, idx) => {
                            const active = tab === key;
                            return (
                              <button
                                key={key}
                                ref={(el) => {
                                  tabRefs.current[idx] = el;
                                }}
                                role="tab"
                                type="button"
                                id={`tab-${key}`}
                                tabIndex={active ? 0 : -1}
                                aria-selected={active}
                                aria-controls="auth-panel"
                                onClick={() => switchTab(key)}
                                onKeyDown={(e) => handleRoleTabKeyDown(e, idx)}
                                className={`relative min-w-0 min-h-[44px] md:min-h-[40px] flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 rounded-xl px-1 py-1.5 text-[10.5px] min-[375px]:text-[11px] sm:text-xs font-bold transition-colors cursor-pointer touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D4A28] ${
                                  active ? 'text-[#0D4A28]' : 'text-slate-600 hover:text-slate-900'
                                } ${key === 'guest' && highlight ? 'ring-2 ring-amber-400' : ''}`}
                              >
                                {active && (
                                  <motion.span
                                    layoutId="auth-role-pill"
                                    transition={{ type: 'spring', stiffness: 440, damping: 34 }}
                                    className="absolute inset-0 rounded-xl bg-white shadow-sm ring-1 ring-emerald-900/12"
                                  />
                                )}
                                <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" aria-hidden />
                                <span className="relative z-10 truncate max-w-full">{label}</span>
                              </button>
                            );
                          })}
                        </div>

                        {/* Role Form / Guest Actions */}
                        <div id="auth-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="mt-3.5">
                          {!loading && !isGuest ? (
                            <div className="space-y-3 rounded-2xl border border-emerald-200/90 bg-emerald-50/80 p-3.5">
                              <p className="text-xs sm:text-sm font-semibold text-emerald-950">
                                Anda sudah masuk sebagai <strong>{displayName ?? 'Akun Saya'}</strong> ({roleLabel}).
                              </p>
                              <div className="flex flex-col gap-2 sm:flex-row">
                                <button
                                  type="button"
                                  onClick={() => {
                                    close();
                                    navigate(homePath);
                                  }}
                                  className="flex-1 min-h-[44px] rounded-xl bg-[#0D4A28] hover:bg-[#08351C] px-4 py-2 text-sm font-bold text-white transition-colors cursor-pointer touch-manipulation"
                                >
                                  Buka Dashboard
                                </button>
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await signOut();
                                    setToast({ kind: 'info', text: 'Anda keluar. Kembali sebagai Guest.' });
                                  }}
                                  className="flex flex-1 min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300/80 bg-white/85 hover:bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition-colors cursor-pointer touch-manipulation"
                                >
                                  <LogOut className="h-4 w-4" aria-hidden /> Keluar
                                </button>
                              </div>
                            </div>
                          ) : (
                            <AnimatePresence mode="wait">
                              {showForm ? (
                                <motion.div
                                  key={`form-${tab}`}
                                  initial={prefersReduced ? { opacity: 0 } : { opacity: 0, x: tabDir * 10 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -tabDir * 8 }}
                                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                                >
                                  <LoginForm
                                    expected={tab === 'guest' ? null : tab}
                                    redirectTo={redirectTo}
                                    isMobile={isMobile}
                                    onToast={setToast}
                                    onClose={close}
                                  />
                                </motion.div>
                              ) : (
                                <motion.div
                                  key="guest-actions"
                                  initial={prefersReduced ? { opacity: 0 } : { opacity: 0, x: tabDir * 10 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -tabDir * 8 }}
                                  transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                                  className="space-y-2.5"
                                >
                                  <div className="rounded-xl border border-white/75 bg-white/60 backdrop-blur-xs px-3.5 py-2.5 text-[13px] text-slate-700 leading-relaxed">
                                    Anda menjelajah sebagai <strong className="text-slate-900">Guest</strong>. Tidak perlu akun untuk melihat website publik.
                                  </div>

                                  {/* Primary: Solid Dark Pondok Green with hover shimmer */}
                                  <motion.button
                                    type="button"
                                    whileHover={!prefersReduced ? { y: -1 } : undefined}
                                    whileTap={!prefersReduced ? { scale: 0.98 } : undefined}
                                    transition={{ duration: 0.16 }}
                                    onClick={() => setShowAccountForm(true)}
                                    className="auth-btn-shimmer flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#0B4626] via-[#0E5931] to-[#116739] py-2.5 text-sm font-bold text-white shadow-[0_8px_18px_-5px_rgba(11,70,38,0.52)] transition-colors hover:from-[#08361D] hover:via-[#0B4A28] hover:to-[#0E5730] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D4A28] focus-visible:ring-offset-2 cursor-pointer touch-manipulation"
                                  >
                                    <LogIn className="h-4 w-4" aria-hidden />
                                    <span>Login dengan Akun</span>
                                  </motion.button>

                                  {/* Secondary: Glass Outline */}
                                  <motion.button
                                    type="button"
                                    whileHover={!prefersReduced ? { y: -1 } : undefined}
                                    whileTap={!prefersReduced ? { scale: 0.98 } : undefined}
                                    transition={{ duration: 0.16 }}
                                    onClick={continueAsGuest}
                                    className="w-full min-h-[44px] rounded-xl border border-[#0D4A28]/30 bg-white/55 backdrop-blur-sm py-2.5 text-sm font-bold text-[#0D4A28] transition-colors hover:bg-white/85 hover:border-[#0D4A28]/55 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0D4A28] cursor-pointer touch-manipulation"
                                  >
                                    Lanjutkan sebagai Guest
                                  </motion.button>
                                </motion.div>
                              )}
                            </AnimatePresence>
                          )}
                        </div>

                        {/* Footer Register Link */}
                        <div className="mt-3.5 border-t border-slate-300/45 pt-2.5 text-center">
                          <p className="text-xs text-slate-600">
                            Belum punya akun?{' '}
                            <button
                              type="button"
                              onClick={() => switchView('register')}
                              className="font-bold text-[#0D4A28] hover:text-emerald-950 hover:underline min-h-[36px] inline-flex items-center cursor-pointer touch-manipulation"
                            >
                              Daftar sebagai pengguna baru
                            </button>
                          </p>
                        </div>
                      </motion.div>
                    ) : (
                      <motion.div
                        key="view-register"
                        initial={prefersReduced ? { opacity: 0 } : { opacity: 0, x: viewDir * 12 }}
                        animate={{ opacity: 1, x: 0 }}
                        exit={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -viewDir * 10 }}
                        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                      >
                        <RegisterForm onToast={setToast} onSwitchToLogin={() => switchView('login')} />
                        <div className="mt-3.5 border-t border-slate-300/45 pt-2.5 text-center">
                          <p className="text-xs text-slate-600">
                            Sudah punya akun?{' '}
                            <button
                              type="button"
                              onClick={() => switchView('login')}
                              className="font-bold text-[#0D4A28] hover:text-emerald-950 hover:underline min-h-[36px] inline-flex items-center cursor-pointer touch-manipulation"
                            >
                              Masuk di sini
                            </button>
                          </p>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* ═══ MOBILE COMPACT HORIZONTAL GREEN CARD (< 768px ONLY, 320px-safe) ═══ */}
                  <div className="mt-3.5 md:hidden auth-glass-right relative overflow-hidden rounded-[20px] border border-white/20 p-3 text-white">
                    <div className="auth-glass-right-shift pointer-events-none absolute inset-0" aria-hidden="true" />
                    <div className="relative z-10 flex flex-col min-[350px]:flex-row items-center gap-2.5 min-[350px]:gap-3">
                      <SantriSchoolIllustration size="mini" />
                      <div className="min-w-0 flex-1 space-y-1 w-full">
                        <p className="text-xs font-black text-white truncate flex items-center gap-1.5">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#F9C80E] shrink-0" />
                          <span>{view === 'register' ? 'Gabung Santri Baru' : info.title}</span>
                        </p>
                        <ul className="space-y-1">
                          {(view === 'register'
                            ? [
                                'Akses tugas, STEM & hafalan.',
                                'Verifikasi aman oleh admin.',
                              ]
                            : info.points.slice(0, 2)
                          ).map((point) => (
                            <li key={point} className="flex items-start gap-1.5 text-[11px] leading-snug text-emerald-50/95">
                              <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-[#F9C80E]" aria-hidden />
                              <span>{point}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* ═══ RIGHT COLUMN (TABLET 768px & DESKTOP ≥ 1024px): CURVED-EDGE GREEN GLASS PANEL (39–40% WIDTH) ═══ */}
              <motion.aside
                initial={prefersReduced ? { opacity: 0 } : { opacity: 0, x: 18 }}
                animate={{ opacity: 1, x: 0 }}
                transition={
                  prefersReduced
                    ? { duration: 0.2 }
                    : { duration: 0.35, delay: 0.08, ease: [0.22, 1, 0.36, 1] }
                }
                onMouseMove={handleStageMouseMove}
                onMouseLeave={handleStageMouseLeave}
                aria-live="polite"
                className="auth-glass-right relative hidden md:flex flex-col justify-between overflow-hidden md:m-2 md:ml-0 border border-white/25 px-5 lg:px-6 py-5 text-white"
              >
                {/* Animated Breathing Emerald Gradient Layer (10s loop, opacity-only) */}
                <div className="auth-glass-right-shift pointer-events-none absolute inset-0" aria-hidden="true" />

                {/* Subtle Organic Curved Highlight Accent on Left Edge (breaks stiff straight divider) */}
                <svg
                  className="pointer-events-none absolute -left-px top-0 h-full w-6 text-white/15"
                  viewBox="0 0 24 480"
                  preserveAspectRatio="none"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M22 0 C4 120 18 240 4 360 C0 410 8 450 20 480"
                    stroke="currentColor"
                    strokeWidth="2"
                  />
                </svg>

                {/* Abstract Low-Opacity Doodles Inside Green Panel (dashed circle, curved line, triangle) */}
                <svg
                  className="pointer-events-none absolute inset-0 h-full w-full opacity-20"
                  viewBox="0 0 340 520"
                  fill="none"
                  preserveAspectRatio="xMidYMid slice"
                  aria-hidden="true"
                >
                  <circle cx="295" cy="95" r="46" stroke="#FAF5E8" strokeWidth="1.5" strokeDasharray="5 6" />
                  <path d="M18 260 Q90 220 155 268 T315 240" stroke="#FDE68A" strokeWidth="1.4" strokeLinecap="round" />
                  <polygon points="46,356 62,330 78,356" stroke="#A7F3D0" strokeWidth="1.5" strokeLinejoin="round" />
                  <circle cx="52" cy="112" r="14" stroke="#FDE68A" strokeWidth="1.2" strokeDasharray="3 4" />
                  <polygon points="274,344 288,324 300,348" stroke="#FAF5E8" strokeWidth="1.2" strokeLinejoin="round" />
                </svg>

                {/* Top: Small Official Logo (24px) + PP Jauharul Maknuun + Dynamic Role Content */}
                <div className="relative z-10 space-y-3.5">
                  <div className="flex items-center gap-2 pr-10">
                    <div className="h-6 w-6 rounded-full bg-white/95 p-0.5 shadow-xs ring-1 ring-white/80 flex items-center justify-center shrink-0">
                      <img
                        src={OFFICIAL_LOGO_SRC}
                        alt="Logo PP Jauharul Maknuun"
                        width={24}
                        height={24}
                        loading="eager"
                        decoding="async"
                        onError={handleLogoFallback}
                        className="h-full w-full aspect-square object-contain rounded-full block select-none pointer-events-none"
                      />
                    </div>
                    <div className="leading-tight min-w-0">
                      <p className="text-[11.5px] font-extrabold text-white tracking-wide truncate">
                        PP Jauharul Maknuun
                      </p>
                      <p className="text-[9.5px] font-medium text-emerald-100/85 truncate">
                        SMP Plus • Lasem Sidayu
                      </p>
                    </div>
                  </div>

                  {/* Role Info + 3 Staggered Benefits (200ms fade on role change) */}
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={view === 'register' ? 'reg-right' : tab}
                      initial={prefersReduced ? { opacity: 0 } : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReduced ? { opacity: 0 } : { opacity: 0, y: -4 }}
                      transition={{ duration: 0.2 }}
                      className="space-y-2.5"
                    >
                      <div>
                        <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#FDE68A]">
                          <span className="h-1.5 w-1.5 rounded-full bg-[#F9C80E]" />
                          {view === 'register' ? 'PENDAFTARAN' : 'PERAN AKTIF'}
                        </span>
                        <h3 className="mt-0.5 text-xl lg:text-[22px] font-black tracking-tight text-white leading-tight">
                          {view === 'register' ? 'Gabung Santri Baru' : info.title}
                        </h3>
                        <p className="mt-1 text-[11.5px] text-emerald-100/90 leading-relaxed">
                          {view === 'register'
                            ? 'Portal terpadu untuk pembelajaran, tugas, hafalan, dan pengembangan karakter.'
                            : info.subtitle}
                        </p>
                      </div>

                      <ul className="space-y-1.5">
                        {(view === 'register'
                          ? [
                              'Akses tugas harian, modul STEM, dan progres hafalan.',
                              'Terhubung langsung dengan guru pengampu dan musyrif.',
                              'Verifikasi aman oleh Tata Usaha & Admin Pondok.',
                            ]
                          : info.points
                        ).map((point, idx) => (
                          <motion.li
                            key={point}
                            initial={prefersReduced ? { opacity: 0 } : { opacity: 0, x: -6 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ duration: 0.2, delay: prefersReduced ? 0 : 0.04 * idx }}
                            className="flex items-start gap-2 text-[11.5px] leading-snug text-emerald-50/95"
                          >
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F9C80E]" aria-hidden />
                            <span>{point}</span>
                          </motion.li>
                        ))}
                      </ul>
                    </motion.div>
                  </AnimatePresence>
                </div>

                {/* Bottom: Compact SMP Illustration + Floating Doodles + Quote */}
                <div className="relative z-10 mt-3 space-y-1.5">
                  <SantriSchoolIllustration
                    size={viewportMode === 'tablet' ? 'medium' : 'default'}
                    parallaxX={parallaxX}
                    parallaxY={parallaxY}
                  />
                  <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-white/15">
                    <p className="font-quran italic text-xs lg:text-[13px] text-[#FDE68A] tracking-wide">
                      &ldquo;Belajar, Berakhlak, Berprestasi&rdquo;
                    </p>
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-100/80 shrink-0">
                      <BookOpen className="h-3 w-3 text-[#FDE68A]" aria-hidden />
                      <span>PPJM</span>
                    </span>
                  </div>
                </div>
              </motion.aside>
            </motion.div>
          </div>
        </div>
      )}
    </AnimatePresence>
  );
};
