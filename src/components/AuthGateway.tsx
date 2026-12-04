import React, { useState } from 'react';
import {
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import {
  ArrowRight,
  Building2,
  ExternalLink,
  Lock,
  Mail,
  ShieldCheck,
  Smartphone,
} from 'lucide-react';
import { auth, getProjectId, googleProvider } from '../firebase';
import type { PortalMode } from '../types/hrm';
import { formatDateDisplay, todayISO } from '../utils/dateFormat';
import { PWAInstallButton } from './PWAInstallButton';

interface AuthGatewayProps {
  portalMode: PortalMode;
  onChangePortalMode: (mode: PortalMode) => void;
  authError: string;
  onClearError: () => void;
}

export const AuthGateway: React.FC<AuthGatewayProps> = ({
  portalMode,
  onChangePortalMode,
  authError,
  onClearError,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [localError, setLocalError] = useState('');
  const [needsEmailProviderSetup, setNeedsEmailProviderSetup] = useState(false);

  const combinedError = localError || authError;

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    onClearError();
    setLocalError('');
    setNeedsEmailProviderSetup(false);

    if (!email.trim() || !password) {
      setLocalError('Masukkan email dan password yang terdaftar.');
      return;
    }

    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/operation-not-allowed') {
        setNeedsEmailProviderSetup(true);
        setLocalError(
          'Login Email/Password belum diaktifkan di Firebase Console untuk proyek ini. Aktifkan di Authentication > Sign-in method, atau gunakan Masuk dengan Google.'
        );
      } else if (
        code === 'auth/invalid-credential' ||
        code === 'auth/wrong-password' ||
        code === 'auth/user-not-found'
      ) {
        setLocalError('Email atau password tidak sesuai. Periksa kembali kredensial Anda.');
      } else {
        setLocalError((err as Error)?.message || 'Gagal masuk ke sistem.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    onClearError();
    setLocalError('');
    setNeedsEmailProviderSetup(false);
    setLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code !== 'auth/popup-closed-by-user') {
        setLocalError((err as Error)?.message || 'Gagal otentikasi Google.');
      }
    } finally {
      setLoading(false);
    }
  };

  const isBackoffice = portalMode === 'backoffice';

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col lg:flex-row items-stretch">
      {/* Left Brand & Architectural Context Panel (Desktop) */}
      <div className="relative hidden lg:flex lg:w-1/2 xl:w-[54%] bg-slate-900 text-white flex-col justify-between p-12 overflow-hidden">
        <img
          src="/src/assets/images/workspace_fintech_banner_1796354972670.jpg"
          alt="Ruang kerja modern KerjaFlow HRM"
          referrerPolicy="no-referrer"
          className="absolute inset-0 w-full h-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-900/75 to-slate-900/50" />

        <div className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500 flex items-center justify-center text-slate-950 font-bold text-lg font-display">
              K
            </div>
            <span className="text-xl font-bold tracking-tight font-display">KerjaFlow</span>
          </div>
          <span className="text-xs text-slate-300 tabular-nums">
            {formatDateDisplay(todayISO())}
          </span>
        </div>

        <div className="relative z-10 max-w-lg space-y-6">
          <h1 className="text-4xl xl:text-5xl font-bold leading-tight tracking-tight text-balance">
            Manajemen SDM, Presensi Selfie &amp; Payroll Harian Terpadu.
          </h1>
          <p className="text-base text-slate-300 leading-relaxed">
            Satu sumber data real-time lintas perangkat antara panel Backoffice Management dan aplikasi Mobile PWA Employee Self Service (ESS).
          </p>

          <div className="grid grid-cols-3 gap-6 pt-6 border-t border-white/15">
            <div>
              <p className="text-2xl font-bold text-white tabular-nums">Real-Time</p>
              <p className="text-xs text-slate-400 mt-1">Sinkronisasi Multi-Device</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-white tabular-nums">Selfie</p>
              <p className="text-xs text-slate-400 mt-1">Verifikasi Clock-In &amp; Out</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-emerald-400 tabular-nums">Harian</p>
              <p className="text-xs text-slate-400 mt-1">Kalkulasi Payroll Otomatis</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 flex items-center justify-between text-xs text-slate-400">
          <span>KerjaFlow Enterprise HRM Suite</span>
          <span>Format Tanggal Global: DD-MMM-YYYY</span>
        </div>
      </div>

      {/* Right Switcher & Login Panel */}
      <div className="flex-1 flex flex-col justify-between p-5 sm:p-8 lg:p-12 xl:p-16">
        <div className="flex items-center justify-between lg:justify-end gap-4">
          <div className="flex lg:hidden items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-900 flex items-center justify-center text-emerald-400 font-bold font-display">
              K
            </div>
            <span className="text-lg font-bold text-slate-900 font-display">KerjaFlow</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-slate-500 tabular-nums hidden sm:inline">
              {formatDateDisplay(todayISO())}
            </span>
            <PWAInstallButton />
          </div>
        </div>

        <div className="w-full max-w-md mx-auto my-auto py-8">
          {/* Switch Tampilan Awal: Backoffice Management vs Mobile App Karyawan */}
          <div className="mb-7">
            <p className="text-xs font-medium text-slate-500 mb-2.5">
              Pilih Portal Akses
            </p>
            <div
              role="tablist"
              aria-label="Pilih portal login"
              className="grid grid-cols-2 gap-1.5 p-1.5 bg-slate-200/80 rounded-2xl"
            >
              <button
                type="button"
                role="tab"
                aria-selected={isBackoffice}
                onClick={() => {
                  onChangePortalMode('backoffice');
                  setLocalError('');
                  onClearError();
                }}
                className={`min-h-[44px] flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  isBackoffice
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Building2 className="w-4 h-4 shrink-0" />
                <span>Backoffice</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={!isBackoffice}
                onClick={() => {
                  onChangePortalMode('mobile');
                  setLocalError('');
                  onClearError();
                }}
                className={`min-h-[44px] flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs sm:text-sm font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  !isBackoffice
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Smartphone className="w-4 h-4 shrink-0" />
                <span>Mobile Karyawan</span>
              </button>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-sm">
            <div className="mb-6">
              <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 mb-1.5">
                {isBackoffice ? (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    <span>Panel Manajemen &amp; HRD</span>
                  </>
                ) : (
                  <>
                    <Smartphone className="w-4 h-4" />
                    <span>Employee Self Service (ESS)</span>
                  </>
                )}
              </div>
              <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                {isBackoffice ? 'Masuk Backoffice' : 'Masuk Aplikasi Karyawan'}
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                {isBackoffice
                  ? 'Kelola karyawan, jabatan, jadwal kerja, approval cuti, dan payroll harian.'
                  : 'Gunakan email dan password yang diatur oleh HRD di Backoffice Management.'}
              </p>
            </div>

            {combinedError && (
              <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 leading-relaxed space-y-2">
                <p>{combinedError}</p>
                {needsEmailProviderSetup && (
                  <a
                    href={`https://console.firebase.google.com/project/${getProjectId()}/authentication/providers`}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold underline text-red-800"
                  >
                    <span>Buka Firebase Authentication Providers</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            )}

            <form onSubmit={handleEmailLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Email {isBackoffice ? 'Admin' : 'Karyawan'}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={isBackoffice ? 'hrd@perusahaan.co.id' : 'nama@perusahaan.co.id'}
                    className="w-full pl-10 pr-4 py-3 text-sm rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-600 transition-colors"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan password"
                    className="w-full pl-10 pr-4 py-3 text-sm rounded-xl border border-slate-200 bg-slate-50/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/25 focus:border-emerald-600 transition-colors"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className={`w-full min-h-[48px] rounded-xl text-sm font-semibold text-white flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-60 ${
                  isBackoffice
                    ? 'bg-slate-900 hover:bg-slate-800'
                    : 'bg-emerald-600 hover:bg-emerald-700 shadow-sm shadow-emerald-600/20'
                }`}
              >
                <span>
                  {loading
                    ? 'Memverifikasi...'
                    : isBackoffice
                      ? 'Masuk ke Backoffice'
                      : 'Masuk ke Mobile ESS'}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>

            <div className="relative my-5">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-xs">
                <span className="bg-white px-3 text-slate-400">atau</span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={loading}
              className="w-full min-h-[46px] rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-sm font-semibold text-slate-700 flex items-center justify-center gap-2.5 transition-colors cursor-pointer disabled:opacity-60"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>
                {isBackoffice
                  ? 'Masuk Admin dengan Google'
                  : 'Masuk Karyawan dengan Google'}
              </span>
            </button>
          </div>
        </div>

        <p className="text-center text-xs text-slate-400">
          KerjaFlow HRM · Data tersinkronisasi real-time lintas perangkat
        </p>
      </div>
    </div>
  );
};
