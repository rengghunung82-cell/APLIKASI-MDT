import type {
  ApiResponse,
  MapelRecord,
  PenugasanItem,
  SchoolSettings,
  SiswaRecord,
  UserAccountRecord,
  UserRole,
  UserSession,
} from './types';

export const DEFAULT_API_URL =
  'https://script.google.com/macros/s/AKfycbwWzPwnQ33pBsxwtHfFbCUukmRMYbwDLG8oeGS77OogORrUUqTTZLK2SQs1LWx4SBPj9A/exec';

export function isValidGasWebAppUrl(raw: string): boolean {
  const trimmed = raw.trim();
  return /^https:\/\/script\.google\.com\/(?:a\/macros\/[^/]+|macros)\/s\/[A-Za-z0-9_-]+\/exec$/i.test(
    trimmed
  );
}

function getInitialApiUrl(): string {
  if (typeof window !== 'undefined') {
    try {
      const params = new URLSearchParams(window.location.search);
      const fromQuery = (params.get('api') || '').trim();
      if (fromQuery && isValidGasWebAppUrl(fromQuery)) {
        return fromQuery;
      }
    } catch {
      // Ignore query parse error
    }
  }
  return DEFAULT_API_URL;
}

let activeApiUrl = getInitialApiUrl();

export function getActiveApiUrl(): string {
  return activeApiUrl;
}

export function setActiveApiUrl(nextUrl?: string | null): string {
  const clean = (nextUrl || '').trim();
  if (!clean) {
    activeApiUrl = DEFAULT_API_URL;
  } else if (isValidGasWebAppUrl(clean)) {
    activeApiUrl = clean;
  } else {
    throw new ApiRequestError(
      'Format link Apps Script tidak valid. Pastikan berawalan https://script.google.com/... dan berakhiran /exec.'
    );
  }

  if (typeof window !== 'undefined') {
    try {
      const url = new URL(window.location.href);
      if (activeApiUrl === DEFAULT_API_URL) {
        url.searchParams.delete('api');
      } else {
        url.searchParams.set('api', activeApiUrl);
      }
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore history errors inside sandboxed iframes
    }
  }

  return activeApiUrl;
}

export function buildMadrasahShareUrl(apiUrl: string): string {
  if (typeof window === 'undefined') return '';
  const url = new URL(window.location.href);
  if (!apiUrl || apiUrl === DEFAULT_API_URL) {
    url.searchParams.delete('api');
  } else {
    url.searchParams.set('api', apiUrl);
  }
  return url.toString();
}

export class SessionExpiredError extends Error {
  constructor(message = 'Sesi berakhir. Silakan masuk kembali.') {
    super(message);
    this.name = 'SessionExpiredError';
  }
}

export class ApiRequestError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ApiRequestError';
  }
}

let onSessionExpiredHandler: ((message: string) => void) | null = null;

export function setSessionExpiredHandler(handler: ((message: string) => void) | null) {
  onSessionExpiredHandler = handler;
}

export async function api<T = Record<string, unknown>>(
  fn: string,
  ...args: unknown[]
): Promise<ApiResponse<T>> {
  let response: Response;
  try {
    response = await fetch(activeApiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ fn, args }),
    });
  } catch {
    throw new ApiRequestError(
      'Tidak dapat terhubung ke server Madrasah. Periksa koneksi internet Anda lalu coba lagi.'
    );
  }

  if (!response.ok) {
    throw new ApiRequestError(`Server mengembalikan status HTTP ${response.status}.`);
  }

  let json: ApiResponse<T>;
  try {
    json = (await response.json()) as ApiResponse<T>;
  } catch {
    throw new ApiRequestError('Respons dari server tidak valid.');
  }

  if (json.status === 'error') {
    const msg = json.message || 'Terjadi kesalahan saat memproses permintaan.';
    if (msg.toLowerCase().includes('sesi berakhir')) {
      if (onSessionExpiredHandler) {
        onSessionExpiredHandler(msg);
      }
      throw new SessionExpiredError(msg);
    }
    throw new ApiRequestError(msg);
  }

  return json;
}

export const gasApi = {
  loginUser: (payload: { idUser: string; password: string; expectedRole: UserRole }) =>
    api('loginUser', payload),

  getDashboardStats: (user: UserSession) => api('getDashboardStats', user),

  getSiswa: (user: UserSession, filter: { jenjang?: string; kelas?: string }) =>
    api<SiswaRecord[]>('getSiswa', user, filter),

  saveSiswa: (user: UserSession, siswa: SiswaRecord, isEdit: boolean) =>
    api('saveSiswa', user, siswa, isEdit),

  deleteSiswa: (user: UserSession, nisn: string, ta: string, sem: string) =>
    api('deleteSiswa', user, nisn, ta, sem),

  importSiswaBatch: (
    user: UserSession,
    rows: Array<Record<string, unknown>>,
    autoCreateAccounts: boolean
  ) => api('importSiswaBatch', user, rows, autoCreateAccounts),

  getMapel: (user: UserSession, jenjang?: string) =>
    api<MapelRecord[]>('getMapel', user, jenjang || ''),

  saveMapel: (user: UserSession, mapel: MapelRecord, isEdit: boolean) =>
    api('saveMapel', user, mapel, isEdit),

  deleteMapel: (user: UserSession, kode: string) => api('deleteMapel', user, kode),

  getUsers: (user: UserSession) => api<UserAccountRecord[]>('getUsers', user),

  saveUser: (user: UserSession, u: UserAccountRecord, isEdit: boolean) =>
    api('saveUser', user, u, isEdit),

  deleteUser: (user: UserSession, id: string) => api('deleteUser', user, id),

  getPenugasan: (user: UserSession, idGuru: string) =>
    api<PenugasanItem[]>('getPenugasan', user, idGuru),

  savePenugasan: (user: UserSession, idGuru: string, list: PenugasanItem[]) =>
    api('savePenugasan', user, idGuru, list),

  getNilaiByKelasMapel: (
    user: UserSession,
    params: { jenjang: string; kelas: string; kodeMapel: string }
  ) => api<Array<Record<string, unknown>>>('getNilaiByKelasMapel', user, params),

  saveNilaiBatch: (
    user: UserSession,
    payload: {
      jenjang: string;
      kelas: string;
      kodeMapel: string;
      namaMapel: string;
      kkm: number;
      items: Array<{
        NISN: string;
        Nama_Siswa: string;
        Nilai_Formatif: number | string;
        Nilai_Sumatif: number | string;
      }>;
    }
  ) => api('saveNilaiBatch', user, payload),

  getMonitoringWaliKelas: (
    user: UserSession,
    params: { jenjang: string; kelas: string }
  ) => api('getMonitoringWaliKelas', user, params),

  saveCatatanDanFinalisasi: (
    user: UserSession,
    payload: {
      jenjang: string;
      kelas: string;
      items: Array<Record<string, unknown>>;
      lockFinal: boolean;
    }
  ) => api('saveCatatanDanFinalisasi', user, payload),

  getRekapDanPeringkat: (
    user: UserSession,
    params: { jenjang: string; kelas: string }
  ) => api('getRekapDanPeringkat', user, params),

  getRaportDetail: (user: UserSession, params: { nisn: string }) =>
    api('getRaportDetail', user, params),

  getPengaturanSekolah: () => api<SchoolSettings>('getPengaturanSekolah'),

  savePengaturanSekolah: (user: UserSession, payload: Record<string, unknown>) =>
    api('savePengaturanSekolah', user, payload),
};
