import { useCallback, useEffect, useState } from 'react';
import { ArrowLeftRight, LogOut, Menu, X } from 'lucide-react';
import { gasApi, setSessionExpiredHandler } from './api';
import { GuruMapelWorkspace } from './components/GuruMapelWorkspace';
import { LoginPage } from './components/LoginPage';
import { SantriWorkspace } from './components/SantriWorkspace';
import { WaliKelasWorkspace } from './components/WaliKelasWorkspace';
import {
  OPERATOR_MENUS,
  OperatorWorkspace,
  type OperatorMenu,
} from './components/operator/OperatorWorkspace';
import type { SchoolSettings, UserSession } from './types';
import { extractSettings, parseIdentitasJenjang } from './utils/identitas';

export default function App() {
  // User session kept strictly in memory (React state only, never localStorage)
  const [user, setUser] = useState<UserSession | null>(null);
  const [settings, setSettings] = useState<SchoolSettings>({});
  const [sessionExpiredMsg, setSessionExpiredMsg] = useState('');
  const [prefillIdUser, setPrefillIdUser] = useState('');
  const [roleSwitchNotice, setRoleSwitchNotice] = useState('');
  const [operatorMenu, setOperatorMenu] = useState<OperatorMenu>('beranda');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const handleSessionExpired = useCallback((msg: string) => {
    setUser(null);
    setMobileDrawerOpen(false);
    setSessionExpiredMsg(msg || 'Sesi berakhir. Silakan masuk kembali.');
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(handleSessionExpired);
    return () => setSessionExpiredHandler(null);
  }, [handleSessionExpired]);

  const refreshPublicSettings = useCallback(async (loadedOverride?: SchoolSettings) => {
    if (loadedOverride && Object.keys(loadedOverride).length > 0) {
      setSettings(loadedOverride);
      return;
    }
    try {
      const res = await gasApi.getPengaturanSekolah();
      const loaded = extractSettings(res);
      if (loaded && Object.keys(loaded).length > 0) {
        setSettings(loaded);
      } else {
        setSettings({});
      }
    } catch {
      // Ignore if backend requires auth before login
    }
  }, []);

  useEffect(() => {
    refreshPublicSettings();
  }, [refreshPublicSettings]);

  const handleLoginSuccess = (loggedInUser: UserSession, loadedSettings?: SchoolSettings) => {
    setUser(loggedInUser);
    if (loadedSettings) {
      setSettings(loadedSettings);
    }
    setSessionExpiredMsg('');
    setRoleSwitchNotice('');
    setPrefillIdUser(loggedInUser.idUser || '');
    setOperatorMenu('beranda');
    setMobileDrawerOpen(false);
  };

  const handleSwitchRole = () => {
    if (user?.idUser) {
      setPrefillIdUser(user.idUser);
    }
    setUser(null);
    setMobileDrawerOpen(false);
    setSessionExpiredMsg('');
    setRoleSwitchNotice(
      'Pilih jabatan lain (Operator, Wali Kelas, atau Guru Mapel) dan masukkan kata sandi jabatan tersebut.'
    );
  };

  const handleLogout = () => {
    setUser(null);
    setMobileDrawerOpen(false);
    setSessionExpiredMsg('');
    setRoleSwitchNotice('');
    setPrefillIdUser('');
  };

  if (!user) {
    return (
      <LoginPage
        settings={settings}
        initialIdUser={prefillIdUser}
        roleSwitchMessage={roleSwitchNotice}
        sessionExpiredMessage={sessionExpiredMsg}
        onClearSessionMessage={() => {
          setSessionExpiredMsg('');
          setRoleSwitchNotice('');
        }}
        onServerChanged={(nextSettings) => {
          setPrefillIdUser('');
          setSessionExpiredMsg('');
          setRoleSwitchNotice('');
          refreshPublicSettings(nextSettings);
        }}
        onLoginSuccess={handleLoginSuccess}
      />
    );
  }

  const isOperator = user.role === 'Operator';
  const activeYayasan =
    parseIdentitasJenjang(settings.Identitas_Jenjang).Ula.yayasan || 'Darul Hikmah';

  return (
    <div className="min-h-screen pesantren-canvas text-stone-900 flex flex-col">
      {/* Top Bar (Hidden when printing) */}
      <header className="no-print sticky top-0 z-30 border-b-2 border-amber-400/80 bg-gradient-to-r from-emerald-950 via-emerald-900 to-teal-900 text-white shadow-md">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            {isOperator && (
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-amber-300/30 bg-emerald-900/60 text-amber-200 hover:bg-emerald-800 lg:hidden"
                aria-label="Buka menu navigasi"
              >
                <Menu className="h-5 w-5" />
              </button>
            )}
            <span className="text-base font-extrabold tracking-tight text-white whitespace-nowrap shrink-0">
              RADIG-<span className="text-amber-300">MADITA</span>
            </span>
          </div>

          <div className="hidden md:flex items-center gap-2 text-xs text-emerald-100 truncate">
            <span className="font-bold text-white truncate">{user.namaLengkap}</span>
            <span aria-hidden="true" className="text-amber-300">·</span>
            <span className="font-semibold text-amber-200 whitespace-nowrap">{user.role}</span>
            {user.jenjang && (
              <>
                <span aria-hidden="true" className="text-amber-300">·</span>
                <span className="whitespace-nowrap">
                  MDT. {user.jenjang}
                  {user.kelasBinaan ? ` Kls ${user.kelasBinaan}` : ''}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {user.role !== 'Santri' && (
              <button
                type="button"
                onClick={handleSwitchRole}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-900/70 px-3 py-2 text-xs font-semibold text-emerald-100 hover:bg-emerald-800 transition-colors whitespace-nowrap"
                title="Masuk ke jabatan lain (Operator / Wali Kelas / Guru Mapel) dengan ID yang sama"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 text-amber-300" />
                <span className="hidden sm:inline">Ganti Jabatan</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/50 bg-emerald-950/60 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-400 hover:text-emerald-950 transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Keluar</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="mx-auto flex w-full max-w-[1440px] flex-1">
        {/* Desktop Sidebar for Operator */}
        {isOperator && (
          <aside className="no-print hidden lg:flex w-64 shrink-0 flex-col border-r border-emerald-900/20 bg-emerald-950 p-4 text-emerald-50">
            <div className="mb-5 rounded-xl border border-amber-400/30 bg-gradient-to-br from-emerald-900 to-emerald-950 p-4 text-white pesantren-pattern">
              <p className="text-xs font-semibold text-amber-300">Panel Operator</p>
              <p className="mt-0.5 text-sm font-bold truncate">{user.namaLengkap}</p>
              <p className="mt-1 text-[11px] text-emerald-200/85 truncate">
                {activeYayasan} · Ula &amp; Wustho
              </p>
            </div>

            <nav className="space-y-1 overflow-y-auto" aria-label="Menu Operator">
              {OPERATOR_MENUS.map((item, idx) => {
                const Icon = item.icon;
                const active = operatorMenu === item.id;
                const showGroup = idx === 0 || OPERATOR_MENUS[idx - 1].group !== item.group;
                return (
                  <div key={item.id}>
                    {showGroup && idx > 0 && (
                      <p className="px-3 pt-3 pb-1 text-[10px] font-bold tracking-wider uppercase text-amber-300/75">
                        {item.group}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => setOperatorMenu(item.id)}
                      className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm transition-all whitespace-nowrap ${
                        active
                          ? 'bg-gradient-to-r from-amber-400 to-yellow-300 text-emerald-950 font-bold shadow-sm'
                          : 'font-medium text-emerald-100/90 hover:bg-emerald-900/70 hover:text-white'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? 'text-emerald-950' : 'text-amber-300/80'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </button>
                  </div>
                );
              })}
            </nav>
          </aside>
        )}

        {/* Mobile Drawer for Operator */}
        {isOperator && mobileDrawerOpen && (
          <div className="no-print fixed inset-0 z-50 flex lg:hidden">
            <div
              className="fixed inset-0 bg-stone-950/60"
              onClick={() => setMobileDrawerOpen(false)}
            />
            <div className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-emerald-950 p-4 text-white shadow-2xl">
              <div className="flex items-center justify-between border-b border-emerald-800 pb-3">
                <span className="text-base font-extrabold text-white">
                  RADIG-<span className="text-amber-300">MADITA</span>
                </span>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="rounded-lg p-1.5 text-amber-200 hover:bg-emerald-900"
                  aria-label="Tutup menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              <div className="my-3 rounded-xl border border-amber-400/30 bg-emerald-900/70 p-3 text-white pesantren-pattern">
                <p className="text-[11px] font-semibold text-amber-300">Operator Madrasah</p>
                <p className="text-sm font-bold truncate">{user.namaLengkap}</p>
              </div>

              <nav className="space-y-1 overflow-y-auto">
                {OPERATOR_MENUS.map((item, idx) => {
                  const Icon = item.icon;
                  const active = operatorMenu === item.id;
                  const showGroup = idx === 0 || OPERATOR_MENUS[idx - 1].group !== item.group;
                  return (
                    <div key={item.id}>
                      {showGroup && idx > 0 && (
                        <p className="px-3 pt-2.5 pb-1 text-[10px] font-bold tracking-wider uppercase text-amber-300/75">
                          {item.group}
                        </p>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setOperatorMenu(item.id);
                          setMobileDrawerOpen(false);
                        }}
                        className={`flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm ${
                          active
                            ? 'bg-gradient-to-r from-amber-400 to-yellow-300 text-emerald-950 font-bold'
                            : 'font-medium text-emerald-100 hover:bg-emerald-900'
                        }`}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </button>
                    </div>
                  );
                })}
              </nav>
            </div>
          </div>
        )}

        {/* Viewport Content */}
        <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
          {/* Mobile Compact User Strip */}
          <div className="no-print mb-4 flex items-center justify-between rounded-xl border border-emerald-200 bg-white px-4 py-2.5 text-xs shadow-xs md:hidden">
            <span className="font-bold text-emerald-950 truncate">{user.namaLengkap}</span>
            <span className="font-semibold text-amber-700 shrink-0">
              {user.role}
              {user.jenjang ? ` · ${user.jenjang}` : ''}
              {user.kelasBinaan ? ` Kls ${user.kelasBinaan}` : ''}
            </span>
          </div>

          {user.role === 'Guru Mapel' && <GuruMapelWorkspace user={user} />}

          {user.role === 'Wali Kelas' && (
            <WaliKelasWorkspace
              user={user}
              settings={settings}
              onSettingsLoaded={setSettings}
            />
          )}

          {user.role === 'Operator' && (
            <OperatorWorkspace
              user={user}
              activeMenu={operatorMenu}
              onNavigateMenu={setOperatorMenu}
              settings={settings}
              onSettingsUpdated={setSettings}
            />
          )}

          {user.role === 'Santri' && (
            <SantriWorkspace
              user={user}
              settings={settings}
              onSettingsLoaded={setSettings}
            />
          )}
        </main>
      </div>
    </div>
  );
}
