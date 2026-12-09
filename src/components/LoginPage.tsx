import React, { useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  Copy,
  Database,
  Eye,
  EyeOff,
  GraduationCap,
  Link2,
  Loader2,
  LogIn,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import {
  DEFAULT_API_URL,
  buildMadrasahShareUrl,
  gasApi,
  getActiveApiUrl,
  isValidGasWebAppUrl,
  setActiveApiUrl,
} from '../api';
import type { SchoolSettings, UserRole, UserSession } from '../types';
import { extractSettings, parseIdentitasJenjang, resolveLogoBeranda } from '../utils/identitas';
import { SantriPutraGroupSvg, SantriPutriGroupSvg } from './SantriIllustrations';
import { AlertBanner } from './UiFeedback';

const ROLES: Array<{
  value: UserRole;
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
  iconBg: string;
}> = [
  {
    value: 'Operator',
    label: 'Operator',
    hint: 'Kelola santri, mapel, akun & identitas',
    icon: ShieldCheck,
    iconBg: 'bg-amber-100 text-amber-800',
  },
  {
    value: 'Wali Kelas',
    label: 'Wali Kelas',
    hint: 'Verifikasi nilai, catatan & raport',
    icon: Award,
    iconBg: 'bg-emerald-100 text-emerald-800',
  },
  {
    value: 'Guru Mapel',
    label: 'Guru Mapel',
    hint: 'Input nilai formatif & sumatif',
    icon: BookOpen,
    iconBg: 'bg-teal-100 text-teal-800',
  },
  {
    value: 'Santri',
    label: 'Santri',
    hint: 'Lihat dan cetak raport pribadi',
    icon: GraduationCap,
    iconBg: 'bg-yellow-100 text-amber-900',
  },
];

export const LoginPage: React.FC<{
  settings?: SchoolSettings;
  initialIdUser?: string;
  roleSwitchMessage?: string;
  sessionExpiredMessage?: string;
  onClearSessionMessage?: () => void;
  onServerChanged?: (nextSettings?: SchoolSettings) => void;
  onLoginSuccess: (user: UserSession, settings?: SchoolSettings) => void;
}> = ({
  settings,
  initialIdUser = '',
  roleSwitchMessage,
  sessionExpiredMessage,
  onClearSessionMessage,
  onServerChanged,
  onLoginSuccess,
}) => {
  const [selectedRole, setSelectedRole] = useState<UserRole>('Guru Mapel');
  const [idUser, setIdUser] = useState(initialIdUser);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [logoError, setLogoError] = useState(false);

  // Multi-madrasah Spreadsheet connector state
  const [serverPanelOpen, setServerPanelOpen] = useState(false);
  const [currentApiUrl, setCurrentApiUrl] = useState(() => getActiveApiUrl());
  const [customApiInput, setCustomApiInput] = useState(() =>
    getActiveApiUrl() !== DEFAULT_API_URL ? getActiveApiUrl() : ''
  );
  const [connectingServer, setConnectingServer] = useState(false);
  const [serverMsg, setServerMsg] = useState('');
  const [serverError, setServerError] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const frontLogoUrl = resolveLogoBeranda(settings);
  const isCustomServer = currentApiUrl !== DEFAULT_API_URL;
  const connectedYayasan =
    parseIdentitasJenjang(settings?.Identitas_Jenjang).Ula.yayasan || 'Darul Hikmah';
  const shareableMadrasahUrl = buildMadrasahShareUrl(currentApiUrl);

  const handleConnectServer = async (targetUrl?: string) => {
    setServerError('');
    setServerMsg('');
    const candidate = (targetUrl !== undefined ? targetUrl : customApiInput).trim();

    if (candidate && !isValidGasWebAppUrl(candidate)) {
      setServerError(
        'Link tidak valid. Pastikan salinan URL Apps Script berawalan https://script.google.com/... dan berakhiran /exec.'
      );
      return;
    }

    setConnectingServer(true);
    try {
      const nextActive = setActiveApiUrl(candidate || null);
      const res = await gasApi.getPengaturanSekolah();
      const loaded = extractSettings(res);
      setCurrentApiUrl(nextActive);
      setLogoError(false);
      if (onServerChanged) {
        onServerChanged(loaded);
      }
      setServerMsg(
        nextActive === DEFAULT_API_URL
          ? 'Berhasil kembali ke server Spreadsheet bawaan.'
          : 'Berhasil tersambung ke Spreadsheet madrasah Anda! Salin link khusus di bawah untuk dibagikan ke guru & santri.'
      );
      if (!candidate) {
        setCustomApiInput('');
      }
    } catch (err) {
      // Revert if test failed
      setActiveApiUrl(currentApiUrl);
      setServerError(
        err instanceof Error
          ? err.message
          : 'Gagal terhubung ke Spreadsheet tersebut. Pastikan sudah di-deploy dengan akses "Siapa saja (Anyone)".'
      );
    } finally {
      setConnectingServer(false);
    }
  };

  const handleCopyShareLink = async () => {
    if (!shareableMadrasahUrl) return;
    try {
      await navigator.clipboard.writeText(shareableMadrasahUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2500);
    } catch {
      setServerMsg(`Salin link berikut: ${shareableMadrasahUrl}`);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (onClearSessionMessage) onClearSessionMessage();

    const cleanId = idUser.trim();
    if (!cleanId) {
      setError(
        selectedRole === 'Santri'
          ? 'Mohon masukkan NISN atau NIK Santri Anda (angka saja).'
          : 'Mohon masukkan ID Pengguna / NIK Anda (angka saja).'
      );
      return;
    }
    if (!/^\d+$/.test(cleanId)) {
      setError('ID Pengguna harus berupa angka saja (seperti nomor NIK/NISN).');
      return;
    }
    if (!password) {
      setError('Mohon masukkan kata sandi untuk jabatan ini.');
      return;
    }

    setLoading(true);
    try {
      const res = await gasApi.loginUser({
        idUser: cleanId,
        password,
        expectedRole: selectedRole,
      });

      if (!res.user) {
        throw new Error(res.message || 'Data pengguna tidak ditemukan dari server.');
      }

      const loadedSettings = extractSettings(res.settings);
      onLoginSuccess(res.user, loadedSettings);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-950 via-[#074534] to-[#06362B] flex flex-col justify-between pesantren-pattern">
      {/* Gleaming Gold Top Ribbon */}
      <div className="h-2 w-full bg-gradient-to-r from-amber-500 via-yellow-300 to-amber-500" />

      <main className="mx-auto flex w-full max-w-6xl flex-1 items-center px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid w-full grid-cols-1 items-stretch gap-7 lg:grid-cols-12">
          {/* Left Hero / Halaman Awal dengan Logo Madrasah yang bisa diganti di Pengaturan */}
          <section className="relative flex flex-col justify-between overflow-hidden rounded-2xl border border-amber-400/35 bg-gradient-to-br from-emerald-900/90 via-emerald-800/85 to-teal-900/90 p-6 text-white shadow-2xl sm:p-10 lg:col-span-7">
            {/* Decorative golden corner filigree */}
            <div className="pointer-events-none absolute -right-14 -top-14 h-48 w-48 rounded-full bg-amber-400/15 blur-2xl" />
            <div className="pointer-events-none absolute -left-14 -bottom-14 h-48 w-48 rounded-full bg-emerald-400/15 blur-2xl" />

            <div className="relative space-y-4 text-center lg:text-left">
              <div className="flex flex-col items-center gap-4 lg:flex-row lg:items-center">
                {!logoError && (
                  <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-2xl border-2 border-amber-300/60 bg-white/95 p-1.5 shadow-lg sm:h-24 sm:w-24">
                    <img
                      src={frontLogoUrl}
                      alt="Logo Yayasan Darul Hikmah"
                      referrerPolicy="no-referrer"
                      onError={() => setLogoError(true)}
                      className="h-full w-full object-contain"
                    />
                  </div>
                )}

                {/* Basmalah Arab */}
                <div className="inline-block rounded-xl border border-amber-300/30 bg-emerald-950/50 px-5 py-2">
                  <p
                    dir="rtl"
                    lang="ar"
                    className="font-arabic text-2xl leading-relaxed text-amber-300 sm:text-3xl"
                  >
                    بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
                  </p>
                </div>
              </div>

              {/* Big Title & Subtitle */}
              <div className="space-y-1.5">
                <h1 className="text-4xl font-extrabold tracking-tight text-white sm:text-5xl text-balance drop-shadow-sm">
                  RADIG-<span className="text-amber-300">MADITA</span>
                </h1>
                <p className="text-sm font-bold tracking-wide text-amber-200 sm:text-base">
                  RAPORT DIGITAL MADRASAH DINIYYAH TAKMILIYYAH
                </p>
              </div>

              {/* Tagline */}
              <div className="pt-1">
                <p className="text-xl font-semibold italic text-emerald-50">
                  “Menanam adab, memanen ilmu”
                </p>
              </div>
            </div>

            {/* Gerombolan Animasi Santri Terpisah (Putra & Putri tidak digabung) & Kata-kata Mutiara di Bawahnya */}
            <div className="relative mt-6 space-y-3.5 pt-2">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="flex flex-col items-center rounded-2xl border border-emerald-400/30 bg-emerald-950/40 p-2.5">
                  <SantriPutraGroupSvg className="w-full" />
                  <span className="mt-1.5 text-xs font-bold text-amber-200">
                    Rombongan Santri Putra
                  </span>
                </div>

                <div className="flex flex-col items-center rounded-2xl border border-amber-300/30 bg-emerald-950/40 p-2.5">
                  <SantriPutriGroupSvg className="w-full" />
                  <span className="mt-1.5 text-xs font-bold text-amber-200">
                    Rombongan Santri Putri
                  </span>
                </div>
              </div>

              <div className="w-full space-y-2 rounded-2xl border border-amber-300/25 bg-emerald-950/45 px-4 py-3 text-center">
                <p className="text-xs sm:text-sm italic leading-relaxed text-emerald-50">
                  “Ilmu tanpa amal itu gila; amal tanpa ilmu itu sia-sia.”{' '}
                  <span className="not-italic font-bold text-amber-300">— Imam Al-Ghazali</span>
                </p>
                <div className="mx-auto h-px w-24 bg-amber-300/25" />
                <p className="text-xs sm:text-sm italic leading-relaxed text-emerald-50">
                  “Ilmu itu cahaya, bukan sekadar riwayat.”{' '}
                  <span className="not-italic font-bold text-amber-300">— Imam Malik</span>
                </p>
              </div>
            </div>
          </section>

          {/* Right Login Form Panel */}
          <section className="flex flex-col justify-center overflow-hidden rounded-2xl border border-amber-300/50 bg-[#FFFDF8] shadow-2xl lg:col-span-5">
            <div className="h-2 w-full bg-gradient-to-r from-emerald-700 via-amber-400 to-emerald-700" />
            <div className="p-6 sm:p-8">
              <div className="mb-6">
                <h2 className="text-2xl font-extrabold text-emerald-950">Masuk ke Portal</h2>
                <p className="mt-1 text-sm text-stone-600">
                  Pilih peran Anda lalu masukkan akun yang terdaftar di madrasah.
                </p>
              </div>

              {(sessionExpiredMessage || roleSwitchMessage || error) && (
                <div className="mb-5 space-y-2">
                  {sessionExpiredMessage && (
                    <AlertBanner
                      type="warning"
                      message={sessionExpiredMessage}
                      onDismiss={onClearSessionMessage}
                    />
                  )}
                  {roleSwitchMessage && !sessionExpiredMessage && (
                    <AlertBanner
                      type="info"
                      message={roleSwitchMessage}
                      onDismiss={onClearSessionMessage}
                    />
                  )}
                  {error && (
                    <AlertBanner type="error" message={error} onDismiss={() => setError('')} />
                  )}
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-5">
                {/* Role selector */}
                <div>
                  <label className="block text-sm font-bold text-emerald-950 mb-2">
                    Masuk Sebagai Jabatan
                  </label>
                  <div className="grid grid-cols-2 gap-2.5">
                    {ROLES.map((r) => {
                      const active = selectedRole === r.value;
                      const Icon = r.icon;
                      return (
                        <button
                          key={r.value}
                          type="button"
                          onClick={() => {
                            setSelectedRole(r.value);
                            setError('');
                          }}
                          className={`flex flex-col items-start rounded-xl border px-3.5 py-2.5 text-left transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 ${
                            active
                              ? 'border-emerald-800 bg-gradient-to-br from-emerald-800 to-emerald-900 text-white shadow-md ring-2 ring-amber-400/70'
                              : 'border-stone-200 bg-white text-stone-800 hover:border-emerald-300 hover:bg-emerald-50/50'
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className={`inline-flex h-6 w-6 items-center justify-center rounded-md ${
                                active ? 'bg-amber-400 text-emerald-950' : r.iconBg
                              }`}
                            >
                              <Icon className="h-3.5 w-3.5" />
                            </span>
                            <span className="text-sm font-bold whitespace-nowrap">{r.label}</span>
                          </div>
                          <span
                            className={`mt-1 text-[11px] leading-snug line-clamp-2 ${
                              active ? 'text-emerald-100' : 'text-stone-500'
                            }`}
                          >
                            {r.hint}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-2 text-[11px] leading-snug text-stone-500">
                    Cukup satu ID angka (seperti NIK) untuk semua jabatan Anda; yang membedakan
                    jabatan Operator, Wali Kelas, atau Guru Mapel adalah kata sandinya.
                  </p>
                </div>

                {/* ID User (Angka / NIK saja) */}
                <div>
                  <label
                    htmlFor="login-id"
                    className="block text-sm font-bold text-emerald-950 mb-1.5"
                  >
                    {selectedRole === 'Santri'
                      ? 'NISN / NIK Santri (Angka)'
                      : 'ID Pengguna / NIK (Angka)'}
                  </label>
                  <input
                    id="login-id"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="username"
                    value={idUser}
                    onChange={(e) => setIdUser(e.target.value.replace(/\D/g, ''))}
                    placeholder={
                      selectedRole === 'Santri'
                        ? 'Masukkan angka NISN / NIK santri'
                        : 'Masukkan angka NIK / ID pengguna'
                    }
                    className="w-full rounded-xl border border-stone-300 bg-white px-4 py-2.5 font-mono text-sm tabular-nums text-stone-900 placeholder:font-sans placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                  />
                </div>

                {/* Password */}
                <div>
                  <label
                    htmlFor="login-password"
                    className="block text-sm font-bold text-emerald-950 mb-1.5"
                  >
                    Kata Sandi
                  </label>
                  <div className="relative">
                    <input
                      id="login-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Masukkan kata sandi"
                      className="w-full rounded-xl border border-stone-300 bg-white px-4 py-2.5 pr-11 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none focus:ring-2 focus:ring-emerald-700/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-800"
                      aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Lihat kata sandi'}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-emerald-800 via-emerald-700 to-teal-800 px-4 py-3 text-sm font-bold text-white shadow-md transition-all hover:from-emerald-900 hover:to-teal-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin text-amber-300" />
                      <span>Memeriksa Akun...</span>
                    </>
                  ) : (
                    <>
                      <LogIn className="h-4 w-4 text-amber-300" />
                      <span>Masuk sebagai {selectedRole}</span>
                    </>
                  )}
                </button>
              </form>

              {/* Multi-Madrasah Spreadsheet Connector */}
              <div className="mt-5 border-t border-stone-200 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs text-stone-600">
                    <Database className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
                    <span className="font-medium">
                      {isCustomServer
                        ? 'Terhubung ke Spreadsheet Madrasah Khusus'
                        : `Server Aktif: ${connectedYayasan}`}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setServerPanelOpen((prev) => !prev);
                      setServerError('');
                    }}
                    className="text-xs font-bold text-emerald-800 hover:underline"
                  >
                    {serverPanelOpen ? 'Tutup Pengaturan Server' : 'Pakai Spreadsheet Madrasah Lain'}
                  </button>
                </div>

                {serverPanelOpen && (
                  <div className="mt-3 space-y-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 text-xs">
                    <p className="leading-relaxed text-stone-700">
                      Untuk madrasah lain yang sudah menyalin Spreadsheet &amp; memasang{' '}
                      <strong>Code.gs</strong>, tempel URL Web App Apps Script (<code>/exec</code>)
                      milik madrasah Anda di bawah ini agar data terpisah sendiri.
                    </p>

                    {serverError && (
                      <AlertBanner
                        type="error"
                        message={serverError}
                        onDismiss={() => setServerError('')}
                      />
                    )}
                    {serverMsg && (
                      <AlertBanner
                        type="success"
                        message={serverMsg}
                        onDismiss={() => setServerMsg('')}
                      />
                    )}

                    <div className="space-y-2">
                      <input
                        type="url"
                        value={customApiInput}
                        onChange={(e) => setCustomApiInput(e.target.value)}
                        placeholder="https://script.google.com/macros/s/.../exec"
                        className="w-full rounded-lg border border-emerald-300 bg-white px-3 py-2 font-mono text-[11px] text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={connectingServer || !customApiInput.trim()}
                          onClick={() => handleConnectServer()}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-900 disabled:opacity-50"
                        >
                          {connectingServer ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Link2 className="h-3.5 w-3.5" />
                          )}
                          <span>Sambungkan &amp; Uji</span>
                        </button>

                        {isCustomServer && (
                          <button
                            type="button"
                            disabled={connectingServer}
                            onClick={() => handleConnectServer('')}
                            className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100"
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            <span>Kembali ke Bawaan</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {isCustomServer && shareableMadrasahUrl && (
                      <div className="rounded-lg border border-amber-300 bg-amber-50/80 p-2.5 space-y-1.5">
                        <p className="font-bold text-emerald-950">
                          Link Khusus untuk Guru &amp; Santri Madrasah Ini:
                        </p>
                        <p className="break-all font-mono text-[10px] text-stone-700 select-all">
                          {shareableMadrasahUrl}
                        </p>
                        <button
                          type="button"
                          onClick={handleCopyShareLink}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-emerald-950 hover:bg-amber-300"
                        >
                          {copiedLink ? (
                            <>
                              <Check className="h-3.5 w-3.5" />
                              <span>Link Tersalin!</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3.5 w-3.5" />
                              <span>Salin Link Khusus Madrasah</span>
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      </main>

      <footer className="py-4 text-center text-xs text-amber-100/80">
        RADIG-MADITA · Raport Digital Madrasah Diniyyah Takmiliyyah · {connectedYayasan}
      </footer>
    </div>
  );
};
