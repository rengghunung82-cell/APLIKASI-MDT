import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { BookOpen, Check, Eraser, Loader2, RefreshCw, Save } from 'lucide-react';
import { gasApi } from '../api';
import type { MapelRecord, PenugasanItem, UserSession } from '../types';
import { computePredikat, pickField } from '../utils/identitas';
import { AlertBanner, LoadingState } from './UiFeedback';

interface NilaiRowState {
  NISN: string;
  Nama_Siswa: string;
  Nilai_Formatif: string;
  Nilai_Sumatif: string;
}

interface MapelGradeBlock {
  kodeMapel: string;
  namaMapel: string;
  kkm: number;
  rows: NilaiRowState[];
  dirty: boolean;
  saving: boolean;
  savedMessage: string;
  errorMessage: string;
}

export const GuruMapelWorkspace: React.FC<{ user: UserSession }> = ({ user }) => {
  const [penugasan, setPenugasan] = useState<PenugasanItem[]>(
    Array.isArray(user.penugasan) ? user.penugasan : []
  );
  const [loadingInit, setLoadingInit] = useState(false);
  const [loadingGrades, setLoadingGrades] = useState(false);
  const [globalError, setGlobalError] = useState('');
  const [globalSuccess, setGlobalSuccess] = useState('');

  const [selectedJenjang, setSelectedJenjang] = useState('');
  const [selectedKelas, setSelectedKelas] = useState('');
  const [activeMapelTab, setActiveMapelTab] = useState<string>('ALL');
  const [bobotMode, setBobotMode] = useState<'50-50' | '40-60' | '60-40' | '30-70' | '0-100'>('50-50');

  const [mapelBlocks, setMapelBlocks] = useState<MapelGradeBlock[]>([]);
  const [savingAll, setSavingAll] = useState(false);
  const [refreshingAll, setRefreshingAll] = useState(false);

  // If login payload had empty penugasan, try fetching once
  useEffect(() => {
    if (penugasan.length > 0) return;
    let cancelled = false;
    setLoadingInit(true);
    gasApi
      .getPenugasan(user, user.idUser)
      .then((res) => {
        if (cancelled) return;
        const list = Array.isArray(res.data) ? res.data : [];
        setPenugasan(list);
      })
      .catch((err) => {
        if (!cancelled) {
          setGlobalError(err instanceof Error ? err.message : 'Gagal memuat data penugasan guru.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingInit(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, penugasan.length]);

  const jenjangList = useMemo(() => {
    const set = new Set<string>();
    penugasan.forEach((p) => {
      if (p.jenjang) set.add(String(p.jenjang));
    });
    return Array.from(set);
  }, [penugasan]);

  const kelasListForJenjang = useMemo(() => {
    const set = new Set<string>();
    penugasan
      .filter((p) => String(p.jenjang) === selectedJenjang)
      .forEach((p) => {
        if (p.kelas) set.add(String(p.kelas));
      });
    return Array.from(set).sort((a, b) => Number(a) - Number(b) || a.localeCompare(b));
  }, [penugasan, selectedJenjang]);

  const uniqueClassCombos = useMemo(() => {
    const seen = new Set<string>();
    const combos: Array<{ jenjang: string; kelas: string; count: number }> = [];
    penugasan.forEach((p) => {
      const key = `${p.jenjang}::${p.kelas}`;
      if (!seen.has(key) && p.jenjang && p.kelas) {
        seen.add(key);
        const count = penugasan.filter(
          (x) => String(x.jenjang) === String(p.jenjang) && String(x.kelas) === String(p.kelas)
        ).length;
        combos.push({ jenjang: String(p.jenjang), kelas: String(p.kelas), count });
      }
    });
    return combos;
  }, [penugasan]);

  // Initialize default selection
  useEffect(() => {
    if (jenjangList.length > 0 && (!selectedJenjang || !jenjangList.includes(selectedJenjang))) {
      setSelectedJenjang(jenjangList[0]);
    }
  }, [jenjangList, selectedJenjang]);

  useEffect(() => {
    if (
      kelasListForJenjang.length > 0 &&
      (!selectedKelas || !kelasListForJenjang.includes(selectedKelas))
    ) {
      setSelectedKelas(kelasListForJenjang[0]);
    }
  }, [kelasListForJenjang, selectedKelas]);

  const assignedMapelsInClass = useMemo(() => {
    if (!selectedJenjang || !selectedKelas) return [];
    const seen = new Set<string>();
    const codes: string[] = [];
    penugasan.forEach((p) => {
      if (
        String(p.jenjang) === selectedJenjang &&
        String(p.kelas) === selectedKelas &&
        p.kodeMapel &&
        !seen.has(String(p.kodeMapel))
      ) {
        seen.add(String(p.kodeMapel));
        codes.push(String(p.kodeMapel));
      }
    });
    return codes;
  }, [penugasan, selectedJenjang, selectedKelas]);

  const loadClassGrades = useCallback(async () => {
    if (!selectedJenjang || !selectedKelas || assignedMapelsInClass.length === 0) {
      setMapelBlocks([]);
      return;
    }

    setLoadingGrades(true);
    setGlobalError('');
    setGlobalSuccess('');
    setActiveMapelTab('ALL');

    try {
      const mapelRes = await gasApi.getMapel(user, selectedJenjang);
      const allMapels = (Array.isArray(mapelRes.data) ? mapelRes.data : []) as MapelRecord[];
      const mapelLookup = new Map<string, { nama: string; kkm: number }>();
      allMapels.forEach((m) => {
        const kode = String(pickField(m, ['Kode_Mapel', 'kodeMapel', 'kode'], ''));
        if (kode) {
          mapelLookup.set(kode, {
            nama: String(pickField(m, ['Nama_Mapel', 'namaMapel', 'nama'], kode)),
            kkm: Number(pickField(m, ['KKM', 'kkm'], 70)) || 70,
          });
        }
      });

      const gradeResults = await Promise.all(
        assignedMapelsInClass.map(async (kodeMapel) => {
          const res = await gasApi.getNilaiByKelasMapel(user, {
            jenjang: selectedJenjang,
            kelas: selectedKelas,
            kodeMapel,
          });
          const rawRows = Array.isArray(res.data) ? res.data : [];
          const info = mapelLookup.get(kodeMapel) || { nama: kodeMapel, kkm: 70 };
          const rows: NilaiRowState[] = rawRows.map((row: Record<string, unknown>) => ({
            NISN: String(pickField(row, ['NISN', 'nisn'], '')),
            Nama_Siswa: String(pickField(row, ['Nama_Siswa', 'namaSiswa', 'Nama'], '')),
            Nilai_Formatif:
              row.Nilai_Formatif !== undefined && row.Nilai_Formatif !== null
                ? String(row.Nilai_Formatif)
                : row.nilaiFormatif !== undefined && row.nilaiFormatif !== null
                  ? String(row.nilaiFormatif)
                  : '',
            Nilai_Sumatif:
              row.Nilai_Sumatif !== undefined && row.Nilai_Sumatif !== null
                ? String(row.Nilai_Sumatif)
                : row.nilaiSumatif !== undefined && row.nilaiSumatif !== null
                  ? String(row.nilaiSumatif)
                  : '',
          }));

          return {
            kodeMapel,
            namaMapel: info.nama,
            kkm: info.kkm,
            rows,
            dirty: false,
            saving: false,
            savedMessage: '',
            errorMessage: '',
          } satisfies MapelGradeBlock;
        })
      );

      setMapelBlocks(gradeResults);
    } catch (err) {
      setGlobalError(err instanceof Error ? err.message : 'Gagal memuat daftar nilai kelas.');
    } finally {
      setLoadingGrades(false);
    }
  }, [user, selectedJenjang, selectedKelas, assignedMapelsInClass]);

  useEffect(() => {
    loadClassGrades();
  }, [loadClassGrades]);

  const handleRefreshAll = useCallback(async () => {
    setRefreshingAll(true);
    setGlobalError('');
    setGlobalSuccess('');
    try {
      const res = await gasApi.getPenugasan(user, user.idUser);
      const nextList = Array.isArray(res.data) ? (res.data as PenugasanItem[]) : null;
      if (nextList && JSON.stringify(nextList) !== JSON.stringify(penugasan)) {
        setPenugasan(nextList);
      } else {
        await loadClassGrades();
      }
    } catch (err) {
      setGlobalError(
        err instanceof Error ? err.message : 'Gagal memuat ulang penugasan dan nilai santri.'
      );
    } finally {
      setRefreshingAll(false);
    }
  }, [user, penugasan, loadClassGrades]);

  const handleScoreChange = (
    kodeMapel: string,
    nisn: string,
    field: 'Nilai_Formatif' | 'Nilai_Sumatif',
    rawValue: string
  ) => {
    // Allow empty string or numeric input
    if (rawValue !== '' && !/^\d{0,3}(\.\d{0,2})?$/.test(rawValue)) {
      return;
    }
    setMapelBlocks((prev) =>
      prev.map((block) => {
        if (block.kodeMapel !== kodeMapel) return block;
        return {
          ...block,
          dirty: true,
          savedMessage: '',
          errorMessage: '',
          rows: block.rows.map((r) => (r.NISN === nisn ? { ...r, [field]: rawValue } : r)),
        };
      })
    );
  };

  const handleClearRowScores = (kodeMapel: string, nisn: string) => {
    setMapelBlocks((prev) =>
      prev.map((block) => {
        if (block.kodeMapel !== kodeMapel) return block;
        return {
          ...block,
          dirty: true,
          savedMessage: '',
          errorMessage: '',
          rows: block.rows.map((r) =>
            r.NISN === nisn ? { ...r, Nilai_Formatif: '', Nilai_Sumatif: '' } : r
          ),
        };
      })
    );
  };

  const computeWeightedPreview = (fVal: number, sVal: number): number | null => {
    const hasF = !Number.isNaN(fVal);
    const hasS = !Number.isNaN(sVal);
    if (bobotMode === '0-100') {
      return hasS ? Math.round(sVal) : null;
    }
    if (!hasF && !hasS) return null;
    if (hasF && !hasS) return Math.round(fVal);
    if (!hasF && hasS) return Math.round(sVal);
    const weights: Record<string, [number, number]> = {
      '50-50': [0.5, 0.5],
      '40-60': [0.4, 0.6],
      '60-40': [0.6, 0.4],
      '30-70': [0.3, 0.7],
    };
    const [wf, ws] = weights[bobotMode] || [0.5, 0.5];
    return Math.round(fVal * wf + sVal * ws);
  };

  const validateBlockRows = (block: MapelGradeBlock): string | null => {
    for (const r of block.rows) {
      if (r.Nilai_Formatif !== '') {
        const f = Number(r.Nilai_Formatif);
        if (Number.isNaN(f) || f < 0 || f > 100) {
          return `Nilai Formatif ${r.Nama_Siswa} harus di antara 0 sampai 100.`;
        }
      }
      if (r.Nilai_Sumatif !== '') {
        const s = Number(r.Nilai_Sumatif);
        if (Number.isNaN(s) || s < 0 || s > 100) {
          return `Nilai Sumatif ${r.Nama_Siswa} harus di antara 0 sampai 100.`;
        }
      }
    }
    return null;
  };

  const saveSingleBlock = async (kodeMapel: string) => {
    const target = mapelBlocks.find((b) => b.kodeMapel === kodeMapel);
    if (!target) return;

    const validationErr = validateBlockRows(target);
    if (validationErr) {
      setMapelBlocks((prev) =>
        prev.map((b) => (b.kodeMapel === kodeMapel ? { ...b, errorMessage: validationErr } : b))
      );
      return;
    }

    setMapelBlocks((prev) =>
      prev.map((b) =>
        b.kodeMapel === kodeMapel ? { ...b, saving: true, errorMessage: '', savedMessage: '' } : b
      )
    );

    try {
      const items = target.rows.map((r) => ({
        NISN: r.NISN,
        Nama_Siswa: r.Nama_Siswa,
        Nilai_Formatif: r.Nilai_Formatif === '' ? '' : Number(r.Nilai_Formatif),
        Nilai_Sumatif: r.Nilai_Sumatif === '' ? '' : Number(r.Nilai_Sumatif),
      }));

      const res = await gasApi.saveNilaiBatch(user, {
        jenjang: selectedJenjang,
        kelas: selectedKelas,
        kodeMapel: target.kodeMapel,
        namaMapel: target.namaMapel,
        kkm: target.kkm,
        items,
      });

      setMapelBlocks((prev) =>
        prev.map((b) =>
          b.kodeMapel === kodeMapel
            ? {
                ...b,
                saving: false,
                dirty: false,
                savedMessage: res.message || `Nilai ${target.namaMapel} berhasil disimpan.`,
              }
            : b
        )
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan nilai.';
      setMapelBlocks((prev) =>
        prev.map((b) => (b.kodeMapel === kodeMapel ? { ...b, saving: false, errorMessage: msg } : b))
      );
    }
  };

  const handleSaveAllDirty = async () => {
    const dirtyBlocks = mapelBlocks.filter((b) => b.dirty);
    if (dirtyBlocks.length === 0) return;

    for (const block of dirtyBlocks) {
      const err = validateBlockRows(block);
      if (err) {
        setGlobalError(`${block.namaMapel}: ${err}`);
        return;
      }
    }

    setSavingAll(true);
    setGlobalError('');
    setGlobalSuccess('');
    try {
      for (const block of dirtyBlocks) {
        await saveSingleBlock(block.kodeMapel);
      }
      setGlobalSuccess(`Berhasil menyimpan ${dirtyBlocks.length} mata pelajaran di Kelas ${selectedKelas} MDT. ${selectedJenjang}.`);
    } finally {
      setSavingAll(false);
    }
  };

  if (loadingInit) {
    return <LoadingState label="Memuat daftar penugasan mengajar..." />;
  }

  if (penugasan.length === 0) {
    return (
      <div className="rounded-xl border border-stone-200 bg-white p-8 text-center">
        <BookOpen className="mx-auto h-10 w-10 text-emerald-700/70" />
        <h3 className="mt-3 text-lg font-bold text-stone-900">Belum Ada Penugasan Mengajar</h3>
        <p className="mt-1 text-sm text-stone-600 max-w-md mx-auto">
          Akun Anda belum memiliki penugasan kelas dan mata pelajaran. Silakan hubungi Operator
          Madrasah untuk mengatur penugasan guru.
        </p>
      </div>
    );
  }

  const visibleBlocks =
    activeMapelTab === 'ALL'
      ? mapelBlocks
      : mapelBlocks.filter((b) => b.kodeMapel === activeMapelTab);
  const dirtyCount = mapelBlocks.filter((b) => b.dirty).length;

  return (
    <div className="space-y-6">
      {/* Header & Class Switcher */}
      <div className="overflow-hidden rounded-2xl border border-emerald-900/20 bg-white shadow-sm">
        <div className="bg-gradient-to-r from-emerald-950 via-emerald-800 to-teal-900 px-5 py-5 text-white pesantren-pattern">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-xs font-semibold text-amber-300">
                Assalamu&apos;alaikum, {user.namaLengkap} · ID: <span className="font-mono">{user.idUser}</span>
              </p>
              <h2 className="mt-0.5 text-xl font-extrabold text-white sm:text-2xl">
                Input Nilai Santri
              </h2>
              <p className="mt-0.5 text-sm text-emerald-100/90">
                Cukup 1 kali login untuk seluruh materi yang diampu ({penugasan.length} penugasan
                mapel di {uniqueClassCombos.length} kelas). Pilih marhalah dan kelas untuk mengisi
                nilai Formatif dan Sumatif (0–100).
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleRefreshAll}
                disabled={loadingGrades || refreshingAll}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/40 bg-emerald-950/50 px-3.5 py-2 text-sm font-semibold text-amber-200 hover:bg-emerald-900 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-4 w-4 ${loadingGrades || refreshingAll ? 'animate-spin' : ''}`}
                />
                <span>Muat Ulang</span>
              </button>
              {dirtyCount > 0 && (
                <button
                  type="button"
                  onClick={handleSaveAllDirty}
                  disabled={savingAll}
                  className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-300 px-4 py-2 text-sm font-bold text-emerald-950 shadow-sm hover:from-amber-300 hover:to-yellow-200 disabled:opacity-60"
                >
                  {savingAll ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  <span>Simpan Semua Perubahan ({dirtyCount})</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Quick-jump across all assigned (Jenjang, Kelas) */}
        <div className="p-5">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label
                htmlFor="gm-jenjang"
                className="block text-xs font-bold text-emerald-950 mb-1.5"
              >
                Marhalah / Jenjang
              </label>
              <select
                id="gm-jenjang"
                value={selectedJenjang}
                onChange={(e) => setSelectedJenjang(e.target.value)}
                className="w-full rounded-lg border border-emerald-200 bg-emerald-50/40 px-3 py-2 text-sm font-semibold text-emerald-950 focus:border-emerald-700 focus:outline-none"
              >
                {jenjangList.map((j) => (
                  <option key={j} value={j}>
                    MDT. {j}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="gm-kelas" className="block text-xs font-bold text-emerald-950 mb-1.5">
                Kelas
              </label>
              <select
                id="gm-kelas"
                value={selectedKelas}
                onChange={(e) => setSelectedKelas(e.target.value)}
                className="w-full rounded-lg border border-emerald-200 bg-emerald-50/40 px-3 py-2 text-sm font-semibold text-emerald-950 focus:border-emerald-700 focus:outline-none"
              >
                {kelasListForJenjang.map((k) => (
                  <option key={k} value={k}>
                    Kelas {k}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
              <div className="flex-1">
                <span className="block text-xs font-bold text-emerald-950 mb-1.5">
                  Daftar Kelas Diampu
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {uniqueClassCombos.map((c) => {
                    const active = c.jenjang === selectedJenjang && c.kelas === selectedKelas;
                    return (
                      <button
                        key={`${c.jenjang}-${c.kelas}`}
                        type="button"
                        onClick={() => {
                          setSelectedJenjang(c.jenjang);
                          setSelectedKelas(c.kelas);
                        }}
                        className={`rounded-lg border px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                          active
                            ? 'border-emerald-800 bg-gradient-to-r from-emerald-800 to-emerald-700 text-amber-200 shadow-xs'
                            : 'border-emerald-200 bg-emerald-50/60 text-emerald-900 hover:bg-emerald-100'
                        }`}
                      >
                        {c.jenjang} Kls {c.kelas} ({c.count} mapel)
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="w-full lg:w-56">
                <label
                  htmlFor="gm-bobot"
                  className="block text-xs font-bold text-emerald-950 mb-1.5"
                >
                  Sistem Pratinjau (Opsional)
                </label>
                <select
                  id="gm-bobot"
                  value={bobotMode}
                  onChange={(e) =>
                    setBobotMode(
                      e.target.value as '50-50' | '40-60' | '60-40' | '30-70' | '0-100'
                    )
                  }
                  className="w-full rounded-lg border border-emerald-200 bg-emerald-50/40 px-3 py-2 text-xs font-semibold text-emerald-950 focus:border-emerald-700 focus:outline-none"
                >
                  <option value="50-50">50% Formatif : 50% Sumatif</option>
                  <option value="40-60">40% Formatif : 60% Sumatif</option>
                  <option value="60-40">60% Formatif : 40% Sumatif</option>
                  <option value="30-70">30% Formatif : 70% Sumatif</option>
                  <option value="0-100">100% Nilai Sumatif Saja</option>
                </select>
              </div>
            </div>
          </div>

          {/* Mapel filter tabs when teacher has multiple subjects in the same class */}
          {mapelBlocks.length > 1 && (
            <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-stone-100 pt-4">
              <button
                type="button"
                onClick={() => setActiveMapelTab('ALL')}
                className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                  activeMapelTab === 'ALL'
                    ? 'bg-amber-400 text-emerald-950 shadow-xs'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                }`}
              >
                Semua Mapel ({mapelBlocks.length})
              </button>
              {mapelBlocks.map((b) => (
                <button
                  key={b.kodeMapel}
                  type="button"
                  onClick={() => setActiveMapelTab(b.kodeMapel)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors whitespace-nowrap ${
                    activeMapelTab === b.kodeMapel
                      ? 'bg-amber-400 text-emerald-950 shadow-xs'
                      : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  {b.namaMapel}
                  {b.dirty ? ' *' : ''}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {globalError && (
        <AlertBanner type="error" message={globalError} onDismiss={() => setGlobalError('')} />
      )}
      {globalSuccess && (
        <AlertBanner
          type="success"
          message={globalSuccess}
          onDismiss={() => setGlobalSuccess('')}
        />
      )}

      {/* Grades Tables */}
      {loadingGrades ? (
        <LoadingState
          label={`Memuat daftar santri dan nilai MDT. ${selectedJenjang} Kelas ${selectedKelas}...`}
        />
      ) : visibleBlocks.length === 0 ? (
        <div className="rounded-xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-600">
          Tidak ada mata pelajaran yang ditemukan untuk kelas ini.
        </div>
      ) : (
        <div className="space-y-6">
          {visibleBlocks.map((block) => (
            <section
              key={block.kodeMapel}
              className="overflow-hidden rounded-2xl border border-emerald-900/15 bg-white shadow-sm"
            >
              {/* Mapel Section Header */}
              <div className="flex flex-col gap-3 border-b border-emerald-200 bg-gradient-to-r from-emerald-50 via-white to-amber-50/60 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-emerald-800">
                    <span>MDT. {selectedJenjang}</span>
                    <span aria-hidden="true">·</span>
                    <span>Kelas {selectedKelas}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono">{block.kodeMapel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums font-bold text-amber-800">KKM {block.kkm}</span>
                  </div>
                  <h3 className="mt-0.5 text-lg font-extrabold text-emerald-950">{block.namaMapel}</h3>
                </div>

                <button
                  type="button"
                  disabled={block.saving || block.rows.length === 0}
                  onClick={() => saveSingleBlock(block.kodeMapel)}
                  className={`inline-flex items-center justify-center gap-2 rounded-lg px-4 py-2 text-sm font-bold transition-colors whitespace-nowrap shrink-0 disabled:opacity-50 ${
                    block.dirty
                      ? 'bg-gradient-to-r from-emerald-800 to-emerald-700 text-white shadow-sm hover:from-emerald-900 hover:to-emerald-800'
                      : 'border border-emerald-700 bg-white text-emerald-900 hover:bg-emerald-50'
                  }`}
                >
                  {block.saving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      <span>Menyimpan...</span>
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" />
                      <span>Simpan Nilai</span>
                    </>
                  )}
                </button>
              </div>

              {(block.errorMessage || block.savedMessage) && (
                <div className="px-5 pt-4">
                  {block.errorMessage && <AlertBanner type="error" message={block.errorMessage} />}
                  {block.savedMessage && (
                    <AlertBanner type="success" message={block.savedMessage} />
                  )}
                </div>
              )}

              {block.rows.length === 0 ? (
                <div className="p-8 text-center text-sm text-stone-500">
                  Belum ada data santri aktif di MDT. {selectedJenjang} Kelas {selectedKelas}.
                </div>
              ) : (
                <>
                  {/* Desktop Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-emerald-900 text-xs font-semibold text-amber-100">
                        <tr>
                          <th className="w-12 px-4 py-3 text-center">No</th>
                          <th className="w-36 px-4 py-3">NISN</th>
                          <th className="px-4 py-3">Nama Santri</th>
                          <th className="w-36 px-4 py-3 text-center">Nilai Formatif</th>
                          <th className="w-36 px-4 py-3 text-center">Nilai Sumatif</th>
                          <th className="w-28 px-4 py-3 text-center">Pratinjau</th>
                          <th className="w-32 px-4 py-3 text-center">Status KKM</th>
                          <th className="w-20 px-3 py-3 text-center">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-stone-100">
                        {block.rows.map((row, idx) => {
                          const fVal = row.Nilai_Formatif === '' ? NaN : Number(row.Nilai_Formatif);
                          const sVal = row.Nilai_Sumatif === '' ? NaN : Number(row.Nilai_Sumatif);
                          const invalidF =
                            row.Nilai_Formatif !== '' && (Number.isNaN(fVal) || fVal < 0 || fVal > 100);
                          const invalidS =
                            row.Nilai_Sumatif !== '' && (Number.isNaN(sVal) || sVal < 0 || sVal > 100);
                          const avg = computeWeightedPreview(fVal, sVal);
                          const predikat = avg !== null ? computePredikat(avg, block.kkm) : '-';
                          const tuntas = avg !== null && avg >= block.kkm;
                          const hasAnyScore = row.Nilai_Formatif !== '' || row.Nilai_Sumatif !== '';

                          return (
                            <tr key={row.NISN || idx} className="hover:bg-stone-50/80">
                              <td className="px-4 py-2.5 text-center text-stone-500 tabular-nums">
                                {idx + 1}
                              </td>
                              <td className="px-4 py-2.5 font-mono text-xs text-stone-600 tabular-nums">
                                {row.NISN}
                              </td>
                              <td className="px-4 py-2.5 font-medium text-stone-900">
                                {row.Nama_Siswa}
                              </td>
                              <td className="px-4 py-2 text-center">
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  inputMode="decimal"
                                  value={row.Nilai_Formatif}
                                  onChange={(e) =>
                                    handleScoreChange(
                                      block.kodeMapel,
                                      row.NISN,
                                      'Nilai_Formatif',
                                      e.target.value
                                    )
                                  }
                                  placeholder="Opsional"
                                  className={`w-24 rounded-lg border px-3 py-1.5 text-center text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 ${
                                    invalidF
                                      ? 'border-red-500 bg-red-50 text-red-900 focus:ring-red-200'
                                      : 'border-stone-300 bg-white text-stone-900 focus:border-emerald-700 focus:ring-emerald-700/20'
                                  }`}
                                />
                              </td>
                              <td className="px-4 py-2 text-center">
                                <input
                                  type="number"
                                  min={0}
                                  max={100}
                                  inputMode="decimal"
                                  value={row.Nilai_Sumatif}
                                  onChange={(e) =>
                                    handleScoreChange(
                                      block.kodeMapel,
                                      row.NISN,
                                      'Nilai_Sumatif',
                                      e.target.value
                                    )
                                  }
                                  placeholder="Opsional"
                                  className={`w-24 rounded-lg border px-3 py-1.5 text-center text-sm font-semibold tabular-nums focus:outline-none focus:ring-2 ${
                                    invalidS
                                      ? 'border-red-500 bg-red-50 text-red-900 focus:ring-red-200'
                                      : 'border-stone-300 bg-white text-stone-900 focus:border-emerald-700 focus:ring-emerald-700/20'
                                  }`}
                                />
                              </td>
                              <td className="px-4 py-2.5 text-center font-bold tabular-nums text-stone-800">
                                {avg !== null ? `${avg} (${predikat})` : '-'}
                              </td>
                              <td className="px-4 py-2.5 text-center text-xs font-semibold">
                                {avg === null ? (
                                  <span className="text-stone-400">Kosong / Opsional</span>
                                ) : tuntas ? (
                                  <span className="inline-flex items-center gap-1 text-emerald-700">
                                    <Check className="h-3.5 w-3.5" />
                                    Tuntas
                                  </span>
                                ) : (
                                  <span className="text-amber-700">Di bawah KKM</span>
                                )}
                              </td>
                              <td className="px-3 py-2 text-center">
                                <button
                                  type="button"
                                  disabled={!hasAnyScore}
                                  onClick={() => handleClearRowScores(block.kodeMapel, row.NISN)}
                                  title="Kosongkan nilai santri ini"
                                  className="inline-flex items-center justify-center rounded-lg border border-stone-200 p-1.5 text-stone-500 hover:bg-stone-100 hover:text-stone-800 disabled:opacity-35"
                                >
                                  <Eraser className="h-3.5 w-3.5" />
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Card Rows */}
                  <div className="divide-y divide-stone-100 md:hidden">
                    {block.rows.map((row, idx) => {
                      const fVal = row.Nilai_Formatif === '' ? NaN : Number(row.Nilai_Formatif);
                      const sVal = row.Nilai_Sumatif === '' ? NaN : Number(row.Nilai_Sumatif);
                      const avg = computeWeightedPreview(fVal, sVal);
                      const hasAnyScore = row.Nilai_Formatif !== '' || row.Nilai_Sumatif !== '';

                      return (
                        <div key={row.NISN || idx} className="p-4 space-y-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-bold text-stone-900">
                                {idx + 1}. {row.Nama_Siswa}
                              </p>
                              <p className="font-mono text-xs text-stone-500 tabular-nums">
                                NISN: {row.NISN}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold tabular-nums text-emerald-800">
                                {avg !== null ? `Nilai: ${avg}` : 'Kosong'}
                              </span>
                              {hasAnyScore && (
                                <button
                                  type="button"
                                  onClick={() => handleClearRowScores(block.kodeMapel, row.NISN)}
                                  className="rounded-lg border border-stone-200 p-1 text-stone-500 hover:bg-stone-100"
                                  title="Kosongkan nilai"
                                >
                                  <Eraser className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <label className="block text-xs font-medium text-stone-600 mb-1">
                                Formatif (0–100)
                              </label>
                              <input
                                type="number"
                                min={0}
                                max={100}
                                inputMode="decimal"
                                value={row.Nilai_Formatif}
                                onChange={(e) =>
                                  handleScoreChange(
                                    block.kodeMapel,
                                    row.NISN,
                                    'Nilai_Formatif',
                                    e.target.value
                                  )
                                }
                                placeholder="Opsional"
                                className="w-full rounded-lg border border-stone-300 px-3 py-2.5 text-center text-sm font-semibold tabular-nums focus:border-emerald-700 focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-stone-600 mb-1">
                                Sumatif (0–100)
                              </label>
                              <input
                                type="number"
                                min={0}
                                max={100}
                                inputMode="decimal"
                                value={row.Nilai_Sumatif}
                                onChange={(e) =>
                                  handleScoreChange(
                                    block.kodeMapel,
                                    row.NISN,
                                    'Nilai_Sumatif',
                                    e.target.value
                                  )
                                }
                                placeholder="Opsional"
                                className="w-full rounded-lg border border-stone-300 px-3 py-2.5 text-center text-sm font-semibold tabular-nums focus:border-emerald-700 focus:outline-none"
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
