import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckSquare, Loader2, Plus, RefreshCw, Save, Square, Trash2 } from 'lucide-react';
import { gasApi } from '../../api';
import type {
  Jenjang,
  MapelRecord,
  PenugasanItem,
  UserAccountRecord,
  UserSession,
} from '../../types';
import { getKelasOptions, pickField } from '../../utils/identitas';
import { AlertBanner, LoadingState } from '../UiFeedback';

export const PenugasanGuruPanel: React.FC<{ user: UserSession }> = ({ user }) => {
  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingGuru, setLoadingGuru] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [guruList, setGuruList] = useState<UserAccountRecord[]>([]);
  const [mapelUla, setMapelUla] = useState<MapelRecord[]>([]);
  const [mapelWustho, setMapelWustho] = useState<MapelRecord[]>([]);

  const [selectedGuruId, setSelectedGuruId] = useState('');
  const [assignments, setAssignments] = useState<PenugasanItem[]>([]);

  // Picker state for adding assignments across classes/marhalah
  const [pickJenjang, setPickJenjang] = useState<Jenjang>('Ula');
  const [pickKelas, setPickKelas] = useState('1');

  const loadMasterData = useCallback(async () => {
    setLoadingInit(true);
    setError('');
    try {
      const [usersRes, ulaRes, wusthoRes] = await Promise.all([
        gasApi.getUsers(user),
        gasApi.getMapel(user, 'Ula'),
        gasApi.getMapel(user, 'Wustho'),
      ]);

      const rawUsers = (Array.isArray(usersRes.data) ? usersRes.data : []) as UserAccountRecord[];
      const teachers = rawUsers.filter((u) => {
        const role = String(pickField(u, ['role', 'Role'], '')).toLowerCase();
        return role.includes('guru') || role.includes('wali');
      });
      const finalList = teachers.length > 0 ? teachers : rawUsers;
      setGuruList(finalList);

      setMapelUla((Array.isArray(ulaRes.data) ? ulaRes.data : []) as MapelRecord[]);
      setMapelWustho((Array.isArray(wusthoRes.data) ? wusthoRes.data : []) as MapelRecord[]);

      if (finalList.length > 0 && !selectedGuruId) {
        const firstId = String(pickField(finalList[0], ['idUser', 'ID_User', 'id'], ''));
        setSelectedGuruId(firstId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar guru dan mata pelajaran.');
    } finally {
      setLoadingInit(false);
    }
  }, [user, selectedGuruId]);

  useEffect(() => {
    loadMasterData();
  }, [loadMasterData]);

  const loadGuruPenugasan = useCallback(
    async (idGuru: string) => {
      if (!idGuru) {
        setAssignments([]);
        return;
      }
      setLoadingGuru(true);
      setError('');
      setSuccess('');
      try {
        const res = await gasApi.getPenugasan(user, idGuru);
        const list = (Array.isArray(res.data) ? res.data : []) as PenugasanItem[];
        setAssignments(
          list.map((p) => ({
            jenjang: String(p.jenjang || ''),
            kelas: String(p.kelas || ''),
            kodeMapel: String(p.kodeMapel || ''),
          }))
        );
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal memuat penugasan guru terpilih.');
      } finally {
        setLoadingGuru(false);
      }
    },
    [user]
  );

  useEffect(() => {
    if (selectedGuruId) {
      loadGuruPenugasan(selectedGuruId);
    }
  }, [selectedGuruId, loadGuruPenugasan]);

  const activeMapelList = useMemo(() => {
    return pickJenjang === 'Wustho' ? mapelWustho : mapelUla;
  }, [pickJenjang, mapelUla, mapelWustho]);

  const uniqueGuruOptions = useMemo(() => {
    const map = new Map<string, { id: string; nama: string; roles: string[] }>();
    guruList.forEach((g) => {
      const id = String(pickField(g, ['idUser', 'ID_User', 'id'], '')).trim();
      if (!id) return;
      const nama = String(pickField(g, ['namaLengkap', 'Nama_Lengkap', 'nama'], id)).trim();
      const role = String(pickField(g, ['role', 'Role'], '')).trim();
      const existing = map.get(id);
      if (existing) {
        if (role && !existing.roles.includes(role)) existing.roles.push(role);
        if (role.toLowerCase() === 'guru mapel' && nama) existing.nama = nama;
      } else {
        map.set(id, { id, nama: nama || id, roles: role ? [role] : [] });
      }
    });
    return Array.from(map.values());
  }, [guruList]);

  const mapelNameLookup = useMemo(() => {
    const map = new Map<string, string>();
    [...mapelUla, ...mapelWustho].forEach((m) => {
      const jen = String(pickField(m, ['Jenjang', 'jenjang'], ''));
      const kode = String(pickField(m, ['Kode_Mapel', 'kodeMapel', 'kode'], ''));
      const nama = String(pickField(m, ['Nama_Mapel', 'namaMapel', 'nama'], kode));
      map.set(`${jen}::${kode}`, nama);
      if (!map.has(kode)) map.set(kode, nama);
    });
    return map;
  }, [mapelUla, mapelWustho]);

  const isAssigned = (jenjang: string, kelas: string, kodeMapel: string) =>
    assignments.some(
      (a) =>
        String(a.jenjang) === jenjang &&
        String(a.kelas) === kelas &&
        String(a.kodeMapel) === kodeMapel
    );

  const toggleAssignment = (jenjang: string, kelas: string, kodeMapel: string) => {
    setSuccess('');
    setAssignments((prev) => {
      const exists = prev.some(
        (a) =>
          String(a.jenjang) === jenjang &&
          String(a.kelas) === kelas &&
          String(a.kodeMapel) === kodeMapel
      );
      if (exists) {
        return prev.filter(
          (a) =>
            !(
              String(a.jenjang) === jenjang &&
              String(a.kelas) === kelas &&
              String(a.kodeMapel) === kodeMapel
            )
        );
      }
      return [...prev, { jenjang, kelas, kodeMapel }];
    });
  };

  const assignAllInClass = () => {
    setAssignments((prev) => {
      const next = [...prev];
      activeMapelList.forEach((m) => {
        const kode = String(pickField(m, ['Kode_Mapel', 'kodeMapel', 'kode'], ''));
        if (
          kode &&
          !next.some(
            (a) =>
              String(a.jenjang) === pickJenjang &&
              String(a.kelas) === pickKelas &&
              String(a.kodeMapel) === kode
          )
        ) {
          next.push({ jenjang: pickJenjang, kelas: pickKelas, kodeMapel: kode });
        }
      });
      return next;
    });
  };

  const handleSave = async () => {
    if (!selectedGuruId) return;
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const res = await gasApi.savePenugasan(user, selectedGuruId, assignments);
      setSuccess(res.message || 'Penugasan mengajar guru berhasil disimpan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan penugasan guru.');
    } finally {
      setSaving(false);
    }
  };

  if (loadingInit) {
    return <LoadingState label="Memuat data guru dan mata pelajaran..." />;
  }

  return (
    <div className="space-y-6">
      <div className="overflow-hidden rounded-2xl border border-emerald-900/20 bg-gradient-to-r from-emerald-950 via-emerald-800 to-teal-900 px-5 py-5 text-white shadow-sm pesantren-pattern">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-amber-300">Distribusi Tugas Mengajar</p>
            <h2 className="mt-0.5 text-xl font-extrabold text-white sm:text-2xl">
              Penugasan Guru Mapel
            </h2>
            <p className="mt-0.5 text-sm text-emerald-100/90">
              Cukup 1 ID guru (NIK): satu guru dapat ditugaskan mengampu satu atau banyak mata
              pelajaran, lintas kelas, maupun lintas marhalah (Ula &amp; Wustho) tanpa login ulang
              per mapel.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => selectedGuruId && loadGuruPenugasan(selectedGuruId)}
              disabled={loadingGuru}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/40 bg-emerald-950/50 px-3.5 py-2 text-sm font-semibold text-amber-200 hover:bg-emerald-900"
            >
              <RefreshCw className={`h-4 w-4 ${loadingGuru ? 'animate-spin' : ''}`} />
              <span>Muat Ulang</span>
            </button>
            <button
              type="button"
              disabled={saving || !selectedGuruId}
              onClick={handleSave}
              className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-300 px-4 py-2 text-sm font-bold text-emerald-950 shadow-sm hover:from-amber-300 hover:to-yellow-200 disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              <span>Simpan Penugasan ({assignments.length})</span>
            </button>
          </div>
        </div>
      </div>

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Teacher & Class/Mapel Checklist Builder */}
        <div className="space-y-4 rounded-xl border border-stone-200 bg-white p-5 lg:col-span-7">
          <div>
            <label
              htmlFor="select-guru-penugasan"
              className="block text-sm font-bold text-stone-900 mb-1.5"
            >
              1. Pilih Guru Pengampu
            </label>
            <select
              id="select-guru-penugasan"
              value={selectedGuruId}
              onChange={(e) => setSelectedGuruId(e.target.value)}
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2.5 text-sm font-medium text-stone-900 focus:border-emerald-700 focus:outline-none"
            >
              {uniqueGuruOptions.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.nama} (NIK: {g.id}
                  {g.roles.length > 0 ? ` · ${g.roles.join(' / ')}` : ''})
                </option>
              ))}
            </select>
            <p className="mt-1.5 text-[11px] text-stone-500">
              Semua mata pelajaran yang dicentang di sini otomatis muncul dalam satu kali login Guru
              Mapel menggunakan NIK tersebut.
            </p>
          </div>

          <div className="border-t border-stone-100 pt-4">
            <p className="text-sm font-bold text-stone-900 mb-3">
              2. Pilih Marhalah, Kelas & Centang Mata Pelajaran
            </p>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Marhalah</label>
                <div className="grid grid-cols-2 gap-2">
                  {(['Ula', 'Wustho'] as Jenjang[]).map((j) => (
                    <button
                      key={j}
                      type="button"
                      onClick={() => {
                        setPickJenjang(j);
                        setPickKelas(getKelasOptions(j)[0]);
                      }}
                      className={`rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
                        pickJenjang === j
                          ? 'border-emerald-800 bg-emerald-800 text-white'
                          : 'border-stone-200 bg-stone-50 text-stone-700 hover:bg-stone-100'
                      }`}
                    >
                      MDT. {j}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Kelas</label>
                <div className="flex flex-wrap gap-1.5">
                  {getKelasOptions(pickJenjang).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setPickKelas(k)}
                      className={`rounded-lg border px-3 py-2 text-xs font-bold tabular-nums transition-colors ${
                        pickKelas === k
                          ? 'border-amber-600 bg-amber-50 text-amber-950 ring-1 ring-amber-500'
                          : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                      }`}
                    >
                      Kls {k}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between">
              <span className="text-xs font-medium text-stone-600">
                Daftar Mata Pelajaran MDT. {pickJenjang} (untuk Kelas {pickKelas}):
              </span>
              {activeMapelList.length > 0 && (
                <button
                  type="button"
                  onClick={assignAllInClass}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-800 hover:underline"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Pilih Semua di Kelas Ini</span>
                </button>
              )}
            </div>

            {loadingGuru ? (
              <div className="py-8 text-center text-sm text-stone-500">
                Memuat penugasan guru...
              </div>
            ) : activeMapelList.length === 0 ? (
              <div className="mt-2 rounded-lg border border-dashed border-stone-200 p-6 text-center text-xs text-stone-500">
                Belum ada mata pelajaran untuk MDT. {pickJenjang}. Tambahkan terlebih dahulu di
                menu Mata Pelajaran.
              </div>
            ) : (
              <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {activeMapelList.map((m) => {
                  const kode = String(pickField(m, ['Kode_Mapel', 'kodeMapel', 'kode'], ''));
                  const nama = String(pickField(m, ['Nama_Mapel', 'namaMapel', 'nama'], kode));
                  const checked = isAssigned(pickJenjang, pickKelas, kode);
                  return (
                    <button
                      key={kode}
                      type="button"
                      onClick={() => toggleAssignment(pickJenjang, pickKelas, kode)}
                      className={`flex items-center gap-2.5 rounded-lg border px-3 py-2.5 text-left text-sm transition-colors ${
                        checked
                          ? 'border-emerald-700 bg-emerald-50 text-emerald-950'
                          : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                      }`}
                    >
                      {checked ? (
                        <CheckSquare className="h-4 w-4 shrink-0 text-emerald-700" />
                      ) : (
                        <Square className="h-4 w-4 shrink-0 text-stone-400" />
                      )}
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold truncate">{nama}</p>
                        <p className="font-mono text-[11px] text-stone-500">{kode}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Active Assignment List */}
        <div className="rounded-xl border border-stone-200 bg-white p-5 lg:col-span-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-stone-900">
              Daftar Penugasan Aktif ({assignments.length})
            </h3>
            {assignments.length > 0 && (
              <button
                type="button"
                onClick={() => setAssignments([])}
                className="text-xs font-medium text-red-600 hover:underline"
              >
                Kosongkan
              </button>
            )}
          </div>

          {assignments.length === 0 ? (
            <div className="rounded-lg border border-dashed border-stone-200 p-8 text-center text-xs text-stone-500">
              Belum ada penugasan dipilih untuk guru ini. Centang mata pelajaran di sebelah kiri,
              lalu klik Simpan Penugasan.
            </div>
          ) : (
            <div className="max-h-[460px] divide-y divide-stone-100 overflow-y-auto rounded-lg border border-stone-200">
              {assignments.map((item, idx) => {
                const mapelNama =
                  mapelNameLookup.get(`${item.jenjang}::${item.kodeMapel}`) ||
                  mapelNameLookup.get(item.kodeMapel) ||
                  item.kodeMapel;
                return (
                  <div
                    key={`${item.jenjang}-${item.kelas}-${item.kodeMapel}-${idx}`}
                    className="flex items-center justify-between gap-2 px-3.5 py-2.5 text-sm"
                  >
                    <div className="min-w-0">
                      <p className="font-semibold text-stone-900 truncate">{mapelNama}</p>
                      <p className="text-xs text-stone-500">
                        MDT. {item.jenjang} · Kelas {item.kelas} ·{' '}
                        <span className="font-mono">{item.kodeMapel}</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        toggleAssignment(item.jenjang, item.kelas, item.kodeMapel)
                      }
                      className="shrink-0 rounded-lg p-1.5 text-stone-400 hover:bg-red-50 hover:text-red-600"
                      aria-label="Hapus penugasan"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
