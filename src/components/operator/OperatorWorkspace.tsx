import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  BookOpen,
  Building2,
  ClipboardList,
  Edit3,
  FileSpreadsheet,
  LayoutDashboard,
  Loader2,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { gasApi } from '../../api';
import type {
  Jenjang,
  MapelRecord,
  SchoolSettings,
  SiswaRecord,
  UserAccountRecord,
  UserRole,
  UserSession,
} from '../../types';
import { getKelasOptions, pickField } from '../../utils/identitas';
import { CetakRaportPage } from '../CetakRaportPage';
import { AlertBanner, ConfirmModal, LoadingState } from '../UiFeedback';
import { IdentitasMadrasahPanel } from './IdentitasMadrasahPanel';
import { PenugasanGuruPanel } from './PenugasanGuruPanel';
import { WaliKelasPanel } from './WaliKelasPanel';

export type OperatorMenu =
  | 'beranda'
  | 'santri'
  | 'mapel'
  | 'wali'
  | 'akun'
  | 'penugasan'
  | 'raport'
  | 'identitas';

export const OPERATOR_MENUS: Array<{
  id: OperatorMenu;
  label: string;
  group: string;
  step?: number;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'beranda',
    label: 'Beranda',
    group: 'Ringkasan',
    desc: 'Statistik dan pintasan alur kerja madrasah',
    icon: LayoutDashboard,
  },
  {
    id: 'identitas',
    label: 'Identitas Madrasah',
    group: '1. Pengaturan Awal',
    step: 1,
    desc: 'Tahun ajaran, semester, kop surat, kepala & logo',
    icon: Building2,
  },
  {
    id: 'mapel',
    label: 'Mata Pelajaran',
    group: '2. Data Master',
    step: 2,
    desc: 'Daftar mapel diniyyah, urutan & KKM Ula/Wustho',
    icon: BookOpen,
  },
  {
    id: 'santri',
    label: 'Data Santri',
    group: '2. Data Master',
    step: 3,
    desc: 'Tambah atau impor massal biodata santri',
    icon: Users,
  },
  {
    id: 'akun',
    label: 'Kelola Akun',
    group: '3. Guru & Akses',
    step: 4,
    desc: 'Kelola akun NIK untuk Operator, Guru & Santri',
    icon: UserCog,
  },
  {
    id: 'wali',
    label: 'Wali Kelas',
    group: '3. Guru & Akses',
    step: 5,
    desc: 'Petakan wali kelas Ula (1–6) & Wustho (1–3)',
    icon: Award,
  },
  {
    id: 'penugasan',
    label: 'Penugasan Guru',
    group: '3. Guru & Akses',
    step: 6,
    desc: 'Bagikan mapel & kelas ampu untuk tiap guru',
    icon: ClipboardList,
  },
  {
    id: 'raport',
    label: 'Cetak Raport',
    group: '4. Laporan & Cetak',
    step: 7,
    desc: 'Pratinjau & cetak raport perorangan atau massal',
    icon: Printer,
  },
];

export const OperatorWorkspace: React.FC<{
  user: UserSession;
  activeMenu: OperatorMenu;
  onNavigateMenu: (menu: OperatorMenu) => void;
  settings: SchoolSettings;
  onSettingsUpdated: (s: SchoolSettings) => void;
}> = ({ user, activeMenu, onNavigateMenu, settings, onSettingsUpdated }) => {
  // Dashboard Stats
  const [stats, setStats] = useState<Record<string, unknown> | null>(null);
  const [loadingStats, setLoadingStats] = useState(false);

  // Shared Feedback
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Santri State
  const [santriJenjang, setSantriJenjang] = useState<string>('Ula');
  const [santriKelas, setSantriKelas] = useState<string>('1');
  const [santriSearch, setSantriSearch] = useState('');
  const [santriList, setSantriList] = useState<SiswaRecord[]>([]);
  const [loadingSantri, setLoadingSantri] = useState(false);
  const [santriModalOpen, setSantriModalOpen] = useState(false);
  const [santriIsEdit, setSantriIsEdit] = useState(false);
  const [santriForm, setSantriForm] = useState<SiswaRecord>({
    NISN: '',
    Nama_Siswa: '',
    Jenis_Kelamin: 'L',
    Tempat_Lahir: '',
    Tanggal_Lahir: '',
    Jenjang: 'Ula',
    Kelas: '1',
    Nama_Ortu: '',
    Alamat: '',
    Tahun_Ajaran: settings.Tahun_Ajaran || '2025/2026',
    Semester: settings.Semester || 'Ganjil',
  });
  const [savingSantri, setSavingSantri] = useState(false);
  const [deleteSantriTarget, setDeleteSantriTarget] = useState<SiswaRecord | null>(null);
  const [deletingSantri, setDeletingSantri] = useState(false);

  // Batch Import Santri State
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [importText, setImportText] = useState('');
  const [autoCreateAccounts, setAutoCreateAccounts] = useState(true);
  const [importingBatch, setImportingBatch] = useState(false);

  // Selected NISN for Cetak Raport
  const [selectedRaportNisn, setSelectedRaportNisn] = useState<string>('');

  // Mapel State
  const [mapelJenjang, setMapelJenjang] = useState<Jenjang>('Ula');
  const [mapelList, setMapelList] = useState<MapelRecord[]>([]);
  const [loadingMapel, setLoadingMapel] = useState(false);
  const [mapelModalOpen, setMapelModalOpen] = useState(false);
  const [mapelIsEdit, setMapelIsEdit] = useState(false);
  const [mapelForm, setMapelForm] = useState<MapelRecord>({
    Kode_Mapel: '',
    Nama_Mapel: '',
    Jenjang: 'Ula',
    KKM: 70,
    Urutan: 1,
  });
  const [savingMapel, setSavingMapel] = useState(false);
  const [deleteMapelTarget, setDeleteMapelTarget] = useState<MapelRecord | null>(null);
  const [deletingMapel, setDeletingMapel] = useState(false);

  // Users / Akun State
  const [usersList, setUsersList] = useState<UserAccountRecord[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);
  const [userRoleFilter, setUserRoleFilter] = useState<string>('ALL');
  const [userSearch, setUserSearch] = useState('');
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [userIsEdit, setUserIsEdit] = useState(false);
  const [userForm, setUserForm] = useState<UserAccountRecord>({
    idUser: '',
    namaLengkap: '',
    password: '',
    role: 'Guru Mapel',
    jenjang: 'Ula',
    kelasBinaan: '1',
  });
  const [savingUser, setSavingUser] = useState(false);
  const [deleteUserTarget, setDeleteUserTarget] = useState<UserAccountRecord | null>(null);
  const [deletingUser, setDeletingUser] = useState(false);

  // Load Beranda Stats
  const loadStats = useCallback(async () => {
    setLoadingStats(true);
    setError('');
    try {
      const res = await gasApi.getDashboardStats(user);
      setStats((res.stats as Record<string, unknown>) || {});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat statistik beranda.');
    } finally {
      setLoadingStats(false);
    }
  }, [user]);

  // Load Santri
  const loadSantri = useCallback(async () => {
    setLoadingSantri(true);
    setError('');
    try {
      const res = await gasApi.getSiswa(user, {
        jenjang: santriJenjang,
        kelas: santriKelas,
      });
      setSantriList((Array.isArray(res.data) ? res.data : []) as SiswaRecord[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat data santri.');
    } finally {
      setLoadingSantri(false);
    }
  }, [user, santriJenjang, santriKelas]);

  // Load Mapel
  const loadMapel = useCallback(async () => {
    setLoadingMapel(true);
    setError('');
    try {
      const res = await gasApi.getMapel(user, mapelJenjang);
      setMapelList((Array.isArray(res.data) ? res.data : []) as MapelRecord[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat mata pelajaran.');
    } finally {
      setLoadingMapel(false);
    }
  }, [user, mapelJenjang]);

  // Load Users
  const loadUsers = useCallback(async () => {
    setLoadingUsers(true);
    setError('');
    try {
      const res = await gasApi.getUsers(user);
      setUsersList((Array.isArray(res.data) ? res.data : []) as UserAccountRecord[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat daftar akun pengguna.');
    } finally {
      setLoadingUsers(false);
    }
  }, [user]);

  useEffect(() => {
    setError('');
    setSuccess('');
    if (activeMenu === 'beranda') loadStats();
    if (activeMenu === 'santri') loadSantri();
    if (activeMenu === 'mapel') loadMapel();
    if (activeMenu === 'akun') loadUsers();
  }, [activeMenu, loadStats, loadSantri, loadMapel, loadUsers]);

  // Santri Handlers
  const openAddSantri = () => {
    setSantriIsEdit(false);
    setSantriForm({
      NISN: '',
      Nama_Siswa: '',
      Jenis_Kelamin: 'L',
      Tempat_Lahir: '',
      Tanggal_Lahir: '',
      Jenjang: santriJenjang || 'Ula',
      Kelas: santriKelas || '1',
      Nama_Ortu: '',
      Alamat: '',
      Tahun_Ajaran: settings.Tahun_Ajaran || '2025/2026',
      Semester: settings.Semester || 'Ganjil',
    });
    setSantriModalOpen(true);
  };

  const openEditSantri = (row: SiswaRecord) => {
    setSantriIsEdit(true);
    setSantriForm({
      NISN: String(pickField(row, ['NISN', 'nisn'], '')),
      Nama_Siswa: String(pickField(row, ['Nama_Siswa', 'namaSiswa', 'Nama'], '')),
      Jenis_Kelamin: String(pickField(row, ['Jenis_Kelamin', 'jenisKelamin', 'JK'], 'L')),
      Tempat_Lahir: String(pickField(row, ['Tempat_Lahir', 'tempatLahir'], '')),
      Tanggal_Lahir: String(pickField(row, ['Tanggal_Lahir', 'tanggalLahir'], '')),
      Jenjang: String(pickField(row, ['Jenjang', 'jenjang'], santriJenjang)),
      Kelas: String(pickField(row, ['Kelas', 'kelas'], santriKelas)),
      Nama_Ortu: String(pickField(row, ['Nama_Ortu', 'namaOrtu'], '')),
      Alamat: String(pickField(row, ['Alamat', 'alamat'], '')),
      Tahun_Ajaran: String(
        pickField(row, ['Tahun_Ajaran', 'tahunAjaran'], settings.Tahun_Ajaran || '2025/2026')
      ),
      Semester: String(pickField(row, ['Semester', 'semester'], settings.Semester || 'Ganjil')),
    });
    setSantriModalOpen(true);
  };

  const handleSaveSantri = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanNisn = santriForm.NISN.trim();
    if (!cleanNisn || !santriForm.Nama_Siswa.trim()) {
      setError('NISN / NIK dan Nama Santri wajib diisi.');
      return;
    }
    if (!/^\d+$/.test(cleanNisn)) {
      setError('NISN / NIK Santri harus berupa angka saja.');
      return;
    }
    setSavingSantri(true);
    setError('');
    setSuccess('');
    try {
      const res = await gasApi.saveSiswa(
        user,
        { ...santriForm, NISN: cleanNisn, Nama_Siswa: santriForm.Nama_Siswa.trim() },
        santriIsEdit
      );
      setSuccess(res.message || 'Data santri berhasil disimpan.');
      setSantriModalOpen(false);
      await loadSantri();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan data santri.');
    } finally {
      setSavingSantri(false);
    }
  };

  const handleDeleteSantri = async () => {
    if (!deleteSantriTarget) return;
    setDeletingSantri(true);
    setError('');
    setSuccess('');
    try {
      const nisn = String(pickField(deleteSantriTarget, ['NISN', 'nisn'], ''));
      const ta = String(
        pickField(deleteSantriTarget, ['Tahun_Ajaran', 'tahunAjaran'], settings.Tahun_Ajaran || '')
      );
      const sem = String(
        pickField(deleteSantriTarget, ['Semester', 'semester'], settings.Semester || '')
      );
      const res = await gasApi.deleteSiswa(user, nisn, ta, sem);
      setSuccess(res.message || 'Data santri berhasil dihapus.');
      setDeleteSantriTarget(null);
      await loadSantri();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus data santri.');
    } finally {
      setDeletingSantri(false);
    }
  };

  // Parse CSV/TSV rows for batch import
  const parsedImportRows = useMemo(() => {
    const lines = importText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return [];

    const firstDelimiter = lines[0].includes('\t')
      ? '\t'
      : lines[0].includes(';')
        ? ';'
        : ',';
    const splitLine = (line: string) =>
      line.split(firstDelimiter).map((cell) => cell.trim().replace(/^"|"$/g, ''));

    const firstCols = splitLine(lines[0]).map((c) => c.toLowerCase());
    const hasHeader =
      firstCols.some((c) => c.includes('nisn')) || firstCols.some((c) => c.includes('nama'));

    const dataLines = hasHeader ? lines.slice(1) : lines;
    return dataLines
      .map((line) => {
        const cols = splitLine(line);
        if (!cols[0] && !cols[1]) return null;
        return {
          NISN: cols[0] || '',
          Nama_Siswa: cols[1] || '',
          Jenjang: cols[2] || santriJenjang || 'Ula',
          Kelas: cols[3] || santriKelas || '1',
          Jenis_Kelamin: cols[4] || 'L',
          Tempat_Lahir: cols[5] || '',
          Tanggal_Lahir: cols[6] || '',
          Nama_Ortu: cols[7] || '',
          Alamat: cols[8] || '',
          Tahun_Ajaran: settings.Tahun_Ajaran || '2025/2026',
          Semester: settings.Semester || 'Ganjil',
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null && Boolean(r.NISN) && Boolean(r.Nama_Siswa));
  }, [importText, santriJenjang, santriKelas, settings.Tahun_Ajaran, settings.Semester]);

  const handleCsvFileUpload = (file?: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setImportText(String(reader.result || ''));
    };
    reader.readAsText(file);
  };

  const handleExecuteBatchImport = async () => {
    if (parsedImportRows.length === 0) {
      setError('Tidak ada baris data valid untuk diimpor.');
      return;
    }
    setImportingBatch(true);
    setError('');
    setSuccess('');
    try {
      const res = await gasApi.importSiswaBatch(user, parsedImportRows, autoCreateAccounts);
      setSuccess(
        res.message || `Berhasil mengimpor ${parsedImportRows.length} data santri ke database.`
      );
      setImportModalOpen(false);
      setImportText('');
      await loadSantri();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal melakukan impor massal santri.');
    } finally {
      setImportingBatch(false);
    }
  };

  const openOperatorRaportPreview = (nisn: string) => {
    setSelectedRaportNisn(nisn);
    onNavigateMenu('raport');
  };

  // Mapel Handlers
  const openAddMapel = () => {
    setMapelIsEdit(false);
    setMapelForm({
      Kode_Mapel: '',
      Nama_Mapel: '',
      Jenjang: mapelJenjang,
      KKM: 70,
      Urutan: mapelList.length + 1,
    });
    setMapelModalOpen(true);
  };

  const openEditMapel = (m: MapelRecord) => {
    setMapelIsEdit(true);
    setMapelForm({
      Kode_Mapel: String(pickField(m, ['Kode_Mapel', 'kodeMapel', 'kode'], '')),
      Nama_Mapel: String(pickField(m, ['Nama_Mapel', 'namaMapel', 'nama'], '')),
      Jenjang: String(pickField(m, ['Jenjang', 'jenjang'], mapelJenjang)),
      KKM: Number(pickField(m, ['KKM', 'kkm'], 70)) || 70,
      Urutan: Number(pickField(m, ['Urutan', 'urutan'], 1)) || 1,
    });
    setMapelModalOpen(true);
  };

  const handleSaveMapel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mapelForm.Kode_Mapel.trim() || !mapelForm.Nama_Mapel.trim()) {
      setError('Kode Mapel dan Nama Mata Pelajaran wajib diisi.');
      return;
    }
    setSavingMapel(true);
    setError('');
    setSuccess('');
    try {
      const res = await gasApi.saveMapel(user, mapelForm, mapelIsEdit);
      setSuccess(res.message || 'Mata pelajaran berhasil disimpan.');
      setMapelModalOpen(false);
      await loadMapel();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan mata pelajaran.');
    } finally {
      setSavingMapel(false);
    }
  };

  const handleDeleteMapel = async () => {
    if (!deleteMapelTarget) return;
    setDeletingMapel(true);
    setError('');
    setSuccess('');
    try {
      const kode = String(pickField(deleteMapelTarget, ['Kode_Mapel', 'kodeMapel', 'kode'], ''));
      const res = await gasApi.deleteMapel(user, kode);
      setSuccess(res.message || 'Mata pelajaran berhasil dihapus.');
      setDeleteMapelTarget(null);
      await loadMapel();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus mata pelajaran.');
    } finally {
      setDeletingMapel(false);
    }
  };

  // User Handlers
  const openAddUser = () => {
    setUserIsEdit(false);
    setUserForm({
      idUser: '',
      namaLengkap: '',
      password: '',
      role: 'Guru Mapel',
      jenjang: 'Ula',
      kelasBinaan: '1',
    });
    setUserModalOpen(true);
  };

  const openEditUser = (u: UserAccountRecord) => {
    setUserIsEdit(true);
    setUserForm({
      idUser: String(pickField(u, ['idUser', 'ID_User', 'id'], '')),
      namaLengkap: String(pickField(u, ['namaLengkap', 'Nama_Lengkap', 'nama'], '')),
      password: String(pickField(u, ['password', 'Password'], '')),
      role: String(pickField(u, ['role', 'Role'], 'Guru Mapel')) as UserRole,
      jenjang: String(pickField(u, ['jenjang', 'Jenjang'], 'Ula')),
      kelasBinaan: String(pickField(u, ['kelasBinaan', 'Kelas_Binaan', 'kelas'], '1')),
    });
    setUserModalOpen(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanId = userForm.idUser.trim();
    if (!cleanId || !userForm.namaLengkap.trim()) {
      setError('ID Pengguna (angka NIK/NISN) dan Nama Lengkap wajib diisi.');
      return;
    }
    if (!/^\d+$/.test(cleanId)) {
      setError('ID Pengguna harus berupa angka saja (seperti nomor NIK/NISN).');
      return;
    }
    if (!userIsEdit && !userForm.password) {
      setError('Kata sandi wajib diisi untuk akun baru.');
      return;
    }
    setSavingUser(true);
    setError('');
    setSuccess('');
    try {
      const payload: UserAccountRecord = {
        ...userForm,
        idUser: cleanId,
        namaLengkap: userForm.namaLengkap.trim(),
      };
      const res = await gasApi.saveUser(user, payload, userIsEdit);
      setSuccess(res.message || 'Akun pengguna berhasil disimpan.');
      setUserModalOpen(false);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan akun pengguna.');
    } finally {
      setSavingUser(false);
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteUserTarget) return;
    setDeletingUser(true);
    setError('');
    setSuccess('');
    try {
      const id = String(pickField(deleteUserTarget, ['idUser', 'ID_User', 'id'], ''));
      const res = await gasApi.deleteUser(user, id);
      setSuccess(res.message || 'Akun pengguna berhasil dihapus.');
      setDeleteUserTarget(null);
      await loadUsers();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus akun pengguna.');
    } finally {
      setDeletingUser(false);
    }
  };

  const filteredSantri = useMemo(() => {
    const q = santriSearch.trim().toLowerCase();
    if (!q) return santriList;
    return santriList.filter((s) => {
      const nama = String(pickField(s, ['Nama_Siswa', 'namaSiswa', 'Nama'], '')).toLowerCase();
      const nisn = String(pickField(s, ['NISN', 'nisn'], '')).toLowerCase();
      return nama.includes(q) || nisn.includes(q);
    });
  }, [santriList, santriSearch]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return usersList.filter((u) => {
      const role = String(pickField(u, ['role', 'Role'], ''));
      const id = String(pickField(u, ['idUser', 'ID_User', 'id'], '')).toLowerCase();
      const nama = String(pickField(u, ['namaLengkap', 'Nama_Lengkap', 'nama'], '')).toLowerCase();
      const matchRole = userRoleFilter === 'ALL' || role === userRoleFilter;
      const matchQuery = !q || id.includes(q) || nama.includes(q);
      return matchRole && matchQuery;
    });
  }, [usersList, userRoleFilter, userSearch]);

  const existingStaffAccounts = useMemo(() => {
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

  return (
    <div className="space-y-6">
      {error && (
        <AlertBanner
          type="error"
          message={error}
          onDismiss={() => setError('')}
          className="no-print"
        />
      )}
      {success && (
        <AlertBanner
          type="success"
          message={success}
          onDismiss={() => setSuccess('')}
          className="no-print"
        />
      )}

      {/* 1. BERANDA */}
      {activeMenu === 'beranda' && (
        <div className="space-y-6">
          <div className="overflow-hidden rounded-2xl border border-emerald-900/20 bg-gradient-to-r from-emerald-950 via-emerald-800 to-teal-900 px-5 py-5 text-white shadow-sm pesantren-pattern">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold text-amber-300">
                  Assalamu&apos;alaikum, {user.namaLengkap}
                </p>
                <h2 className="mt-0.5 text-xl font-extrabold text-white sm:text-2xl">
                  Ringkasan Madrasah
                </h2>
                <p className="mt-0.5 text-sm text-emerald-100/90">
                  Tahun Ajaran {settings.Tahun_Ajaran || '-'} · Semester {settings.Semester || '-'}
                </p>
              </div>
              <button
                type="button"
                onClick={loadStats}
                disabled={loadingStats}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/40 bg-emerald-950/50 px-3.5 py-2 text-sm font-semibold text-amber-200 hover:bg-emerald-900"
              >
                <RefreshCw className={`h-4 w-4 ${loadingStats ? 'animate-spin' : ''}`} />
                <span>Muat Ulang</span>
              </button>
            </div>
          </div>

          {loadingStats ? (
            <LoadingState label="Memuat statistik madrasah..." />
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {[
                  {
                    label: 'Total Santri',
                    value: pickField<string | number>(
                      stats,
                      ['totalSiswa', 'totalSantri', 'siswa', 'jumlahSiswa'],
                      '0'
                    ),
                    sub: 'MDT. Ula & Wustho',
                    topBar: 'from-emerald-700 to-emerald-500',
                    iconBg: 'bg-emerald-100 text-emerald-800',
                    Icon: Users,
                  },
                  {
                    label: 'Total Mata Pelajaran',
                    value: pickField<string | number>(
                      stats,
                      ['totalMapel', 'mapel', 'jumlahMapel'],
                      '0'
                    ),
                    sub: 'Kurikulum Diniyyah',
                    topBar: 'from-amber-500 to-yellow-400',
                    iconBg: 'bg-amber-100 text-amber-800',
                    Icon: BookOpen,
                  },
                  {
                    label: 'Total Akun Pengguna',
                    value: pickField<string | number>(
                      stats,
                      ['totalUsers', 'totalAkun', 'users', 'totalGuru'],
                      '0'
                    ),
                    sub: 'Operator, Wali, Guru & Santri',
                    topBar: 'from-teal-700 to-emerald-500',
                    iconBg: 'bg-teal-100 text-teal-800',
                    Icon: UserCog,
                  },
                  {
                    label: 'Total Guru / Wali',
                    value: pickField<string | number>(
                      stats,
                      ['totalGuru', 'guru', 'jumlahGuru'],
                      pickField<string | number>(stats, ['totalWaliKelas', 'waliKelas'], '-')
                    ),
                    sub: 'Tenaga Pendidik',
                    topBar: 'from-amber-600 to-emerald-700',
                    iconBg: 'bg-yellow-100 text-amber-900',
                    Icon: ClipboardList,
                  },
                ].map((card) => {
                  const Icon = card.Icon;
                  return (
                    <div
                      key={card.label}
                      className="overflow-hidden rounded-2xl border border-emerald-900/10 bg-white shadow-sm"
                    >
                      <div className={`h-1.5 w-full bg-gradient-to-r ${card.topBar}`} />
                      <div className="p-5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="text-xs font-bold text-stone-600">{card.label}</p>
                          <span className={`rounded-lg p-2 ${card.iconBg}`}>
                            <Icon className="h-4 w-4" />
                          </span>
                        </div>
                        <p className="mt-2 text-3xl font-extrabold text-emerald-950 tabular-nums">
                          {String(card.value)}
                        </p>
                        <p className="mt-1 text-xs text-stone-500">{card.sub}</p>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 shadow-sm">
                <div className="mb-3">
                  <h3 className="text-base font-extrabold text-emerald-950">
                    Alur Kerja &amp; Akses Cepat Operator
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    Ikuti urutan langkah dari kiri ke kanan untuk menyiapkan data madrasah hingga
                    cetak raport.
                  </p>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {OPERATOR_MENUS.filter((m) => m.id !== 'beranda').map((m) => {
                    const Icon = m.icon;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onNavigateMenu(m.id)}
                        className="flex items-start gap-3 rounded-xl border border-emerald-200/80 bg-gradient-to-br from-emerald-50/60 to-amber-50/40 p-4 text-left transition-all hover:border-emerald-700 hover:shadow-sm"
                      >
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-800 to-emerald-950 text-amber-300 shadow-xs">
                          <Icon className="h-5 w-5" />
                        </div>
                        <div className="min-w-0">
                          <span className="block text-sm font-bold text-emerald-950">
                            {m.step ? `${m.step}. ` : ''}
                            {m.label}
                          </span>
                          <span className="mt-0.5 block text-xs text-stone-600 leading-snug">
                            {m.desc}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* 2. DATA SANTRI */}
      {activeMenu === 'santri' && (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-emerald-900/20 bg-white shadow-sm">
            <div className="bg-gradient-to-r from-emerald-950 via-emerald-800 to-teal-900 px-5 py-5 text-white pesantren-pattern">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-semibold text-amber-300">Manajemen Santri</p>
                  <h2 className="mt-0.5 text-xl font-extrabold text-white sm:text-2xl">
                    Data Santri
                  </h2>
                  <p className="text-sm text-emerald-100/90">
                    Kelola santri MDT. Ula (Kelas 1–6) dan MDT. Wustho (Kelas 1–3).
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setImportModalOpen(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300/40 bg-emerald-950/50 px-3.5 py-2 text-sm font-semibold text-amber-200 hover:bg-emerald-900"
                  >
                    <FileSpreadsheet className="h-4 w-4" />
                    <span>Impor Massal</span>
                  </button>
                  <button
                    type="button"
                    onClick={openAddSantri}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-300 px-4 py-2 text-sm font-bold text-emerald-950 shadow-sm hover:from-amber-300 hover:to-yellow-200"
                  >
                    <Plus className="h-4 w-4" />
                    <span>Tambah Santri</span>
                  </button>
                </div>
              </div>
            </div>

            <div className="p-5">

            <div className="grid grid-cols-1 gap-3 border-t border-stone-100 pt-4 sm:grid-cols-4">
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Marhalah</label>
                <select
                  value={santriJenjang}
                  onChange={(e) => {
                    const nextJ = e.target.value;
                    setSantriJenjang(nextJ);
                    setSantriKelas(getKelasOptions(nextJ)[0]);
                  }}
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="Ula">MDT. Ula</option>
                  <option value="Wustho">MDT. Wustho</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">Kelas</label>
                <select
                  value={santriKelas}
                  onChange={(e) => setSantriKelas(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="">Semua Kelas</option>
                  {getKelasOptions(santriJenjang).map((k) => (
                    <option key={k} value={k}>
                      Kelas {k}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Cari Santri
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    value={santriSearch}
                    onChange={(e) => setSantriSearch(e.target.value)}
                    placeholder="Cari nama atau NISN..."
                    className="w-full rounded-lg border border-stone-300 pl-9 pr-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
              </div>
            </div>
            </div>
          </div>

          {loadingSantri ? (
            <LoadingState label="Memuat data santri..." />
          ) : (
            <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
              {filteredSantri.length === 0 ? (
                <div className="p-8 text-center text-sm text-stone-500">
                  Belum ada data santri untuk filter yang dipilih.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-emerald-900 text-xs font-semibold text-amber-100">
                      <tr>
                        <th className="w-12 px-4 py-3 text-center">No</th>
                        <th className="px-4 py-3">NISN</th>
                        <th className="px-4 py-3">Nama Santri</th>
                        <th className="px-4 py-3 text-center">L/P</th>
                        <th className="px-4 py-3">Marhalah / Kelas</th>
                        <th className="px-4 py-3">Orang Tua/Wali</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {filteredSantri.map((s, idx) => {
                        const nisn = String(pickField(s, ['NISN', 'nisn'], ''));
                        const nama = String(pickField(s, ['Nama_Siswa', 'namaSiswa', 'Nama'], '-'));
                        const jk = String(pickField(s, ['Jenis_Kelamin', 'jenisKelamin', 'JK'], '-'));
                        const jen = String(pickField(s, ['Jenjang', 'jenjang'], santriJenjang));
                        const kls = String(pickField(s, ['Kelas', 'kelas'], santriKelas));
                        const ortu = String(pickField(s, ['Nama_Ortu', 'namaOrtu'], '-'));
                        return (
                          <tr key={nisn || idx} className="hover:bg-stone-50/70">
                            <td className="px-4 py-3 text-center text-stone-500 tabular-nums">
                              {idx + 1}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-stone-600 tabular-nums">
                              {nisn}
                            </td>
                            <td className="px-4 py-3 font-semibold text-stone-900">{nama}</td>
                            <td className="px-4 py-3 text-center text-stone-600">{jk}</td>
                            <td className="px-4 py-3 text-stone-700">
                              MDT. {jen} · Kls {kls}
                            </td>
                            <td className="px-4 py-3 text-stone-600">{ortu}</td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openOperatorRaportPreview(nisn)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-50"
                                  title="Cetak Raport"
                                >
                                  <Printer className="h-3.5 w-3.5" />
                                  <span className="hidden sm:inline">Raport</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditSantri(s)}
                                  className="rounded-lg border border-stone-200 p-1.5 text-stone-600 hover:bg-stone-100"
                                  title="Ubah Santri"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteSantriTarget(s)}
                                  className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                                  title="Hapus Santri"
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
            </div>
          )}
        </div>
      )}

      {/* 3. MATA PELAJARAN */}
      {activeMenu === 'mapel' && (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-emerald-900/20 bg-gradient-to-r from-emerald-950 via-emerald-800 to-teal-900 px-5 py-5 text-white shadow-sm pesantren-pattern">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-xs font-semibold text-amber-300">Kurikulum Madrasah</p>
                <h2 className="mt-0.5 text-xl font-extrabold text-white sm:text-2xl">
                  Mata Pelajaran Diniyyah
                </h2>
                <p className="text-sm text-emerald-100/90">
                  Bersifat fleksibel &amp; opsional: bebas tambah, ubah KKM/urutan, atau hapus mata
                  pelajaran sesuai kurikulum madrasah.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-lg border border-amber-300/40 bg-emerald-950/60 p-1">
                  {(['Ula', 'Wustho'] as Jenjang[]).map((j) => (
                    <button
                      key={j}
                      type="button"
                      onClick={() => setMapelJenjang(j)}
                      className={`rounded-md px-3 py-1.5 text-xs font-bold transition-colors ${
                        mapelJenjang === j
                          ? 'bg-amber-400 text-emerald-950'
                          : 'text-emerald-100 hover:text-white'
                      }`}
                    >
                      MDT. {j}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={openAddMapel}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-300 px-4 py-2 text-sm font-bold text-emerald-950 shadow-sm hover:from-amber-300 hover:to-yellow-200"
                >
                  <Plus className="h-4 w-4" />
                  <span>Tambah Mapel</span>
                </button>
              </div>
            </div>
          </div>

          {loadingMapel ? (
            <LoadingState label="Memuat daftar mata pelajaran..." />
          ) : (
            <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
              {mapelList.length === 0 ? (
                <div className="p-8 text-center text-sm text-stone-500">
                  Belum ada mata pelajaran untuk MDT. {mapelJenjang}.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-emerald-900 text-xs font-semibold text-amber-100">
                      <tr>
                        <th className="w-16 px-4 py-3 text-center">Urut</th>
                        <th className="px-4 py-3">Kode Mapel</th>
                        <th className="px-4 py-3">Nama Mata Pelajaran</th>
                        <th className="px-4 py-3 text-center">Marhalah</th>
                        <th className="px-4 py-3 text-center">KKM</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {mapelList.map((m, idx) => {
                        const kode = String(pickField(m, ['Kode_Mapel', 'kodeMapel', 'kode'], ''));
                        const nama = String(pickField(m, ['Nama_Mapel', 'namaMapel', 'nama'], '-'));
                        const jen = String(pickField(m, ['Jenjang', 'jenjang'], mapelJenjang));
                        const kkm = pickField<number | string>(m, ['KKM', 'kkm'], 70);
                        const urut = pickField<number | string>(m, ['Urutan', 'urutan'], idx + 1);
                        return (
                          <tr key={kode || idx} className="hover:bg-stone-50/70">
                            <td className="px-4 py-3 text-center text-stone-500 tabular-nums">
                              {urut}
                            </td>
                            <td className="px-4 py-3 font-mono text-xs text-stone-700">{kode}</td>
                            <td className="px-4 py-3 font-semibold text-stone-900">{nama}</td>
                            <td className="px-4 py-3 text-center text-stone-600">MDT. {jen}</td>
                            <td className="px-4 py-3 text-center font-bold tabular-nums text-emerald-800">
                              {kkm}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditMapel(m)}
                                  className="rounded-lg border border-stone-200 p-1.5 text-stone-600 hover:bg-stone-100"
                                  title="Ubah Mapel"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteMapelTarget(m)}
                                  className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                                  title="Hapus Mapel"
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
            </div>
          )}
        </div>
      )}

      {/* 4. KELOLA AKUN */}
      {activeMenu === 'akun' && (
        <div className="space-y-4">
          <div className="overflow-hidden rounded-2xl border border-emerald-900/20 bg-white shadow-sm">
            <div className="bg-gradient-to-r from-emerald-950 via-emerald-800 to-teal-900 px-5 py-5 text-white pesantren-pattern">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-semibold text-amber-300">Manajemen Akses</p>
                  <h2 className="mt-0.5 text-xl font-extrabold text-white sm:text-2xl">
                    Kelola Akun Pengguna
                  </h2>
                  <p className="text-sm text-emerald-100/90">
                    Atur akun Operator, Wali Kelas, Guru Mapel, dan Santri.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openAddUser}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-r from-amber-400 to-yellow-300 px-4 py-2 text-sm font-bold text-emerald-950 shadow-sm hover:from-amber-300 hover:to-yellow-200"
                >
                  <Plus className="h-4 w-4" />
                  <span>Tambah Akun</span>
                </button>
              </div>
            </div>

            <div className="p-5">

            <div className="grid grid-cols-1 gap-3 border-t border-stone-100 pt-4 sm:grid-cols-3">
              <div>
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Filter Peran
                </label>
                <select
                  value={userRoleFilter}
                  onChange={(e) => setUserRoleFilter(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="ALL">Semua Peran</option>
                  <option value="Operator">Operator</option>
                  <option value="Wali Kelas">Wali Kelas</option>
                  <option value="Guru Mapel">Guru Mapel</option>
                  <option value="Santri">Santri</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-stone-600 mb-1">
                  Cari Akun
                </label>
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                  <input
                    type="text"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Cari ID pengguna atau nama lengkap..."
                    className="w-full rounded-lg border border-stone-300 pl-9 pr-3 py-2 text-sm focus:border-emerald-700 focus:outline-none"
                  />
                </div>
              </div>
            </div>
            </div>
          </div>

          {loadingUsers ? (
            <LoadingState label="Memuat daftar akun..." />
          ) : (
            <div className="overflow-hidden rounded-xl border border-stone-200 bg-white">
              {filteredUsers.length === 0 ? (
                <div className="p-8 text-center text-sm text-stone-500">
                  Tidak ada akun yang cocok dengan filter.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-emerald-900 text-xs font-semibold text-amber-100">
                      <tr>
                        <th className="px-4 py-3">ID Pengguna</th>
                        <th className="px-4 py-3">Nama Lengkap</th>
                        <th className="px-4 py-3">Peran</th>
                        <th className="px-4 py-3">Marhalah / Kelas Binaan</th>
                        <th className="px-4 py-3 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-stone-100">
                      {filteredUsers.map((u, idx) => {
                        const id = String(pickField(u, ['idUser', 'ID_User', 'id'], ''));
                        const nama = String(pickField(u, ['namaLengkap', 'Nama_Lengkap', 'nama'], '-'));
                        const role = String(pickField(u, ['role', 'Role'], '-'));
                        const jen = String(pickField(u, ['jenjang', 'Jenjang'], ''));
                        const kls = String(pickField(u, ['kelasBinaan', 'Kelas_Binaan', 'kelas'], ''));
                        return (
                          <tr key={`${id}-${role}-${idx}`} className="hover:bg-stone-50/70">
                            <td className="px-4 py-3 font-mono text-xs text-stone-700">{id}</td>
                            <td className="px-4 py-3 font-semibold text-stone-900">{nama}</td>
                            <td className="px-4 py-3 text-stone-700">{role}</td>
                            <td className="px-4 py-3 text-stone-600">
                              {jen ? `MDT. ${jen}${kls ? ` · Kelas ${kls}` : ''}` : '-'}
                            </td>
                            <td className="px-4 py-3">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditUser(u)}
                                  className="rounded-lg border border-stone-200 p-1.5 text-stone-600 hover:bg-stone-100"
                                  title="Ubah Akun"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteUserTarget(u)}
                                  className="rounded-lg border border-red-200 p-1.5 text-red-600 hover:bg-red-50"
                                  title="Hapus Akun"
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
            </div>
          )}
        </div>
      )}

      {/* 4B. WALI KELAS */}
      {activeMenu === 'wali' && <WaliKelasPanel user={user} />}

      {/* 5. PENUGASAN GURU */}
      {activeMenu === 'penugasan' && <PenugasanGuruPanel user={user} />}

      {/* 6. CETAK RAPORT */}
      {activeMenu === 'raport' && (
        <CetakRaportPage
          user={user}
          settings={settings}
          initialNisn={selectedRaportNisn}
        />
      )}

      {/* 7. IDENTITAS MADRASAH */}
      {activeMenu === 'identitas' && (
        <IdentitasMadrasahPanel
          user={user}
          initialSettings={settings}
          onSettingsSaved={onSettingsUpdated}
        />
      )}

      {/* MODAL: ADD / EDIT SANTRI */}
      {santriModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-xl border border-stone-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <h3 className="text-lg font-bold text-stone-900">
                {santriIsEdit ? 'Ubah Data Santri' : 'Tambah Santri Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setSantriModalOpen(false)}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100 hover:text-stone-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSantri} className="mt-4 space-y-3.5">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    NISN / NIK Santri (Angka) *
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    required
                    disabled={santriIsEdit}
                    value={santriForm.NISN}
                    onChange={(e) =>
                      setSantriForm({ ...santriForm, NISN: e.target.value.replace(/\D/g, '') })
                    }
                    placeholder="Contoh: 0123456789"
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 font-mono text-sm tabular-nums disabled:bg-stone-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Nama Lengkap *
                  </label>
                  <input
                    type="text"
                    required
                    value={santriForm.Nama_Siswa}
                    onChange={(e) =>
                      setSantriForm({ ...santriForm, Nama_Siswa: e.target.value })
                    }
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Marhalah
                  </label>
                  <select
                    value={santriForm.Jenjang}
                    onChange={(e) => {
                      const nextJ = e.target.value;
                      setSantriForm({
                        ...santriForm,
                        Jenjang: nextJ,
                        Kelas: getKelasOptions(nextJ)[0],
                      });
                    }}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="Ula">Ula</option>
                    <option value="Wustho">Wustho</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Kelas</label>
                  <select
                    value={santriForm.Kelas}
                    onChange={(e) => setSantriForm({ ...santriForm, Kelas: e.target.value })}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                  >
                    {getKelasOptions(santriForm.Jenjang).map((k) => (
                      <option key={k} value={k}>
                        Kelas {k}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Jenis Kelamin
                  </label>
                  <select
                    value={santriForm.Jenis_Kelamin || 'L'}
                    onChange={(e) =>
                      setSantriForm({ ...santriForm, Jenis_Kelamin: e.target.value })
                    }
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="L">Laki-laki (Putra)</option>
                    <option value="P">Perempuan (Putri)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Nama Orang Tua/Wali
                  </label>
                  <input
                    type="text"
                    value={santriForm.Nama_Ortu || ''}
                    onChange={(e) =>
                      setSantriForm({ ...santriForm, Nama_Ortu: e.target.value })
                    }
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Tempat Lahir
                  </label>
                  <input
                    type="text"
                    value={santriForm.Tempat_Lahir || ''}
                    onChange={(e) =>
                      setSantriForm({ ...santriForm, Tempat_Lahir: e.target.value })
                    }
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Tanggal Lahir
                  </label>
                  <input
                    type="text"
                    value={santriForm.Tanggal_Lahir || ''}
                    onChange={(e) =>
                      setSantriForm({ ...santriForm, Tanggal_Lahir: e.target.value })
                    }
                    placeholder="Contoh: 12 Mei 2014"
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Alamat</label>
                <input
                  type="text"
                  value={santriForm.Alamat || ''}
                  onChange={(e) => setSantriForm({ ...santriForm, Alamat: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setSantriModalOpen(false)}
                  className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingSantri}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-60"
                >
                  {savingSantri && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Simpan Santri</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: BATCH IMPORT SANTRI */}
      {importModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-xl border border-stone-200 bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <h3 className="text-lg font-bold text-stone-900">Impor Massal Data Santri</h3>
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="rounded-lg bg-stone-50 p-3 text-xs text-stone-600 space-y-1">
              <p className="font-semibold text-stone-800">
                Format kolom (pisahkan dengan koma, titik koma, atau salin-tempel dari Excel):
              </p>
              <p className="font-mono text-[11px]">
                NISN, Nama_Siswa, Jenjang, Kelas, Jenis_Kelamin, Tempat_Lahir, Tanggal_Lahir,
                Nama_Ortu, Alamat
              </p>
            </div>

            <div>
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50">
                <Upload className="h-4 w-4" />
                <span>Unggah Berkas CSV</span>
                <input
                  type="file"
                  accept=".csv,.txt"
                  className="sr-only"
                  onChange={(e) => handleCsvFileUpload(e.target.files?.[0])}
                />
              </label>
            </div>

            <textarea
              rows={6}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder={`2025001, Ahmad Fauzi, Ula, 1, L, Garut, 10 Januari 2016, H. Abdullah, Kp. Pesantren\n2025002, Siti Fatimah, Ula, 1, P, Garut, 14 Maret 2016, Ibu Aminah, Kp. Sukamaju`}
              className="w-full rounded-lg border border-stone-300 p-3 font-mono text-xs text-stone-900 focus:border-emerald-700 focus:outline-none"
            />

            <label className="flex items-center gap-2.5 text-sm text-stone-800">
              <input
                type="checkbox"
                checked={autoCreateAccounts}
                onChange={(e) => setAutoCreateAccounts(e.target.checked)}
                className="h-4 w-4 rounded border-stone-300 text-emerald-800 focus:ring-emerald-700"
              />
              <span>Otomatis buat akun login untuk setiap Santri yang diimpor</span>
            </label>

            {parsedImportRows.length > 0 && (
              <p className="text-xs font-semibold text-emerald-800">
                Siap diimpor: {parsedImportRows.length} baris santri terdeteksi.
              </p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setImportModalOpen(false)}
                className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={importingBatch || parsedImportRows.length === 0}
                onClick={handleExecuteBatchImport}
                className="inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-50"
              >
                {importingBatch && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Impor Sekarang</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ADD / EDIT MAPEL */}
      {mapelModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-stone-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <h3 className="text-lg font-bold text-stone-900">
                {mapelIsEdit ? 'Ubah Mata Pelajaran' : 'Tambah Mata Pelajaran'}
              </h3>
              <button
                type="button"
                onClick={() => setMapelModalOpen(false)}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMapel} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Kode Mapel *
                </label>
                <input
                  type="text"
                  required
                  disabled={mapelIsEdit}
                  value={mapelForm.Kode_Mapel}
                  onChange={(e) => setMapelForm({ ...mapelForm, Kode_Mapel: e.target.value })}
                  placeholder="Contoh: FIQ-ULA"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm disabled:bg-stone-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Nama Mata Pelajaran *
                </label>
                <input
                  type="text"
                  required
                  value={mapelForm.Nama_Mapel}
                  onChange={(e) => setMapelForm({ ...mapelForm, Nama_Mapel: e.target.value })}
                  placeholder="Contoh: Fiqih Ibadah"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Marhalah
                  </label>
                  <select
                    value={mapelForm.Jenjang}
                    onChange={(e) => setMapelForm({ ...mapelForm, Jenjang: e.target.value })}
                    className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                  >
                    <option value="Ula">Ula</option>
                    <option value="Wustho">Wustho</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">KKM</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={mapelForm.KKM}
                    onChange={(e) => setMapelForm({ ...mapelForm, KKM: Number(e.target.value) })}
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">Urutan</label>
                  <input
                    type="number"
                    min={1}
                    value={mapelForm.Urutan || 1}
                    onChange={(e) =>
                      setMapelForm({ ...mapelForm, Urutan: Number(e.target.value) })
                    }
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setMapelModalOpen(false)}
                  className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingMapel}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-60"
                >
                  {savingMapel && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Simpan Mapel</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD / EDIT USER */}
      {userModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/50 p-4">
          <div className="w-full max-w-md rounded-xl border border-stone-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-stone-100 pb-3">
              <h3 className="text-lg font-bold text-stone-900">
                {userIsEdit ? 'Ubah Akun Pengguna' : 'Tambah Akun Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setUserModalOpen(false)}
                className="rounded-lg p-1 text-stone-400 hover:bg-stone-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveUser} className="mt-4 space-y-3.5">
              {!userIsEdit && existingStaffAccounts.length > 0 && userForm.role !== 'Santri' && (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50/60 p-3">
                  <label className="block text-xs font-bold text-emerald-950 mb-1">
                    Salin NIK dari Akun Ada (Untuk Jabatan Rangkap)
                  </label>
                  <select
                    value=""
                    onChange={(e) => {
                      const picked = existingStaffAccounts.find((item) => item.id === e.target.value);
                      if (picked) {
                        setUserForm((prev) => ({
                          ...prev,
                          idUser: picked.id,
                          namaLengkap: picked.nama,
                        }));
                      }
                    }}
                    className="w-full rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-800"
                  >
                    <option value="">-- Pilih jika guru merangkap Operator / Wali Kelas --</option>
                    {existingStaffAccounts.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.nama} (NIK: {item.id} · {item.roles.join(', ')})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  ID Pengguna / NIK / NISN (Angka Saja) *
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  required
                  disabled={userIsEdit}
                  value={userForm.idUser}
                  onChange={(e) =>
                    setUserForm({ ...userForm, idUser: e.target.value.replace(/\D/g, '') })
                  }
                  placeholder="Contoh: 3529010101900001"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 font-mono text-sm tabular-nums disabled:bg-stone-100"
                />
                <p className="mt-1 text-[11px] leading-snug text-stone-500">
                  Gunakan angka saja (seperti NIK). Satu NIK dapat didaftarkan untuk beberapa
                  jabatan berbeda dengan membedakan kata sandinya.
                </p>
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Nama Lengkap & Gelar *
                </label>
                <input
                  type="text"
                  required
                  value={userForm.namaLengkap}
                  onChange={(e) => setUserForm({ ...userForm, namaLengkap: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Kata Sandi Jabatan {userIsEdit ? '(kosongkan jika tidak diubah)' : '*'}
                </label>
                <input
                  type="text"
                  required={!userIsEdit}
                  value={userForm.password || ''}
                  onChange={(e) => setUserForm({ ...userForm, password: e.target.value })}
                  placeholder="Buat kata sandi berbeda untuk tiap jabatan"
                  className="w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Peran</label>
                <select
                  value={userForm.role}
                  onChange={(e) => setUserForm({ ...userForm, role: e.target.value })}
                  className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="Operator">Operator</option>
                  <option value="Wali Kelas">Wali Kelas</option>
                  <option value="Guru Mapel">Guru Mapel</option>
                  <option value="Santri">Santri</option>
                </select>
              </div>

              {(userForm.role === 'Wali Kelas' || userForm.role === 'Santri') && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Marhalah
                    </label>
                    <select
                      value={userForm.jenjang || 'Ula'}
                      onChange={(e) => {
                        const nextJ = e.target.value;
                        setUserForm({
                          ...userForm,
                          jenjang: nextJ,
                          kelasBinaan: getKelasOptions(nextJ)[0],
                        });
                      }}
                      className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                    >
                      <option value="Ula">Ula</option>
                      <option value="Wustho">Wustho</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-stone-700 mb-1">
                      Kelas Binaan
                    </label>
                    <select
                      value={userForm.kelasBinaan || '1'}
                      onChange={(e) => setUserForm({ ...userForm, kelasBinaan: e.target.value })}
                      className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm"
                    >
                      {getKelasOptions(userForm.jenjang).map((k) => (
                        <option key={k} value={k}>
                          Kelas {k}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setUserModalOpen(false)}
                  className="rounded-lg border border-stone-300 px-4 py-2 text-sm font-medium text-stone-700 hover:bg-stone-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={savingUser}
                  className="inline-flex items-center gap-2 rounded-lg bg-emerald-800 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-900 disabled:opacity-60"
                >
                  {savingUser && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Simpan Akun</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CONFIRM DELETE MODALS */}
      <ConfirmModal
        open={Boolean(deleteSantriTarget)}
        title="Hapus Data Santri?"
        description={`Anda yakin ingin menghapus data santri "${String(
          pickField(deleteSantriTarget, ['Nama_Siswa', 'namaSiswa'], '')
        )}" (${String(pickField(deleteSantriTarget, ['NISN', 'nisn'], ''))})?`}
        confirmLabel="Hapus Santri"
        destructive
        loading={deletingSantri}
        onConfirm={handleDeleteSantri}
        onCancel={() => setDeleteSantriTarget(null)}
      />

      <ConfirmModal
        open={Boolean(deleteMapelTarget)}
        title="Hapus Mata Pelajaran?"
        description={`Anda yakin ingin menghapus mata pelajaran "${String(
          pickField(deleteMapelTarget, ['Nama_Mapel', 'namaMapel'], '')
        )}"?`}
        confirmLabel="Hapus Mapel"
        destructive
        loading={deletingMapel}
        onConfirm={handleDeleteMapel}
        onCancel={() => setDeleteMapelTarget(null)}
      />

      <ConfirmModal
        open={Boolean(deleteUserTarget)}
        title="Hapus Akun Pengguna?"
        description={`Anda yakin ingin menghapus akun "${String(
          pickField(deleteUserTarget, ['namaLengkap', 'Nama_Lengkap'], '')
        )}" (${String(pickField(deleteUserTarget, ['idUser', 'ID_User'], ''))})?`}
        confirmLabel="Hapus Akun"
        destructive
        loading={deletingUser}
        onConfirm={handleDeleteUser}
        onCancel={() => setDeleteUserTarget(null)}
      />
    </div>
  );
};
