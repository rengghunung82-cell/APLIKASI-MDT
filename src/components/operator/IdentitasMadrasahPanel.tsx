import React, { useEffect, useState } from 'react';
import { Building2, ImagePlus, Loader2, RefreshCw, Save, Trash2 } from 'lucide-react';
import { gasApi } from '../../api';
import type {
  IdentitasJenjangMap,
  IdentitasMarhalah,
  Jenjang,
  SchoolSettings,
  UserSession,
} from '../../types';
import {
  DEFAULT_LOGO_URL,
  extractSettings,
  parseIdentitasJenjang,
  processLogoFile,
  resolveLogoBeranda,
} from '../../utils/identitas';
import { AlertBanner, LoadingState } from '../UiFeedback';

export const IdentitasMadrasahPanel: React.FC<{
  user: UserSession;
  initialSettings: SchoolSettings;
  onSettingsSaved: (s: SchoolSettings) => void;
}> = ({ user, initialSettings, onSettingsSaved }) => {
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [activeMarhalah, setActiveMarhalah] = useState<Jenjang>('Ula');
  const [tahunAjaran, setTahunAjaran] = useState(initialSettings.Tahun_Ajaran || '2025/2026');
  const [semester, setSemester] = useState(initialSettings.Semester || 'Ganjil');
  const [logoBeranda, setLogoBeranda] = useState(() => {
    const resolved = resolveLogoBeranda(initialSettings);
    return resolved === DEFAULT_LOGO_URL ? '' : resolved;
  });
  const [logoUla, setLogoUla] = useState(initialSettings.Logo_Ula || '');
  const [logoWustho, setLogoWustho] = useState(initialSettings.Logo_Wustho || '');
  const [identitasMap, setIdentitasMap] = useState<IdentitasJenjangMap>(() =>
    parseIdentitasJenjang(initialSettings.Identitas_Jenjang)
  );

  const loadSettings = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await gasApi.getPengaturanSekolah();
      const s = extractSettings(res);
      setTahunAjaran(String(s.Tahun_Ajaran || '2025/2026'));
      setSemester(String(s.Semester || 'Ganjil'));
      const resolvedBeranda = resolveLogoBeranda(s);
      setLogoBeranda(resolvedBeranda === DEFAULT_LOGO_URL ? '' : resolvedBeranda);
      setLogoUla(String(s.Logo_Ula || ''));
      setLogoWustho(String(s.Logo_Wustho || ''));
      setIdentitasMap(parseIdentitasJenjang(s.Identitas_Jenjang));
      onSettingsSaved(s);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat pengaturan madrasah.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleLogoUpload = async (target: 'Beranda' | Jenjang, file?: File | null) => {
    if (!file) return;
    setError('');
    setSuccess('');
    try {
      const processed = await processLogoFile(file);
      if (processed.length >= 48000) {
        throw new Error('Hasil kompresi gambar masih melebihi 48.000 karakter.');
      }
      if (target === 'Beranda') {
        setLogoBeranda(processed.dataUrl);
      } else if (target === 'Ula') {
        setLogoUla(processed.dataUrl);
      } else {
        setLogoWustho(processed.dataUrl);
      }
      const label = target === 'Beranda' ? 'Halaman Awal' : `MDT. ${target}`;
      setSuccess(
        `Logo ${label} berhasil diproses (${processed.width}×${processed.height}px, ${processed.length.toLocaleString('id-ID')} karakter). Jangan lupa klik Simpan Pengaturan.`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses gambar logo.');
    }
  };

  const updateField = (field: keyof IdentitasMarhalah, value: string) => {
    setIdentitasMap((prev) => ({
      ...prev,
      [activeMarhalah]: {
        ...prev[activeMarhalah],
        [field]: value,
      },
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');

    try {
      if (
        logoBeranda.length >= 48000 ||
        logoUla.length >= 48000 ||
        logoWustho.length >= 48000
      ) {
        throw new Error('Ukuran base64 logo harus di bawah 48.000 karakter.');
      }

      const identitasPayload = {
        ...identitasMap,
        ...(logoBeranda ? { Logo_Beranda: logoBeranda } : {}),
      };

      const payload: Record<string, unknown> = {
        Tahun_Ajaran: tahunAjaran.trim(),
        Semester: semester.trim(),
        Logo_Beranda: logoBeranda,
        Logo_Ula: logoUla,
        Logo_Wustho: logoWustho,
        Identitas_Jenjang: JSON.stringify(identitasPayload),
      };

      const res = await gasApi.savePengaturanSekolah(user, payload);
      const updatedSettings: SchoolSettings = {
        ...initialSettings,
        ...payload,
      };
      onSettingsSaved(updatedSettings);
      setSuccess(
        res.message || 'Identitas Madrasah dan Logo berhasil disimpan serta disinkronkan ke Halaman Awal & Raport.'
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan Identitas Madrasah.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <LoadingState label="Memuat Identitas Madrasah..." />;
  }

  const current = identitasMap[activeMarhalah];
  const currentLogo = (activeMarhalah === 'Ula' ? logoUla : logoWustho) || DEFAULT_LOGO_URL;

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="overflow-hidden rounded-2xl border border-emerald-900/20 bg-gradient-to-r from-emerald-950 via-emerald-800 to-teal-900 px-5 py-5 text-white shadow-sm pesantren-pattern">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-amber-300">Pengaturan Lembaga & Kop Raport</p>
            <h2 className="mt-0.5 text-xl font-extrabold text-white sm:text-2xl">
              Identitas Madrasah
            </h2>
            <p className="mt-0.5 text-sm text-emerald-100/90">
              Atur kop surat, logo masing-masing marhalah (maks 180px), dan format tanda tangan
              raport. Huruf kapital mengikuti persis ketikan Anda.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadSettings}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/40 bg-emerald-950/50 px-3.5 py-2 text-sm font-semibold text-amber-200 hover:bg-emerald-900"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Muat Ulang</span>
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-300 px-4 py-2 text-sm font-bold text-emerald-950 shadow-sm hover:from-amber-300 hover:to-yellow-200 disabled:opacity-60"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              <span>Simpan Pengaturan</span>
            </button>
          </div>
        </div>
      </div>

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      {/* Periode Aktif + Dual Logo Upload */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-stone-200 bg-white p-5 space-y-4 lg:col-span-4">
          <h3 className="text-base font-bold text-stone-900">Periode Aktif Raport</h3>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Tahun Ajaran</label>
            <input
              type="text"
              value={tahunAjaran}
              onChange={(e) => setTahunAjaran(e.target.value)}
              placeholder="Contoh: 2025/2026"
              className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">Semester</label>
            <select
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none"
            >
              <option value="Ganjil">Ganjil</option>
              <option value="Genap">Genap</option>
            </select>
          </div>
        </div>

        {/* Logo Halaman Awal + Logo Ula & Wustho */}
        <div className="rounded-xl border border-stone-200 bg-white p-5 lg:col-span-8">
          <h3 className="text-base font-bold text-stone-900 mb-1">
            Unggah &amp; Ganti Logo Madrasah (Halaman Awal &amp; Raport)
          </h3>
          <p className="text-xs text-stone-500 mb-4">
            Saat belum diganti, sistem memakai logo bawaan sementara Darul Hikmah. Anda dapat
            menggantinya kapan saja (otomatis diperkecil maks 180px, &lt; 48.000 karakter).
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            {[
              {
                key: 'Beranda' as const,
                title: 'Logo Halaman Awal',
                val: logoBeranda,
                clear: () => setLogoBeranda(''),
              },
              {
                key: 'Ula' as const,
                title: 'Logo MDT. Ula',
                val: logoUla,
                clear: () => setLogoUla(''),
              },
              {
                key: 'Wustho' as const,
                title: 'Logo MDT. Wustho',
                val: logoWustho,
                clear: () => setLogoWustho(''),
              },
            ].map((item) => {
              const displaySrc = item.val || DEFAULT_LOGO_URL;
              return (
                <div
                  key={item.key}
                  className="flex flex-col justify-between rounded-xl border border-stone-200 bg-stone-50/70 p-4"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-stone-200 bg-white p-1">
                      {displaySrc ? (
                        <img
                          src={displaySrc}
                          alt={item.title}
                          referrerPolicy="no-referrer"
                          className="max-h-14 max-w-14 object-contain"
                        />
                      ) : (
                        <Building2 className="h-6 w-6 text-stone-300" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-stone-900">{item.title}</p>
                      <p className="text-xs text-stone-500 tabular-nums mt-0.5">
                        {item.val
                          ? `${item.val.length.toLocaleString('id-ID')} / 48.000 karakter`
                          : 'Logo bawaan sementara'}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex items-center gap-2">
                    <label className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-emerald-800 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-50">
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>{item.val ? 'Ganti' : 'Pilih Gambar'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="sr-only"
                        onChange={(e) => {
                          handleLogoUpload(item.key, e.target.files?.[0]);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    {item.val && (
                      <button
                        type="button"
                        onClick={item.clear}
                        className="inline-flex items-center justify-center rounded-lg border border-red-200 bg-white p-1.5 text-red-600 hover:bg-red-50"
                        title={`Kembalikan ke bawaan (${item.title})`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Editor per Marhalah */}
      <div className="rounded-xl border border-stone-200 bg-white overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 bg-stone-50 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <span className="text-sm font-semibold text-stone-700">Edit Identitas Marhalah:</span>
            <div className="inline-flex rounded-lg border border-stone-200 bg-white p-1">
              {(['Ula', 'Wustho'] as Jenjang[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setActiveMarhalah(m)}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-bold transition-colors ${
                    activeMarhalah === m
                      ? 'bg-emerald-800 text-white'
                      : 'text-stone-600 hover:text-stone-900'
                  }`}
                >
                  MDT. {m}
                </button>
              ))}
            </div>
          </div>
          <span className="text-xs text-stone-500">
            Tersimpan di Identitas_Jenjang · Sinkron otomatis ke cetak raport
          </span>
        </div>

        <div className="p-5 space-y-6">
          {/* Kop Fields */}
          <div>
            <h4 className="text-sm font-bold text-stone-900 mb-3">
              Susunan Kop Raport — MDT. {activeMarhalah}
            </h4>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  1. Yayasan
                </label>
                <input
                  type="text"
                  value={current.yayasan}
                  onChange={(e) => updateField('yayasan', e.target.value)}
                  placeholder="Contoh: YAYASAN DARUL HIKMAH"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  2. Judul Raport
                </label>
                <input
                  type="text"
                  value={current.judulRaport}
                  onChange={(e) => updateField('judulRaport', e.target.value)}
                  placeholder="Contoh: LAPORAN HASIL BELAJAR SANTRI (RAPORT)"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  3. Nama Madrasah (Marhalah {activeMarhalah})
                </label>
                <input
                  type="text"
                  value={current.namaMadrasah}
                  onChange={(e) => updateField('namaMadrasah', e.target.value)}
                  placeholder={`Contoh: MADRASAH DINIYYAH TAKMILIYYAH ${activeMarhalah.toUpperCase()} DARUL HIKMAH`}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  4. Desa & Kecamatan
                </label>
                <input
                  type="text"
                  value={current.desaKecamatan}
                  onChange={(e) => updateField('desaKecamatan', e.target.value)}
                  placeholder="Contoh: DESA SUKAMAJU KECAMATAN SUKARESMI"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  6. Alamat Lengkap (tampil lebih kecil di baris ke-6 kop)
                </label>
                <input
                  type="text"
                  value={current.alamat}
                  onChange={(e) => updateField('alamat', e.target.value)}
                  placeholder="Contoh: Jl. Pesantren No. 12, Kode Pos 40123, Telp. (022) ..."
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Signature & Pengesahan Fields */}
          <div className="border-t border-stone-100 pt-5">
            <h4 className="text-sm font-bold text-stone-900 mb-3">
              Tanggal, Tanda Tangan & Kepala Madrasah — MDT. {activeMarhalah}
            </h4>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Tempat</label>
                <input
                  type="text"
                  value={current.tempat}
                  onChange={(e) => updateField('tempat', e.target.value)}
                  placeholder="Contoh: Garut"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Tanggal Raport
                </label>
                <input
                  type="text"
                  value={current.tanggalRaport}
                  onChange={(e) => updateField('tanggalRaport', e.target.value)}
                  placeholder="Contoh: 20 Desember 2025"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Judul Kolom Orang Tua/Wali
                </label>
                <input
                  type="text"
                  value={current.judulOrtu}
                  onChange={(e) => updateField('judulOrtu', e.target.value)}
                  placeholder="Orang Tua/Wali,"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Judul Kolom Wali Kelas
                </label>
                <input
                  type="text"
                  value={current.judulWaliKelas}
                  onChange={(e) => updateField('judulWaliKelas', e.target.value)}
                  placeholder="Wali Kelas,"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Kata Pengesah
                </label>
                <input
                  type="text"
                  value={current.kataPengesah}
                  onChange={(e) => updateField('kataPengesah', e.target.value)}
                  placeholder="Mengetahui/Mengesahkan,"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Jabatan Kepala
                </label>
                <input
                  type="text"
                  value={current.jabatanKepala}
                  onChange={(e) => updateField('jabatanKepala', e.target.value)}
                  placeholder="Kepala Madrasah,"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Label NIP
                </label>
                <input
                  type="text"
                  value={current.labelNip}
                  onChange={(e) => updateField('labelNip', e.target.value)}
                  placeholder="NIP/NUPTK:"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Nama Kepala Madrasah
                </label>
                <input
                  type="text"
                  value={current.namaKepala}
                  onChange={(e) => updateField('namaKepala', e.target.value)}
                  placeholder="Nama lengkap & gelar"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  NIP Kepala Madrasah
                </label>
                <input
                  type="text"
                  value={current.nipKepala}
                  onChange={(e) => updateField('nipKepala', e.target.value)}
                  placeholder="NIP / NUPTK / -"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 focus:border-emerald-700 focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Live Kop Preview */}
          <div className="border-t border-stone-100 pt-5">
            <p className="text-xs font-semibold text-stone-500 mb-2">
              Pratinjau Kop Raport — MDT. {activeMarhalah} (persis ketikan operator)
            </p>
            <div className="rounded-lg border border-stone-300 bg-white p-4">
              <div className="flex items-center gap-4 border-b-[3px] border-double border-stone-900 pb-3">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center">
                  {currentLogo ? (
                    <img
                      src={currentLogo}
                      alt={`Pratinjau Logo ${activeMarhalah}`}
                      referrerPolicy="no-referrer"
                      className="max-h-16 max-w-16 object-contain"
                    />
                  ) : (
                    <div className="flex h-14 w-14 items-center justify-center rounded border border-dashed border-stone-300 text-[10px] text-stone-400">
                      Logo
                    </div>
                  )}
                </div>
                <div className="flex-1 text-center font-bold leading-snug text-stone-950">
                  {current.yayasan && <p className="text-xs">{current.yayasan}</p>}
                  {current.judulRaport && <p className="text-sm">{current.judulRaport}</p>}
                  {current.namaMadrasah && <p className="text-sm">{current.namaMadrasah}</p>}
                  {current.desaKecamatan && <p className="text-xs">{current.desaKecamatan}</p>}
                  <p className="text-xs">TAHUN AJARAN {tahunAjaran}</p>
                  {current.alamat && <p className="mt-0.5 text-[10px]">{current.alamat}</p>}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </form>
  );
};
