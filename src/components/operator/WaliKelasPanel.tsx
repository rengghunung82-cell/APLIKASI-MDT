import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Edit3,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { gasApi } from '../../api';
import type { Jenjang, UserAccountRecord, UserSession } from '../../types';
import { getKelasOptions, normalizeJenjang, pickField } from '../../utils/identitas';
import { AlertBanner, ConfirmModal, LoadingState } from '../UiFeedback';

export const WaliKelasPanel: React.FC<{ user: UserSession }> = ({ user }) => {
  const [usersList, setUsersList] = useState<UserAccountRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [marhalahFilter, setMarhalahFilter] = useState<'ALL' | Jenjang>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [isEdit, setIsEdit] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState<{
    idUser: string;
    namaLengkap: string;
    password: string;
    jenjang: Jenjang;
    kelasBinaan: string;
  }>({
    idUser: '',
    namaLengkap: '',
    password: '',
    jenjang: 'Ula',
    kelasBinaan: '1',
  });

  const [deleteTarget, setDeleteTarget] = useState<UserAccountRecord | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadWaliKelas = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await gasApi.getUsers(user);
      setUsersList((Array.isArray(res.data) ? res.data : []) as UserAccountRecord[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data wali kelas.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadWaliKelas();
  }, [loadWaliKelas]);

  const waliList = useMemo(() => {
    return usersList.filter((u) => {
      const role = String(pickField(u, ['role', 'Role'], '')).trim().toLowerCase();
      return role === 'wali kelas';
    });
  }, [usersList]);

  // Unique existing staff accounts (Guru Mapel / Operator / Wali) for quick-pick when assigning dual roles with same NIK
  const existingStaffOptions = useMemo(() => {
    const map = new Map<string, { id: string; nama: string; roles: string[] }>();
    usersList.forEach((u) => {
      const role = String(pickField(u, ['role', 'Role'], '')).trim();
      if (role.toLowerCase() === 'santri') return;
      const rawId = String(pickField(u, ['idUser', 'ID_User', 'id'], '')).trim();
      const digitsId = rawId.replace(/\D/g, '');
      if (!digitsId) return;
      const nama = String(pickField(u, ['namaLengkap', 'Nama_Lengkap', 'nama'], '')).trim();
      const existing = map.get(digitsId);
      if (existing) {
        if (role && !existing.roles.includes(role)) existing.roles.push(role);
        if (!existing.nama && nama) existing.nama = nama;
      } else {
        map.set(digitsId, { id: digitsId, nama: nama || digitsId, roles: role ? [role] : [] });
      }
    });
    return Array.from(map.values());
  }, [usersList]);

  const filteredWali = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return waliList.filter((u) => {
      const jen = normalizeJenjang(String(pickField(u, ['jenjang', 'Jenjang'], 'Ula')));
      const id = String(pickField(u, ['idUser', 'ID_User', 'id'], '')).toLowerCase();
      const nama = String(pickField(u, ['namaLengkap', 'Nama_Lengkap', 'nama'], '')).toLowerCase();
      const kls = String(pickField(u, ['kelasBinaan', 'Kelas_Binaan', 'kelas'], '')).toLowerCase();

      const matchMarhalah = marhalahFilter === 'ALL' || jen === marhalahFilter;
      const matchQuery = !q || id.includes(q) || nama.includes(q) || kls.includes(q);
      return matchMarhalah && matchQuery;
    });
  }, [waliList, marhalahFilter, searchQuery]);

  // Lookup map: `${Jenjang}::${Kelas}` -> UserAccountRecord
  const waliByClass = useMemo(() => {
    const map = new Map<string, UserAccountRecord>();
    waliList.forEach((u) => {
      const jen = normalizeJenjang(String(pickField(u, ['jenjang', 'Jenjang'], 'Ula')));
      const kls = String(pickField(u, ['kelasBinaan', 'Kelas_Binaan', 'kelas'], '')).trim();
      if (kls) {
        map.set(`${jen}::${kls}`, u);
      }
    });
    return map;
  }, [waliList]);

  const openAddModal = (presetJenjang: Jenjang = 'Ula', presetKelas = '1') => {
    setIsEdit(false);
    setForm({
      idUser: '',
      namaLengkap: '',
      password: '',
      jenjang: presetJenjang,
      kelasBinaan: presetKelas,
    });
    setModalOpen(true);
  };

  const openEditModal = (u: UserAccountRecord) => {
    const jen = normalizeJenjang(String(pickField(u, ['jenjang', 'Jenjang'], 'Ula')));
    const kls = String(
      pickField(u, ['kelasBinaan', 'Kelas_Binaan', 'kelas'], getKelasOptions(jen)[0])
    );
    setIsEdit(true);
    setForm({
      idUser: String(pickField(u, ['idUser', 'ID_User', 'id'], '')),
      namaLengkap: String(pickField(u, ['namaLengkap', 'Nama_Lengkap', 'nama'], '')),
      password: String(pickField(u, ['password', 'Password'], '')),
      jenjang: jen,
      kelasBinaan: kls,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    const cleanId = form.idUser.trim();
    if (!cleanId || !form.namaLengkap.trim()) {
      setError('ID Pengguna / NIK Wali Kelas dan Nama Lengkap wajib diisi.');
      return;
    }
    if (!/^\d+$/.test(cleanId)) {
      setError('ID Pengguna Wali Kelas harus berupa angka saja (seperti nomor NIK).');
      return;
    }
    if (!isEdit && !form.password) {
      setError('Kata sandi wajib diisi untuk akun Wali Kelas baru (bedakan dari sandi jabatan lain).');
      return;
    }

    setSaving(true);
    try {
      const payload: UserAccountRecord = {
        idUser: cleanId,
        namaLengkap: form.namaLengkap.trim(),
        password: form.password,
        role: 'Wali Kelas',
        jenjang: form.jenjang,
        kelasBinaan: form.kelasBinaan,
      };
      const res = await gasApi.saveUser(user, payload, isEdit);
      setSuccess(
        res.message ||
          `Wali Kelas ${payload.namaLengkap} (MDT. ${form.jenjang} Kelas ${form.kelasBinaan}) berhasil disimpan.`
      );
      setModalOpen(false);
      await loadWaliKelas();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data Wali Kelas.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setError('');
    setSuccess('');
    try {
      const id = String(pickField(deleteTarget, ['idUser', 'ID_User', 'id'], ''));
      const res = await gasApi.deleteUser(user, id);
      setSuccess(res.message || 'Akun Wali Kelas berhasil dihapus.');
      setDeleteTarget(null);
      await loadWaliKelas();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus akun Wali Kelas.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="overflow-hidden rounded-2xl border border-emerald-900/20 bg-gradient-to-r from-emerald-950 via-emerald-800 to-teal-900 px-5 py-5 text-white shadow-sm pesantren-pattern">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-amber-300">Manajemen Kelas Binaan</p>
            <h2 className="mt-0.5 text-xl font-extrabold text-white sm:text-2xl">
              Data &amp; Penambahan Wali Kelas
            </h2>
            <p className="mt-0.5 text-sm text-emerald-100/90">
              Tambahkan, ubah, dan petakan Wali Kelas untuk MDT. Ula (Kelas 1–6) serta MDT. Wustho
              (Kelas 1–3).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={loadWaliKelas}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/40 bg-emerald-950/50 px-3.5 py-2 text-sm font-semibold text-amber-200 hover:bg-emerald-900 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              <span>Muat Ulang</span>
            </button>
            <button
              type="button"
              onClick={() => openAddModal('Ula', '1')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-300 px-4 py-2 text-sm font-bold text-emerald-950 shadow-sm hover:from-amber-300 hover:to-yellow-200"
            >
              <UserPlus className="h-4 w-4" />
              <span>Tambah Wali Kelas</span>
            </button>
          </div>
        </div>
      </div>

      {error && <AlertBanner type="error" message={error} onDismiss={() => setError('')} />}
      {success && <AlertBanner type="success" message={success} onDismiss={() => setSuccess('')} />}

      {loading ? (
        <LoadingState label="Memuat data Wali Kelas..." />
      ) : (
        <>
          {/* Ringkasan Slot Kelas Binaan Ula & Wustho */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {(['Ula', 'Wustho'] as Jenjang[]).map((jen) => {
              const classes = getKelasOptions(jen);
              return (
                <section
                  key={jen}
                  className="overflow-hidden rounded-xl border border-stone-200 bg-white shadow-xs"
                >
                  <div className="flex items-center justify-between border-b border-stone-200 bg-emerald-50/70 px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Award className="h-4 w-4 text-emerald-800" />
                      <h3 className="text-sm font-extrabold text-emerald-950">
                        Pemetaan Wali Kelas — MDT. {jen}
                      </h3>
                    </div>
                    <span className="text-xs font-semibold text-emerald-800 tabular-nums">
                      {classes.filter((k) => waliByClass.has(`${jen}::${k}`)).length} /{' '}
                      {classes.length} kelas terisi
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-2.5 p-4 sm:grid-cols-2">
                    {classes.map((kls) => {
                      const assigned = waliByClass.get(`${jen}::${kls}`);
                      const namaWali = assigned
                        ? String(pickField(assigned, ['namaLengkap', 'Nama_Lengkap', 'nama'], '-'))
                        : '';
                      const idWali = assigned
                        ? String(pickField(assigned, ['idUser', 'ID_User', 'id'], ''))
                        : '';

                      return (
                        <div
                          key={`${jen}-${kls}`}
                          className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2.5 ${
                            assigned
                              ? 'border-emerald-200 bg-emerald-50/40'
                              : 'border-dashed border-amber-300 bg-amber-50/30'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-emerald-950">Kelas {kls}</p>
                            {assigned ? (
                              <>
                                <p className="truncate text-xs font-semibold text-stone-800">
                                  {namaWali}
                                </p>
                                <p className="truncate font-mono text-[11px] text-stone-500">
                                  {idWali}
                                </p>
                              </>
                            ) : (
                              <p className="text-xs italic text-amber-800">Belum ada wali kelas</p>
                            )}
                          </div>

                          {assigned ? (
                            <button
                              type="button"
                              onClick={() => openEditModal(assigned)}
                              className="shrink-0 rounded-lg border border-stone-200 bg-white p-1.5 text-stone-600 hover:bg-stone-100"
                              title={`Ubah Wali Kelas ${jen} ${kls}`}
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => openAddModal(jen, kls)}
                              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-800 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900"
                            >
                              <Plus className="h-3 w-3" />
                              <span>Tambah</span>
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>

          {/* Filter & Daftar Lengkap Wali Kelas */}
          <section className="overflow-hidden rounded-xl border border-stone-200 bg-white">
            <div className="flex flex-col gap-3 border-b border-stone-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="text-base font-bold text-stone-900">
                  Daftar Akun Wali Kelas ({filteredWali.length})
                </h3>
                <p className="text-xs text-stone-500">
                  Akun di sini otomatis dipakai untuk login Wali Kelas dan tanda tangan raport.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={marhalahFilter}
                  onChange={(e) => setMarhalahFilter(e.target.value as 'ALL' | Jenjang)}
                  className="rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs font-semibold text-stone-800"
                >
                  <option value="ALL">Semua Marhalah</option>
                  <option value="Ula">MDT. Ula</option>
                  <option value="Wustho">MDT. Wustho</option>
                </select>

                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama, NIP, atau kelas..."
                    className="w-52 rounded-lg border border-stone-300 pl-8 pr-3 py-2 text-xs focus:border-emerald-700 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {filteredWali.length === 0 ? (
              <div className="p-8 text-center text-sm text-stone-500">
                Belum ada akun Wali Kelas untuk filter yang dipilih. Klik{' '}
                <strong className="text-emerald-800">Tambah Wali Kelas</strong> untuk menambahkan.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-emerald-900 text-xs font-semibold text-amber-100">
                    <tr>
                      <th className="w-12 px-4 py-3 text-center">No</th>
                      <th className="px-4 py-3">ID / NIP / NUPTK</th>
                      <th className="px-4 py-3">Nama Lengkap &amp; Gelar</th>
                      <th className="px-4 py-3 text-center">Marhalah</th>
                      <th className="px-4 py-3 text-center">Kelas Binaan</th>
                      <th className="px-4 py-3 text-center">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-stone-100">
                    {filteredWali.map((u, idx) => {
                      const id = String(pickField(u, ['idUser', 'ID_User', 'id'], ''));
                      const nama = String(pickField(u, ['namaLengkap', 'Nama_Lengkap', 'nama'], '-'));
                      const jen = String(pickField(u, ['jenjang', 'Jenjang'], 'Ula'));
                      const kls = String(pickField(u, ['kelasBinaan', 'Kelas_Binaan', 'kelas'], '-'));
                      return (
                        <tr key={`${id}-${jen}-${kls}-${idx}`} className="hover:bg-stone-50/70">
                          <td className="px-4 py-3 text-center text-stone-500 tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="px-4 py-3 font-mono text-xs text-stone-700">{id}</td>
                          <td className="px-4 py-3 font-semibold text-stone-900">{nama}</td>
                          <td className="px-4 py-3 text-center text-stone-700">MDT. {jen}</td>
                          <td className="px-4 py-3 text-center font-bold text-emerald-900">
                            Kelas {kls}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Aktif
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => openEditModal(u)}
                                className="rounded-lg border border-stone-200 p-1.5 text-stone-600 hover:bg-stone-100"
                                title="Ubah Wali Kelas"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTarget(u)}
                                className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                                title="Hapus Wali Kelas"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {/* MODAL TAMBAH / UBAH WALI KELAS */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4 overflow-y-auto">
          <div className="w-full max-w-md rounded-xl border border-stone-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <h3 className="text-lg font-bold text-stone-900">
                {isEdit ? 'Ubah Data Wali Kelas' : 'Tambah Wali Kelas Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-3.5">
              {!isEdit && existingStaffOptions.length > 0 && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
                  <label className="block text-xs font-bold text-emerald-950 mb-1">
                    Salin NIK &amp; Nama dari Guru/Staf yang Ada (Opsional)
                  </label>
                  <select
                    value=""
                    onChange={(e) => {
                      const picked = existingStaffOptions.find((item) => item.id === e.target.value);
                      if (picked) {
                        setForm((prev) => ({
                          ...prev,
                          idUser: picked.id,
                          namaLengkap: picked.nama,
                        }));
                      }
                    }}
                    className="w-full rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800"
                  >
                    <option value="">-- Pilih guru jika merangkap Wali Kelas --</option>
                    {existingStaffOptions.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.nama} (NIK: {item.id} · {item.roles.join(', ')})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  ID Pengguna / NIK (Angka Saja) *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  required
                  disabled={isEdit}
                  value={form.idUser}
                  onChange={(e) =>
                    setForm({ ...form, idUser: e.target.value.replace(/\D/g, '') })
                  }
                  placeholder="Contoh: 3529010101900001"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 font-mono text-sm tabular-nums disabled:bg-stone-100"
                />
                <p className="mt-1 text-[11px] text-stone-500">
                  Wajib angka saja (seperti NIK). Jika guru juga mengampu mapel, gunakan NIK yang
                  sama tetapi buat kata sandi khusus untuk jabatan Wali Kelas.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Nama Lengkap &amp; Gelar *
                </label>
                <input
                  type="text"
                  required
                  value={form.namaLengkap}
                  onChange={(e) => setForm({ ...form, namaLengkap: e.target.value })}
                  placeholder="Contoh: Ust. Ahmad Fauzan, S.Pd.I"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Kata Sandi Jabatan Wali Kelas {isEdit ? '(kosongkan jika tidak diubah)' : '*'}
                </label>
                <input
                  type="text"
                  required={!isEdit}
                  value={form.password}
                  onChange={(e) => setForm({ ...form, password: e.target.value })}
                  placeholder="Bedakan kata sandi dengan jabatan Guru Mapel/Operator"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Marhalah
                  </label>
                  <select
                    value={form.jenjang}
                    onChange={(e) => {
                      const nextJ = e.target.value as Jenjang;
                      setForm({
                        ...form,
                        jenjang: nextJ,
                        kelasBinaan: getKelasOptions(nextJ)[0],
                      });
                    }}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="Ula">MDT. Ula</option>
                    <option value="Wustho">MDT. Wustho</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Kelas Binaan
                  </label>
                  <select
                    value={form.kelasBinaan}
                    onChange={(e) => setForm({ ...form, kelasBinaan: e.target.value })}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                  >
                    {getKelasOptions(form.jenjang).map((k) => (
                      <option key={k} value={k}>
                        Kelas {k}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Simpan Wali Kelas</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Akun Wali Kelas?"
        description={`Anda yakin ingin menghapus akun Wali Kelas "${String(
          pickField(deleteTarget, ['namaLengkap', 'Nama_Lengkap'], '')
        )}" (${String(pickField(deleteTarget, ['idUser', 'ID_User'], ''))})?`}
        confirmLabel="Hapus Wali Kelas"
        destructive
        loading={deleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
