import React, { useCallback, useEffect, useState } from 'react';
import {
  Award,
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Loader2,
  Lock,
  Printer,
  RefreshCw,
  Save,
} from 'lucide-react';
import { gasApi } from '../api';
import type { SchoolSettings, UserSession } from '../types';
import { getKelasOptions, pickField } from '../utils/identitas';
import { CetakRaportPage } from './CetakRaportPage';
import { AlertBanner, ConfirmModal, LoadingState } from './UiFeedback';

type WaliTab = 'verifikasi' | 'catatan' | 'peringkat' | 'raport';

interface CatatanEditRow {
  NISN: string;
  Nama_Siswa: string;
  Sakit: string;
  Izin: string;
  Alpha: string;
  Catatan_Wali: string;
  Status_Final: boolean;
}

export const WaliKelasWorkspace: React.FC<{
  user: UserSession;
  settings: SchoolSettings;
  onSettingsLoaded: (s: SchoolSettings) => void;
}> = ({ user, settings, onSettingsLoaded }) => {
  const [jenjang, setJenjang] = useState(user.jenjang || 'Ula');
  const [kelas, setKelas] = useState(user.kelasBinaan || '1');
  const [activeTab, setActiveTab] = useState<WaliTab>('verifikasi');

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [monitoringRows, setMonitoringRows] = useState<Array<Record<string, unknown>>>([]);
  const [monitoringMapels, setMonitoringMapels] = useState<string[]>([]);
  const [catatanRows, setCatatanRows] = useState<CatatanEditRow[]>([]);
  const [rekapRows, setRekapRows] = useState<Array<Record<string, unknown>>>([]);

  const [confirmFinalizeOpen, setConfirmFinalizeOpen] = useState(false);

  // Raport Preview State
  const [selectedNisn, setSelectedNisn] = useState('');

  const loadMonitoringAndNotes = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [monRes, rekapRes] = await Promise.all([
        gasApi.getMonitoringWaliKelas(user, { jenjang, kelas }),
        gasApi.getRekapDanPeringkat(user, { jenjang, kelas }).catch(() => null),
      ]);

      const rawMon = Array.isArray(monRes.data)
        ? monRes.data
        : Array.isArray((monRes as Record<string, unknown>).monitoring)
          ? ((monRes as Record<string, unknown>).monitoring as Array<Record<string, unknown>>)
          : Array.isArray((monRes as Record<string, unknown>).siswa)
            ? ((monRes as Record<string, unknown>).siswa as Array<Record<string, unknown>>)
            : [];

      const mapelsFromApi = Array.isArray((monRes as Record<string, unknown>).mapels)
        ? ((monRes as Record<string, unknown>).mapels as Array<unknown>).map((m) =>
            typeof m === 'string'
              ? m
              : String(pickField(m as Record<string, unknown>, ['Nama_Mapel', 'Kode_Mapel', 'nama'], ''))
          )
        : [];

      setMonitoringRows(rawMon);
      setMonitoringMapels(mapelsFromApi.filter(Boolean));

      // Build editable catatan rows from monitoring rows (or fallback to getSiswa)
      let sourceForStudents = rawMon;
      if (sourceForStudents.length === 0) {
        const siswaRes = await gasApi.getSiswa(user, { jenjang, kelas });
        sourceForStudents = Array.isArray(siswaRes.data) ? siswaRes.data : [];
      }

      const mappedNotes: CatatanEditRow[] = sourceForStudents.map((item: Record<string, unknown>) => {
        const finalRaw = pickField<unknown>(
          item,
          ['Status_Final', 'statusFinal', 'Final', 'isFinal', 'locked'],
          false
        );
        const isFinal =
          finalRaw === true ||
          String(finalRaw).toLowerCase() === 'true' ||
          String(finalRaw).toLowerCase() === 'final' ||
          String(finalRaw).toLowerCase() === 'terkunci';

        return {
          NISN: String(pickField(item, ['NISN', 'nisn'], '')),
          Nama_Siswa: String(pickField(item, ['Nama_Siswa', 'namaSiswa', 'Nama'], '')),
          Sakit: String(pickField(item, ['Sakit', 'sakit'], 0)),
          Izin: String(pickField(item, ['Izin', 'izin'], 0)),
          Alpha: String(pickField(item, ['Alpha', 'alpha', 'Alpa'], 0)),
          Catatan_Wali: String(pickField(item, ['Catatan_Wali', 'catatanWali', 'catatan'], '')),
          Status_Final: isFinal,
        };
      });
      setCatatanRows(mappedNotes);

      if (mappedNotes.length > 0 && !selectedNisn) {
        setSelectedNisn(mappedNotes[0].NISN);
      }

      if (rekapRes) {
        const rawRekap = Array.isArray(rekapRes.data)
          ? rekapRes.data
          : Array.isArray((rekapRes as Record<string, unknown>).rekap)
            ? ((rekapRes as Record<string, unknown>).rekap as Array<Record<string, unknown>>)
            : Array.isArray((rekapRes as Record<string, unknown>).peringkat)
              ? ((rekapRes as Record<string, unknown>).peringkat as Array<Record<string, unknown>>)
              : [];
        setRekapRows(rawRekap);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data kelas binaan.');
    } finally {
      setLoading(false);
    }
  }, [user, jenjang, kelas, selectedNisn]);

  useEffect(() => {
    loadMonitoringAndNotes();
  }, [loadMonitoringAndNotes]);

  const handleNoteChange = (
    nisn: string,
    field: 'Sakit' | 'Izin' | 'Alpha' | 'Catatan_Wali',
    val: string
  ) => {
    setCatatanRows((prev) =>
      prev.map((row) => (row.NISN === nisn ? { ...row, [field]: val } : row))
    );
  };

  const handleSaveCatatan = async (lockFinal: boolean) => {
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const items = catatanRows.map((row) => ({
        NISN: row.NISN,
        Nama_Siswa: row.Nama_Siswa,
        Sakit: Math.max(0, Number(row.Sakit) || 0),
        Izin: Math.max(0, Number(row.Izin) || 0),
        Alpha: Math.max(0, Number(row.Alpha) || 0),
        Catatan_Wali: row.Catatan_Wali.trim(),
      }));

      const res = await gasApi.saveCatatanDanFinalisasi(user, {
        jenjang,
        kelas,
        items,
        lockFinal,
      });

      setSuccess(
        res.message ||
          (lockFinal
            ? 'Catatan wali dan raport kelas berhasil difinalisasi.'
            : 'Draft absensi dan catatan wali berhasil disimpan.')
      );
      setConfirmFinalizeOpen(false);
      await loadMonitoringAndNotes();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan catatan wali kelas.');
    } finally {
      setSaving(false);
    }
  };

  const openStudentRaport = (nisn: string) => {
    if (!nisn) return;
    setSelectedNisn(nisn);
    setActiveTab('raport');
  };

  const tabs: Array<{ id: WaliTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'verifikasi', label: '1. Verifikasi Nilai', icon: ClipboardCheck },
    { id: 'catatan', label: '2. Absensi & Catatan Wali', icon: FileText },
    { id: 'peringkat', label: '3. Rekap & Peringkat', icon: Award },
    { id: 'raport', label: '4. Cetak Raport', icon: Printer },
  ];

  const isLocked = catatanRows.some((r) => r.Status_Final);

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="no-print overflow-hidden rounded-2xl border border-emerald-900/20 bg-white shadow-sm">
        <div className="bg-gradient-to-r from-emerald-950 via-emerald-800 to-teal-900 px-5 py-5 text-white pesantren-pattern">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-amber-300">
                <span>Wali Kelas</span>
                <span aria-hidden="true">·</span>
                <span>MDT. {jenjang}</span>
                <span aria-hidden="true">·</span>
                <span>Kelas {kelas}</span>
                {isLocked && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-emerald-200">Status: Terfinalisasi</span>
                  </>
                )}
              </div>
              <h2 className="mt-0.5 text-xl font-extrabold text-white sm:text-2xl">
                Pengelolaan Kelas Binaan
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {!user.kelasBinaan && (
                <>
                  <select
                    value={jenjang}
                    onChange={(e) => {
                      const nextJ = e.target.value;
                      setJenjang(nextJ);
                      setKelas(getKelasOptions(nextJ)[0]);
                    }}
                    className="rounded-lg border border-amber-300/40 bg-emerald-950/60 px-3 py-2 text-sm font-semibold text-white"
                  >
                    <option value="Ula">MDT. Ula</option>
                    <option value="Wustho">MDT. Wustho</option>
                  </select>
                  <select
                    value={kelas}
                    onChange={(e) => setKelas(e.target.value)}
                    className="rounded-lg border border-amber-300/40 bg-emerald-950/60 px-3 py-2 text-sm font-semibold text-white"
                  >
                    {getKelasOptions(jenjang).map((k) => (
                      <option key={k} value={k}>
                        Kelas {k}
                      </option>
                    ))}
                  </select>
                </>
              )}

              <button
                type="button"
                onClick={loadMonitoringAndNotes}
                disabled={loading}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/40 bg-emerald-950/50 px-3.5 py-2 text-sm font-semibold text-amber-200 hover:bg-emerald-900 disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
                <span>Muat Ulang</span>
              </button>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 bg-emerald-50/50 px-5 py-3.5">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-bold transition-all whitespace-nowrap ${
                  active
                    ? 'bg-gradient-to-r from-emerald-800 to-emerald-700 text-amber-200 shadow-sm ring-1 ring-amber-400/50'
                    : 'bg-white text-emerald-950 border border-emerald-200/80 hover:bg-emerald-50'
                }`}
              >
                <Icon className={`h-4 w-4 ${active ? 'text-amber-300' : 'text-emerald-700'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} className="no-print" />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} className="no-print" />}

      {loading && activeTab !== 'raport' ? (
        <LoadingState label="Memuat data santri dan nilai kelas..." />
      ) : (
        <>
          {/* TAB 1: VERIFIKASI NILAI */}
          {activeTab === 'verifikasi' && (
            <section className="overflow-hidden rounded-xl border border-stone-200 bg-white">
              <div className="border-b border-stone-200 px-5 py-4">
                <h3 className="text-base font-bold text-stone-900">
                  Verifikasi Kelengkapan Nilai Mata Pelajaran
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  Pastikan seluruh mata pelajaran telah diisi oleh guru pengampu sebelum
                  melakukan finalisasi raport.
                </p>
              </div>

              {monitoringRows.length === 0 ? (
                <div className="p-8 text-center text-sm text-stone-500">
                  Belum ada data monitoring nilai untuk kelas ini.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-emerald-900 text-xs font-semibold text-amber-100">
                      <tr>
                        <th className="w-12 px-4 py-3 text-center">No</th>
                        <th className="px-4 py-3">NISN</th>
                        <th className="px-4 py-3">Nama Santri</th>
                        {monitoringMapels.length > 0 ? (
                          monitoringMapels.map((m) => (
                            <th key={m} className="px-3 py-3 text-center whitespace-nowrap">
                              {m}
                            </th>
                          ))
                        ) : (
                          <>
                            <th className="px-4 py-3 text-center">Kelengkapan</th>
                            <th className="px-4 py-3 text-center">Rata-Rata</th>
                          </>
                        )}
                        <th className="px-4 py-3 text-center">Status</th>
                        <th className="px-4 py-3 text-right">Raport</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {monitoringRows.map((row, idx) => {
                        const nisn = String(pickField(row, ['NISN', 'nisn'], ''));
                        const nama = String(pickField(row, ['Nama_Siswa', 'namaSiswa', 'Nama'], '-'));
                        const nilaiMap = (row.nilai || row.scores || {}) as Record<string, unknown>;
                        const filled = pickField<string | number>(
                          row,
                          ['Mapel_Terisi', 'terisi', 'jumlahMapelTerisi'],
                          '-'
                        );
                        const total = pickField<string | number>(
                          row,
                          ['Total_Mapel', 'totalMapel'],
                          '-'
                        );
                        const avg = pickField<string | number>(
                          row,
                          ['Rata_Rata', 'rataRata', 'rata'],
                          '-'
                        );
                        const statusText = String(
                          pickField(row, ['Status', 'status', 'Status_Final'], 'Lengkap')
                        );

                        return (
                          <tr key={nisn || idx} className="hover:bg-stone-50/70">
                            <td className="px-4 py-3 text-center text-stone-500 tabular-nums">
                              {idx + 1}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-stone-600 tabular-nums">
                              {nisn}
                            </td>
                            <td className="px-4 py-3 font-medium text-stone-900">{nama}</td>
                            {monitoringMapels.length > 0 ? (
                              monitoringMapels.map((m) => {
                                const v = nilaiMap[m] ?? row[m] ?? '-';
                                return (
                                  <td
                                    key={m}
                                    className="px-3 py-3 text-center font-semibold tabular-nums text-stone-800"
                                  >
                                    {String(v)}
                                  </td>
                                );
                              })
                            ) : (
                              <>
                                <td className="px-4 py-3 text-center tabular-nums text-stone-700">
                                  {filled !== '-' && total !== '-'
                                    ? `${filled} / ${total}`
                                    : filled}
                                </td>
                                <td className="px-4 py-3 text-center font-bold tabular-nums text-stone-900">
                                  {avg}
                                </td>
                              </>
                            )}
                            <td className="px-4 py-3 text-center text-xs font-medium text-emerald-800">
                              {statusText}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => openStudentRaport(nisn)}
                                className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-50"
                              >
                                <Printer className="h-3.5 w-3.5" />
                                <span>Lihat</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* TAB 2: ABSENSI, CATATAN WALI & FINALISASI */}
          {activeTab === 'catatan' && (
            <section className="overflow-hidden rounded-xl border border-stone-200 bg-white">
              <div className="flex flex-col gap-3 border-b border-stone-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-base font-bold text-stone-900">
                    Input Ketidakhadiran, Catatan Wali & Finalisasi
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Isi jumlah Sakit, Izin, Alpha, dan catatan perkembangan adab serta ilmu santri.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={saving || catatanRows.length === 0}
                    onClick={() => handleSaveCatatan(false)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-800 bg-white px-3.5 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-50"
                  >
                    {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                    <span>Simpan Draft</span>
                  </button>
                  <button
                    type="button"
                    disabled={saving || catatanRows.length === 0}
                    onClick={() => setConfirmFinalizeOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-800 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
                  >
                    <Lock className="h-4 w-4" />
                    <span>Finalisasi Raport</span>
                  </button>
                </div>
              </div>

              {catatanRows.length === 0 ? (
                <div className="p-8 text-center text-sm text-stone-500">
                  Belum ada data santri di kelas ini.
                </div>
              ) : (
                <div className="divide-y divide-stone-100">
                  {catatanRows.map((row, idx) => (
                    <div key={row.NISN || idx} className="p-4 sm:px-5 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-bold text-stone-900">
                            {idx + 1}. {row.Nama_Siswa}
                          </p>
                          <p className="font-mono text-xs text-stone-500 tabular-nums">
                            NISN: {row.NISN}
                          </p>
                        </div>
                        {row.Status_Final && (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Terfinalisasi
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
                        <div className="grid grid-cols-3 gap-2.5 lg:col-span-4">
                          <div>
                            <label className="block text-xs font-medium text-stone-600 mb-1">
                              Sakit (hr)
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={row.Sakit}
                              onChange={(e) => handleNoteChange(row.NISN, 'Sakit', e.target.value)}
                              className="w-full rounded-lg border border-stone-300 px-2.5 py-2 text-center text-sm font-semibold tabular-nums focus:border-emerald-700 focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-stone-600 mb-1">
                              Izin (hr)
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={row.Izin}
                              onChange={(e) => handleNoteChange(row.NISN, 'Izin', e.target.value)}
                              className="w-full rounded-lg border border-stone-300 px-2.5 py-2 text-center text-sm font-semibold tabular-nums focus:border-emerald-700 focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-stone-600 mb-1">
                              Alpha (hr)
                            </label>
                            <input
                              type="number"
                              min={0}
                              value={row.Alpha}
                              onChange={(e) => handleNoteChange(row.NISN, 'Alpha', e.target.value)}
                              className="w-full rounded-lg border border-stone-300 px-2.5 py-2 text-center text-sm font-semibold tabular-nums focus:border-emerald-700 focus:outline-none"
                            />
                          </div>
                        </div>

                        <div className="lg:col-span-8">
                          <label className="block text-xs font-medium text-stone-600 mb-1">
                            Catatan Wali Kelas
                          </label>
                          <textarea
                            rows={2}
                            value={row.Catatan_Wali}
                            onChange={(e) =>
                              handleNoteChange(row.NISN, 'Catatan_Wali', e.target.value)
                            }
                            placeholder="Tulis catatan motivasi, kedisiplinan, dan akhlak santri..."
                            className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400 focus:border-emerald-700 focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* TAB 3: REKAP & PERINGKAT */}
          {activeTab === 'peringkat' && (
            <section className="overflow-hidden rounded-xl border border-stone-200 bg-white">
              <div className="border-b border-stone-200 px-5 py-4">
                <h3 className="text-base font-bold text-stone-900">
                  Rekapitulasi Nilai, Peringkat Kelas & Peringkat Jenjang
                </h3>
                <p className="text-xs text-stone-500 mt-0.5">
                  Urutan capaian nilai seluruh santri pada MDT. {jenjang} Kelas {kelas}.
                </p>
              </div>

              {rekapRows.length === 0 ? (
                <div className="p-8 text-center text-sm text-stone-500">
                  Belum ada data rekap dan peringkat untuk kelas ini.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-emerald-900 text-xs font-semibold text-amber-100">
                      <tr>
                        <th className="w-12 px-4 py-3 text-center">No</th>
                        <th className="px-4 py-3">NISN</th>
                        <th className="px-4 py-3">Nama Santri</th>
                        <th className="px-4 py-3 text-right">Jumlah Nilai</th>
                        <th className="px-4 py-3 text-right">Rata-Rata</th>
                        <th className="px-4 py-3 text-center">Peringkat Kelas</th>
                        <th className="px-4 py-3 text-center">Peringkat Jenjang</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {rekapRows.map((row, idx) => {
                        const nisn = String(pickField(row, ['NISN', 'nisn'], ''));
                        const nama = String(pickField(row, ['Nama_Siswa', 'namaSiswa', 'Nama'], '-'));
                        const jumlah = pickField<string | number>(
                          row,
                          ['Jumlah_Nilai', 'jumlahNilai', 'totalNilai', 'jumlah'],
                          '-'
                        );
                        const rata = pickField<string | number>(
                          row,
                          ['Rata_Rata', 'rataRata', 'rata'],
                          '-'
                        );
                        const rankKelas = pickField<string | number>(
                          row,
                          ['Peringkat_Kelas', 'peringkatKelas', 'rankKelas'],
                          '-'
                        );
                        const rankJenjang = pickField<string | number>(
                          row,
                          ['Peringkat_Jenjang', 'peringkatJenjang', 'rankJenjang'],
                          '-'
                        );

                        return (
                          <tr key={nisn || idx} className="hover:bg-stone-50/70">
                            <td className="px-4 py-3 text-center text-stone-500 tabular-nums">
                              {idx + 1}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-stone-600 tabular-nums">
                              {nisn}
                            </td>
                            <td className="px-4 py-3 font-medium text-stone-900">{nama}</td>
                            <td className="px-4 py-3 text-right font-semibold tabular-nums text-stone-800">
                              {jumlah}
                            </td>
                            <td className="px-4 py-3 text-right font-bold tabular-nums text-emerald-900">
                              {rata}
                            </td>
                            <td className="px-4 py-3 text-center font-bold tabular-nums text-amber-800">
                              {rankKelas}
                            </td>
                            <td className="px-4 py-3 text-center font-semibold tabular-nums text-stone-700">
                              {rankJenjang}
                            </td>
                            <td className="px-4 py-3 text-right">
                              <button
                                type="button"
                                onClick={() => openStudentRaport(nisn)}
                                className="inline-flex items-center gap-1 rounded-lg bg-emerald-800 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900"
                              >
                                <Printer className="h-3.5 w-3.5" />
                                <span>Cetak Raport</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* TAB 4: CETAK RAPORT */}
          {activeTab === 'raport' && (
            <CetakRaportPage
              user={user}
              settings={settings}
              initialNisn={selectedNisn}
              presetStudents={catatanRows.map((s) => ({
                NISN: s.NISN,
                Nama_Siswa: s.Nama_Siswa,
                Jenjang: jenjang,
                Kelas: kelas,
              }))}
            />
          )}
        </>
      )}

      <ConfirmModal
        open={confirmFinalizeOpen}
        title="Finalisasi Raport Kelas?"
        description={`Setelah difinalisasi, catatan wali dan nilai raport untuk MDT. ${jenjang} Kelas ${kelas} akan dikunci untuk siap dicetak. Pastikan semua nilai sudah diperiksa.`}
        confirmLabel="Ya, Finalisasi Sekarang"
        loading={saving}
        onConfirm={() => handleSaveCatatan(true)}
        onCancel={() => setConfirmFinalizeOpen(false)}
      />
    </div>
  );
};
