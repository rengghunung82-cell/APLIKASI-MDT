export type UserRole = 'Operator' | 'Wali Kelas' | 'Guru Mapel' | 'Santri';

export type Jenjang = 'Ula' | 'Wustho';

export interface PenugasanItem {
  jenjang: string;
  kelas: string;
  kodeMapel: string;
}

export interface UserSession {
  token: string;
  idUser: string;
  namaLengkap: string;
  role: UserRole;
  jenjang: string;
  kelasBinaan: string;
  penugasan: PenugasanItem[];
}

export interface IdentitasMarhalah {
  yayasan: string;
  judulRaport: string;
  namaMadrasah: string;
  desaKecamatan: string;
  alamat: string;
  tempat: string;
  tanggalRaport: string;
  judulOrtu: string;
  judulWaliKelas: string;
  kataPengesah: string;
  jabatanKepala: string;
  labelNip: string;
  namaKepala: string;
  nipKepala: string;
}

export interface IdentitasJenjangMap {
  Ula: IdentitasMarhalah;
  Wustho: IdentitasMarhalah;
}

export interface SchoolSettings {
  Tahun_Ajaran?: string;
  Semester?: string;
  Logo_Beranda?: string;
  Logo_Ula?: string;
  Logo_Wustho?: string;
  Identitas_Jenjang?: string;
  Nama_Sekolah?: string;
  Alamat?: string;
  [key: string]: unknown;
}

export interface SiswaRecord {
  NISN: string;
  Nama_Siswa: string;
  Jenis_Kelamin?: string;
  Tempat_Lahir?: string;
  Tanggal_Lahir?: string;
  Jenjang: string;
  Kelas: string;
  Nama_Ortu?: string;
  Alamat?: string;
  Tahun_Ajaran?: string;
  Semester?: string;
  [key: string]: unknown;
}

export interface MapelRecord {
  Kode_Mapel: string;
  Nama_Mapel: string;
  Jenjang: string;
  KKM: number | string;
  Urutan?: number | string;
  Kelompok?: string;
  [key: string]: unknown;
}

export interface UserAccountRecord {
  idUser: string;
  namaLengkap: string;
  password?: string;
  role: UserRole | string;
  jenjang?: string;
  kelasBinaan?: string;
  [key: string]: unknown;
}

export interface NilaiSiswaItem {
  NISN: string;
  Nama_Siswa: string;
  Nilai_Formatif: number | string;
  Nilai_Sumatif: number | string;
  Nilai_Akhir?: number | string;
  Predikat?: string;
  Deskripsi?: string;
  KKM?: number | string;
  [key: string]: unknown;
}

export interface CatatanWaliItem {
  NISN: string;
  Nama_Siswa?: string;
  Sakit: number | string;
  Izin: number | string;
  Alpha: number | string;
  Catatan_Wali: string;
  Status_Final?: string | boolean;
  [key: string]: unknown;
}

export interface RaportNilaiRow {
  kodeMapel?: string;
  namaMapel: string;
  kkm: number | string;
  nilaiAkhir: number | string;
  nilaiFormatif?: number | string;
  nilaiSumatif?: number | string;
  predikat: string;
  deskripsi: string;
}

export interface RaportDetailResponse {
  siswa: Record<string, unknown>;
  nilai?: Array<Record<string, unknown>>;
  catatan?: Record<string, unknown>;
  waliKelas?: Record<string, unknown>;
  kepalaJenjang?: Record<string, unknown>;
  lembaga?: Record<string, unknown>;
  rekap?: Record<string, unknown>;
  [key: string]: unknown;
}

export interface ApiResponse<T = Record<string, unknown>> {
  status: 'success' | 'error';
  message?: string;
  user?: UserSession;
  settings?: SchoolSettings;
  stats?: Record<string, unknown>;
  data?: T;
  raport?: RaportDetailResponse;
  [key: string]: unknown;
}
