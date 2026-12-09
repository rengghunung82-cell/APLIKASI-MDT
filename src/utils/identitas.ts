import type { IdentitasJenjangMap, IdentitasMarhalah, Jenjang, SchoolSettings } from '../types';

export const KELAS_BY_JENJANG: Record<Jenjang, string[]> = {
  Ula: ['1', '2', '3', '4', '5', '6'],
  Wustho: ['1', '2', '3'],
};

export function getKelasOptions(jenjang?: string): string[] {
  if (normalizeJenjang(jenjang) === 'Wustho') {
    return KELAS_BY_JENJANG.Wustho;
  }
  return KELAS_BY_JENJANG.Ula;
}

export function normalizeJenjang(jenjang?: string): Jenjang {
  const clean = String(jenjang || '').trim().toLowerCase();
  if (clean.includes('wustho') || clean.includes('wusto')) {
    return 'Wustho';
  }
  return 'Ula';
}

export function createDefaultIdentitas(jenjang: Jenjang): IdentitasMarhalah {
  const isWustho = jenjang === 'Wustho';
  return {
    yayasan: 'YAYASAN DARUL HIKMAH',
    judulRaport: 'LAPORAN HASIL BELAJAR SANTRI (RAPORT)',
    namaMadrasah: isWustho
      ? 'MADRASAH DINIYYAH TAKMILIYYAH WUSTHO DARUL HIKMAH'
      : 'MADRASAH DINIYYAH TAKMILIYYAH ULA DARUL HIKMAH',
    desaKecamatan: '',
    alamat: '',
    tempat: '',
    tanggalRaport: '',
    judulOrtu: 'Orang Tua/Wali,',
    judulWaliKelas: 'Wali Kelas,',
    kataPengesah: 'Mengetahui/Mengesahkan,',
    jabatanKepala: 'Kepala Madrasah,',
    labelNip: 'NIP/NUPTK:',
    namaKepala: '',
    nipKepala: '',
  };
}

export function parseIdentitasJenjang(
  raw?: string | Record<string, unknown> | null
): IdentitasJenjangMap {
  const defaults: IdentitasJenjangMap = {
    Ula: createDefaultIdentitas('Ula'),
    Wustho: createDefaultIdentitas('Wustho'),
  };

  if (!raw) return defaults;

  let parsed: Record<string, unknown> = {};
  if (typeof raw === 'string') {
    try {
      const json = JSON.parse(raw);
      if (json && typeof json === 'object') {
        parsed = json as Record<string, unknown>;
      }
    } catch {
      return defaults;
    }
  } else if (typeof raw === 'object') {
    parsed = raw;
  }

  const ulaRaw = (parsed.Ula || parsed.ula || {}) as Partial<IdentitasMarhalah>;
  const wusthoRaw = (parsed.Wustho || parsed.wustho || {}) as Partial<IdentitasMarhalah>;

  return {
    Ula: { ...defaults.Ula, ...ulaRaw },
    Wustho: { ...defaults.Wustho, ...wusthoRaw },
  };
}

export const DEFAULT_LOGO_URL = '/assets/aistudio/LOGO_70cb9137.png';

export function resolveLogoBeranda(settings?: SchoolSettings | null): string {
  if (!settings) return DEFAULT_LOGO_URL;
  const direct = String(settings.Logo_Beranda || '').trim();
  if (direct) return direct;

  if (settings.Identitas_Jenjang) {
    try {
      const parsed =
        typeof settings.Identitas_Jenjang === 'string'
          ? (JSON.parse(settings.Identitas_Jenjang) as Record<string, unknown>)
          : (settings.Identitas_Jenjang as Record<string, unknown>);
      const nested = String(parsed?.Logo_Beranda || parsed?._logoBeranda || '').trim();
      if (nested) return nested;
    } catch {
      // ignore invalid JSON
    }
  }

  return DEFAULT_LOGO_URL;
}

export function extractSettings(raw?: SchoolSettings | Record<string, unknown> | null): SchoolSettings {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  if (obj.settings && typeof obj.settings === 'object') {
    return obj.settings as SchoolSettings;
  }
  if (obj.data && typeof obj.data === 'object' && !Array.isArray(obj.data)) {
    return obj.data as SchoolSettings;
  }
  return obj as SchoolSettings;
}

/**
 * Pick first non-empty field value from object checking multiple possible key names
 */
export function pickField<T = string>(
  obj: Record<string, unknown> | undefined | null,
  keys: string[],
  fallback: T
): T {
  if (!obj) return fallback;
  for (const key of keys) {
    const val = obj[key];
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      return val as T;
    }
  }
  return fallback;
}

export function computePredikat(nilai: number, kkm = 70): string {
  if (Number.isNaN(nilai)) return '-';
  if (nilai >= 90) return 'A';
  if (nilai >= 80) return 'B';
  if (nilai >= kkm) return 'C';
  return 'D';
}

export function computeDeskripsi(nilai: number, namaMapel: string, kkm = 70): string {
  if (Number.isNaN(nilai)) return '-';
  if (nilai >= 90) {
    return `Sangat baik dan menguasai seluruh kompetensi mata pelajaran ${namaMapel}.`;
  }
  if (nilai >= 80) {
    return `Baik dalam memahami dan menerapkan materi mata pelajaran ${namaMapel}.`;
  }
  if (nilai >= kkm) {
    return `Cukup baik dan telah mencapai ketuntasan pada mata pelajaran ${namaMapel}.`;
  }
  return `Perlu bimbingan lebih lanjut dalam memahami materi mata pelajaran ${namaMapel}.`;
}

/**
 * Resize uploaded logo to max 180px on longest side and keep base64 strictly below 48,000 chars.
 */
export async function processLogoFile(file: File): Promise<{
  dataUrl: string;
  width: number;
  height: number;
  length: number;
}> {
  const MAX_LEN = 47500;
  const MAX_DIM = 180;

  const imageBitmap = await new Promise<HTMLImageElement>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
      img.src = String(reader.result || '');
    };
    reader.onerror = () => reject(new Error('Gagal membuka berkas gambar.'));
    reader.readAsDataURL(file);
  });

  const ratio = Math.min(1, MAX_DIM / Math.max(imageBitmap.width, imageBitmap.height));
  let targetW = Math.max(1, Math.round(imageBitmap.width * ratio));
  let targetH = Math.max(1, Math.round(imageBitmap.height * ratio));

  const renderCanvas = (w: number, h: number, mime: string, quality?: number): string => {
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas tidak didukung browser.');
    if (mime === 'image/jpeg') {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
    } else {
      ctx.clearRect(0, 0, w, h);
    }
    ctx.drawImage(imageBitmap, 0, 0, w, h);
    return quality !== undefined ? canvas.toDataURL(mime, quality) : canvas.toDataURL(mime);
  };

  // Try WebP/PNG first to preserve transparency if possible
  let dataUrl = renderCanvas(targetW, targetH, 'image/png');
  if (dataUrl.length <= MAX_LEN) {
    return { dataUrl, width: targetW, height: targetH, length: dataUrl.length };
  }

  for (const q of [0.85, 0.72, 0.6, 0.45]) {
    dataUrl = renderCanvas(targetW, targetH, 'image/webp', q);
    if (dataUrl.length <= MAX_LEN && dataUrl.startsWith('data:image/webp')) {
      return { dataUrl, width: targetW, height: targetH, length: dataUrl.length };
    }
  }

  // Fallback to JPEG with progressive quality and slight dimension scaling if needed
  let scale = 1;
  while (scale >= 0.5) {
    const w = Math.max(40, Math.round(targetW * scale));
    const h = Math.max(40, Math.round(targetH * scale));
    for (const q of [0.82, 0.7, 0.55, 0.4]) {
      dataUrl = renderCanvas(w, h, 'image/jpeg', q);
      if (dataUrl.length <= MAX_LEN) {
        return { dataUrl, width: w, height: h, length: dataUrl.length };
      }
    }
    scale -= 0.15;
  }

  throw new Error('Ukuran gambar terlalu besar setelah dikompresi (melebihi 48.000 karakter).');
}
