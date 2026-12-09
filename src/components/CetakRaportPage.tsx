import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Layers, Loader2, Printer, RefreshCw, User, Users } from 'lucide-react';
import { api } from '../api';
import type { RaportDetailResponse, SchoolSettings, UserSession } from '../types';
import { DEFAULT_LOGO_URL, getKelasOptions, normalizeJenjang } from '../utils/identitas';
import { AlertBanner } from './UiFeedback';

export interface CetakRaportStudentOption {
  NISN: string;
  Nama_Siswa: string;
  Jenjang?: string;
  Kelas?: string;
}

interface CetakRaportPageProps {
  user: UserSession;
  settings?: SchoolSettings;
  initialNisn?: string;
  presetStudents?: CetakRaportStudentOption[];
  isSantriSelf?: boolean;
}

type PrintScope = 'perorangan' | 'marhalah' | 'keseluruhan';

interface ParsedIdentitas {
  Yayasan: string;
  Judul: string;
  Nama_Lembaga: string;
  Wilayah: string;
  Alamat: string;
  Tempat_Raport: string;
  Tanggal_Raport: string;
  Label_Ortu: string;
  Label_Wali: string;
  Kata_Pengesah: string;
  hasExplicitKataPengesahEmpty: boolean;
  Jabatan_Kepala: string;
  Label_NIP: string;
  Nama_Kepala?: string;
  NIP_Kepala?: string;
}

function getStringField(
  obj: Record<string, unknown> | undefined | null,
  keys: string[],
  fallback = ''
): string {
  if (!obj) return fallback;
  for (const key of keys) {
    const val = obj[key];
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      return String(val).trim();
    }
  }
  return fallback;
}

function getNumberOrStringField(
  obj: Record<string, unknown> | undefined | null,
  keys: string[],
  fallback: string | number = ''
): string | number {
  if (!obj) return fallback;
  for (const key of keys) {
    const val = obj[key];
    if (val !== undefined && val !== null && String(val).trim() !== '') {
      return val as string | number;
    }
  }
  return fallback;
}

function parseIdentitasForJenjang(
  rawIdentitas: unknown,
  jenjangRaw: string
): ParsedIdentitas {
  const isWustho =
    jenjangRaw.toLowerCase().includes('wustho') || jenjangRaw.toLowerCase().includes('wusto');
  const jenjangKey = isWustho ? 'Wustho' : 'Ula';

  const defaults = {
    Yayasan: 'YAYASAN DARUL HIKMAH',
    Judul: 'NILAI HASIL BELAJAR SANTRI',
    Nama_Lembaga: isWustho ? 'MDT. WUSTHO DARUL HIKMAH' : 'MDT. ULA DARUL HIKMAH',
    Wilayah: 'BELUK KENEK AMBUNTEN',
    Alamat: 'Jl. Gunung Pocok, Desa Beluk Kenek, Kec. Ambunten, Kab. Sumenep Jawa Timur 69455',
    Tempat_Raport: 'Beluk Kenek',
    Tanggal_Raport: '',
    Label_Ortu: 'Orang Tua/Wali,',
    Label_Wali: 'Wali Kelas,',
    Kata_Pengesah: 'Mengetahui/Mengesahkan,',
    Jabatan_Kepala: 'Kepala Madrasah,',
    Label_NIP: 'NIP/NUPTK',
  };

  let parsedAll: Record<string, unknown> = {};
  if (typeof rawIdentitas === 'string' && rawIdentitas.trim()) {
    try {
      const obj = JSON.parse(rawIdentitas);
      if (obj && typeof obj === 'object') {
        parsedAll = obj as Record<string, unknown>;
      }
    } catch {
      parsedAll = {};
    }
  } else if (rawIdentitas && typeof rawIdentitas === 'object') {
    parsedAll = rawIdentitas as Record<string, unknown>;
  }

  const branch = (
    parsedAll[jenjangKey] ||
    parsedAll[jenjangKey.toLowerCase()] ||
    parsedAll[jenjangRaw] ||
    {}
  ) as Record<string, unknown>;

  const pickOrDefault = (keys: string[], def: string): string => {
    for (const k of keys) {
      const v = branch[k];
      if (v !== undefined && v !== null && String(v).trim() !== '') {
        return String(v);
      }
    }
    return def;
  };

  let hasExplicitKataPengesahEmpty = false;
  for (const k of ['Kata_Pengesah', 'kataPengesah']) {
    if (Object.prototype.hasOwnProperty.call(branch, k) && String(branch[k] ?? '').trim() === '') {
      hasExplicitKataPengesahEmpty = true;
    }
  }

  const rawLabelNip = pickOrDefault(['Label_NIP', 'labelNip'], defaults.Label_NIP).replace(/:+$/, '');

  return {
    Yayasan: pickOrDefault(['Yayasan', 'yayasan'], defaults.Yayasan),
    Judul: pickOrDefault(['Judul', 'judulRaport', 'Judul_Raport'], defaults.Judul),
    Nama_Lembaga: pickOrDefault(
      ['Nama_Lembaga', 'namaMadrasah', 'Nama_Madrasah'],
      defaults.Nama_Lembaga
    ),
    Wilayah: pickOrDefault(['Wilayah', 'desaKecamatan', 'Desa_Kecamatan'], defaults.Wilayah),
    Alamat: pickOrDefault(['Alamat', 'alamat'], defaults.Alamat),
    Tempat_Raport: pickOrDefault(['Tempat_Raport', 'tempat', 'Tempat'], defaults.Tempat_Raport),
    Tanggal_Raport: pickOrDefault(
      ['Tanggal_Raport', 'tanggalRaport', 'Tanggal'],
      defaults.Tanggal_Raport
    ),
    Label_Ortu: pickOrDefault(['Label_Ortu', 'judulOrtu'], defaults.Label_Ortu),
    Label_Wali: pickOrDefault(['Label_Wali', 'judulWaliKelas'], defaults.Label_Wali),
    Kata_Pengesah: hasExplicitKataPengesahEmpty
      ? ''
      : pickOrDefault(['Kata_Pengesah', 'kataPengesah'], defaults.Kata_Pengesah),
    hasExplicitKataPengesahEmpty,
    Jabatan_Kepala: pickOrDefault(['Jabatan_Kepala', 'jabatanKepala'], defaults.Jabatan_Kepala),
    Label_NIP: rawLabelNip,
    Nama_Kepala: pickOrDefault(['Nama_Kepala', 'namaKepala'], ''),
    NIP_Kepala: pickOrDefault(['NIP_Kepala', 'nipKepala'], ''),
  };
}

function terbilangLatinInt(n: number): string {
  const satuan = [
    'nol',
    'satu',
    'dua',
    'tiga',
    'empat',
    'lima',
    'enam',
    'tujuh',
    'delapan',
    'sembilan',
    'sepuluh',
    'sebelas',
  ];
  if (n < 0 || Number.isNaN(n)) return '-';
  if (n <= 11) return satuan[n];
  if (n < 20) return `${satuan[n - 10]} belas`;
  if (n < 100) {
    const puluh = Math.floor(n / 10);
    const sisa = n % 10;
    return `${satuan[puluh]} puluh${sisa > 0 ? ` ${satuan[sisa]}` : ''}`;
  }
  if (n === 100) return 'seratus';
  return String(n);
}

function terbilangLatin(value: number | string): string {
  const num = Number(value);
  if (value === '' || value === '-' || Number.isNaN(num)) return '-';
  const rounded = Math.round(num * 100) / 100;
  let result = '';
  if (Number.isInteger(rounded)) {
    result = terbilangLatinInt(rounded);
  } else {
    const [intPart, decPart] = String(rounded).split('.');
    const decWords = decPart
      .split('')
      .map((d) => terbilangLatinInt(Number(d)))
      .join(' ');
    result = `${terbilangLatinInt(Number(intPart))} koma ${decWords}`;
  }
  if (!result || result === '-') return '-';
  return result.charAt(0).toUpperCase() + result.slice(1);
}

function terbilangArabInt(n: number): string {
  if (n < 0 || Number.isNaN(n)) return '-';
  if (n === 0) return 'صفر';
  const units = [
    '',
    'واحد',
    'اثنان',
    'ثلاثة',
    'أربعة',
    'خمسة',
    'ستة',
    'سبعة',
    'ثمانية',
    'تسعة',
    'عشرة',
  ];
  if (n <= 10) return units[n];
  if (n === 11) return 'أحد عشر';
  if (n === 12) return 'اثنا عشر';
  if (n < 20) return `${units[n - 10]} عشر`;
  const tens: Record<number, string> = {
    2: 'عشرون',
    3: 'ثلاثون',
    4: 'أربعون',
    5: 'خمسون',
    6: 'ستون',
    7: 'سبعون',
    8: 'ثمانون',
    9: 'تسعون',
  };
  if (n < 100) {
    const t = Math.floor(n / 10);
    const u = n % 10;
    return u === 0 ? tens[t] : `${units[u]} و${tens[t]}`;
  }
  if (n === 100) return 'مائة';
  return String(n);
}

function terbilangArab(value: number | string): string {
  const num = Number(value);
  if (value === '' || value === '-' || Number.isNaN(num)) return '-';
  const rounded = Math.round(num * 100) / 100;
  if (Number.isInteger(rounded)) {
    return terbilangArabInt(rounded);
  }
  const [intPart, decPart] = String(rounded).split('.');
  const decWords = decPart
    .split('')
    .map((d) => terbilangArabInt(Number(d)))
    .join(' ');
  return `${terbilangArabInt(Number(intPart))} فاصلة ${decWords}`;
}

const MAPEL_ARABIC_DICT: Array<[RegExp, string]> = [
  [/al[\s-]*qur['’`]?an\s*(dan|&)?\s*hadit[sz]/i, 'القرآن والحديث'],
  [/al[\s-]*qur['’`]?an/i, 'القرآن الكريم'],
  [/hadit[sz]/i, 'الحديث الشريف'],
  [/aqidah\s*(dan|&)?\s*akhlak/i, 'العقيدة والأخلاق'],
  [/akidah\s*(dan|&)?\s*akhlak/i, 'العقيدة والأخلاق'],
  [/aqidah|akidah|tauhid/i, 'العقيدة / التوحيد'],
  [/akhlak|akhlaq/i, 'الأخلاق'],
  [/fiqih|fikih|fiqh/i, 'الفقه'],
  [/tarikh|sejarah\s*kebudayaan\s*islam|\bski\b/i, 'التاريخ الإسلامي'],
  [/bahasa\s*arab|b\.\s*arab/i, 'اللغة العربية'],
  [/tajwid/i, 'علم التجويد'],
  [/nahwu/i, 'علم النحو'],
  [/shorof|sharaf|sharf/i, 'علم الصرف'],
  [/imla/i, 'الإملاء'],
  [/khot|khat|kaligrafi/i, 'الخط العربي'],
  [/tafsir/i, 'التفسير'],
  [/ushul\s*fiqih|usul\s*fiqih/i, 'أصول الفقه'],
  [/muhadatsah|muhadasah/i, 'المحادثة'],
  [/mahfudzot|mahfuzat/i, 'المحفوظات'],
  [/praktek\s*ibadah|praktik\s*ibadah|ibadah/i, 'العبادة العملية'],
  [/tahfidz|tahfiz|hafalan/i, 'التحفيظ'],
  [/do['’`]?a/i, 'الأدعية اليومية'],
  [/aswaja|ke-?nu-?an/i, 'أهل السنة والجماعة'],
];

function splitBilingualMapel(
  rawName: string,
  explicitArab?: string
): { latin: string; arab: string } {
  if (explicitArab && explicitArab.trim()) {
    return { latin: rawName, arab: explicitArab.trim() };
  }
  const hasArabicScript = /[\u0600-\u06FF]/.test(rawName);
  if (hasArabicScript) {
    const parts = rawName
      .split(/[|/\-–]+/)
      .map((p) => p.trim())
      .filter(Boolean);
    const arabPart = parts.filter((p) => /[\u0600-\u06FF]/.test(p)).join(' ');
    const latinPart = parts.filter((p) => !/[\u0600-\u06FF]/.test(p)).join(' ');
    return {
      latin: latinPart || rawName,
      arab: arabPart,
    };
  }
  for (const [pattern, arab] of MAPEL_ARABIC_DICT) {
    if (pattern.test(rawName)) {
      return { latin: rawName, arab };
    }
  }
  return { latin: rawName, arab: '' };
}

function buildParsedRaportView(raport: RaportDetailResponse, settings?: SchoolSettings) {
  const siswa = (raport.siswa || {}) as Record<string, unknown>;
  const catatan = (raport.catatan || {}) as Record<string, unknown>;
  const lembaga = (raport.lembaga || {}) as Record<string, unknown>;
  const waliKelas = (
    typeof raport.waliKelas === 'object' && raport.waliKelas !== null ? raport.waliKelas : {}
  ) as Record<string, unknown>;
  const kepalaJenjang = (
    typeof raport.kepalaJenjang === 'object' && raport.kepalaJenjang !== null
      ? raport.kepalaJenjang
      : {}
  ) as Record<string, unknown>;

  const jenjang = getStringField(siswa, ['Jenjang', 'jenjang', 'Marhalah'], 'Ula');
  const isWustho =
    jenjang.toLowerCase().includes('wustho') || jenjang.toLowerCase().includes('wusto');
  const marhalahDisplay = isWustho ? 'Wustho' : 'Ula';

  const rawIdentitas = lembaga.Identitas_Jenjang || settings?.Identitas_Jenjang || '';
  const identitas = parseIdentitasForJenjang(rawIdentitas, marhalahDisplay);

  const uploadedLogo = isWustho
    ? getStringField(lembaga, ['Logo_Wustho', 'logoWustho'], String(settings?.Logo_Wustho || ''))
    : getStringField(lembaga, ['Logo_Ula', 'logoUla'], String(settings?.Logo_Ula || ''));
  const logoSrc = uploadedLogo || DEFAULT_LOGO_URL;

  const tahunAjaran = getStringField(
    siswa,
    ['Tahun_Ajaran', 'tahunAjaran'],
    getStringField(
      lembaga,
      ['Tahun_Ajaran_Aktif', 'Tahun_Ajaran', 'tahunAjaran'],
      String(settings?.Tahun_Ajaran || '')
    )
  );
  const semester = getStringField(
    siswa,
    ['Semester', 'semester'],
    getStringField(lembaga, ['Semester', 'semester'], String(settings?.Semester || '-'))
  );

  const rawDaftarNilai = (
    Array.isArray(siswa.daftarNilai)
      ? siswa.daftarNilai
      : Array.isArray(raport.nilai)
        ? raport.nilai
        : Array.isArray(raport.daftarNilai)
          ? raport.daftarNilai
          : []
  ) as Array<Record<string, unknown>>;

  const daftarNilai = rawDaftarNilai.map((item) => {
    const namaMapel = getStringField(item, ['Nama_Mapel', 'namaMapel', 'mapel'], '-');
    const namaArabExplicit = getStringField(item, ['Nama_Mapel_Arab', 'namaArab', 'arab'], '');
    const bilingual = splitBilingualMapel(namaMapel, namaArabExplicit);
    const kkmRaw = getNumberOrStringField(item, ['KKM', 'kkm'], 70);
    const kkmNum = Number(kkmRaw);
    const nilaiRaw = getNumberOrStringField(
      item,
      ['Nilai_Akhir', 'nilaiAkhir', 'Nilai', 'nilai'],
      '-'
    );
    const nilaiNum = Number(nilaiRaw);
    const hasScore = nilaiRaw !== '-' && nilaiRaw !== '' && !Number.isNaN(nilaiNum);
    const belowKkm =
      hasScore && !Number.isNaN(kkmNum) && kkmNum > 0 ? nilaiNum < kkmNum : false;

    return {
      latinMapel: bilingual.latin,
      arabMapel: bilingual.arab,
      kkm: kkmRaw,
      nilai: hasScore ? nilaiNum : '-',
      belowKkm,
      terbilangLatin: hasScore ? terbilangLatin(nilaiNum) : '-',
      terbilangArab: hasScore ? terbilangArab(nilaiNum) : '-',
      predikat: getStringField(item, ['Predikat', 'predikat'], '-'),
      deskripsi: getStringField(
        item,
        ['Deskripsi_Capaian', 'deskripsiCapaian', 'Deskripsi', 'deskripsi'],
        '-'
      ),
    };
  });

  const validScores = daftarNilai
    .map((d) => (typeof d.nilai === 'number' ? d.nilai : NaN))
    .filter((n) => !Number.isNaN(n));
  const computedSum = validScores.reduce((acc, v) => acc + v, 0);
  const computedAvg = validScores.length > 0 ? computedSum / validScores.length : 0;

  const jumlahNilaiRaw = getNumberOrStringField(
    siswa,
    ['jumlahNilai', 'Jumlah_Nilai'],
    validScores.length > 0 ? computedSum : '-'
  );

  const rataRataRaw = getNumberOrStringField(
    siswa,
    ['rataRata', 'Rata_Rata'],
    validScores.length > 0 ? computedAvg : '-'
  );
  const rataRataNum = Number(rataRataRaw);
  const rataRataFormatted =
    rataRataRaw !== '-' && !Number.isNaN(rataRataNum) ? rataRataNum.toFixed(2) : '-';

  const peringkatKelas = getNumberOrStringField(
    siswa,
    ['peringkatKelas', 'Peringkat_Kelas'],
    '-'
  );
  const totalSiswaKelas = getNumberOrStringField(
    siswa,
    ['totalSiswaKelas', 'Total_Siswa_Kelas'],
    '-'
  );
  const peringkatJenjang = getNumberOrStringField(
    siswa,
    ['peringkatJenjang', 'Peringkat_Jenjang'],
    '-'
  );
  const totalSiswaJenjang = getNumberOrStringField(
    siswa,
    ['totalSiswaJenjang', 'Total_Siswa_Jenjang'],
    '-'
  );

  const statusFinalRaw = catatan.Status_Final;
  const isFinal =
    statusFinalRaw === true ||
    String(statusFinalRaw || '')
      .trim()
      .toUpperCase() === 'FINAL' ||
    String(statusFinalRaw || '')
      .trim()
      .toLowerCase() === 'true' ||
    String(statusFinalRaw || '')
      .trim()
      .toLowerCase() === 'terkunci';

  return {
    nisn: getStringField(siswa, ['NISN', 'nisn'], '-'),
    namaSiswa: getStringField(siswa, ['Nama_Siswa', 'namaSiswa', 'Nama'], '-'),
    jenjang: marhalahDisplay,
    kelas: getStringField(siswa, ['Kelas', 'kelas'], '-'),
    tahunAjaran,
    semester,
    logoSrc,
    identitas,
    daftarNilai,
    jumlahNilai: jumlahNilaiRaw,
    rataRataFormatted,
    peringkatKelasText:
      peringkatKelas !== '-' && totalSiswaKelas !== '-'
        ? `Peringkat ${peringkatKelas} dari ${totalSiswaKelas}`
        : peringkatKelas !== '-'
          ? `Peringkat ${peringkatKelas}`
          : '-',
    peringkatJenjangText:
      peringkatJenjang !== '-' && totalSiswaJenjang !== '-'
        ? `Peringkat ${peringkatJenjang} dari ${totalSiswaJenjang}`
        : peringkatJenjang !== '-'
          ? `Peringkat ${peringkatJenjang}`
          : '-',
    sakit: getNumberOrStringField(catatan, ['Sakit', 'sakit'], 0),
    izin: getNumberOrStringField(catatan, ['Izin', 'izin'], 0),
    alpha: getNumberOrStringField(catatan, ['Alpha', 'alpha', 'Alpa'], 0),
    catatanWali: getStringField(
      catatan,
      ['Catatan_Wali', 'catatanWali', 'catatan'],
      'Terus tingkatkan semangat belajar, kedisiplinan, dan akhlakul karimah.'
    ),
    statusLabel: isFinal ? 'FINAL' : 'DRAFT',
    namaWali: getStringField(
      waliKelas,
      ['nama', 'namaLengkap', 'Nama'],
      typeof raport.waliKelas === 'string' ? raport.waliKelas : '..........................'
    ),
    nipWali: getStringField(waliKelas, ['id', 'nip', 'NIP', 'nuptk'], '-'),
    namaKepala: getStringField(
      kepalaJenjang,
      ['nama', 'namaLengkap', 'Nama'],
      identitas.Nama_Kepala || '..........................'
    ),
    nipKepala: getStringField(
      kepalaJenjang,
      ['nip', 'id', 'NIP', 'nuptk'],
      identitas.NIP_Kepala || '-'
    ),
  };
}

const RaportSheetCard: React.FC<{
  raport: RaportDetailResponse;
  settings?: SchoolSettings;
  scale: number;
}> = ({ raport, settings, scale }) => {
  const sheetRef = useRef<HTMLElement>(null);
  const [sheetHeight, setSheetHeight] = useState<number | undefined>(undefined);
  const [logoFailed, setLogoFailed] = useState(false);

  const parsedView = useMemo(() => buildParsedRaportView(raport, settings), [raport, settings]);

  useEffect(() => {
    setLogoFailed(false);
  }, [parsedView.logoSrc]);

  useEffect(() => {
    const measure = () => {
      if (sheetRef.current) {
        setSheetHeight(sheetRef.current.scrollHeight);
      }
    };
    measure();
    const t = setTimeout(measure, 120);
    return () => clearTimeout(t);
  }, [parsedView, scale]);

  const isCompact = parsedView.daftarNilai.length > 9;

  return (
    <div
      className="raport-scale-wrapper raport-sheet-page"
      style={{
        width: `${Math.round(794 * scale)}px`,
        height: sheetHeight ? `${Math.round(sheetHeight * scale)}px` : 'auto',
      }}
    >
      <article
        ref={sheetRef}
        style={{
          transform: `scale(${scale})`,
          transformOrigin: 'top left',
        }}
        className={`raport-sheet ${isCompact ? 'raport-compact' : ''}`}
      >
        <div className="raport-frame-outer">
          <div className="raport-frame-inner">
            {/* KOP RAPORT */}
            <header className="raport-kop">
              {parsedView.logoSrc && !logoFailed && (
                <div className="raport-kop-logo">
                  <img
                    src={parsedView.logoSrc}
                    alt={`Logo ${parsedView.identitas.Nama_Lembaga}`}
                    referrerPolicy="no-referrer"
                    onError={() => setLogoFailed(true)}
                  />
                </div>
              )}

              <div className="raport-kop-text">
                {parsedView.identitas.Yayasan && (
                  <p className="raport-kop-yayasan">{parsedView.identitas.Yayasan}</p>
                )}
                {parsedView.identitas.Judul && (
                  <p className="raport-kop-judul">{parsedView.identitas.Judul}</p>
                )}
                {parsedView.identitas.Nama_Lembaga && (
                  <p className="raport-kop-madrasah">{parsedView.identitas.Nama_Lembaga}</p>
                )}
                {parsedView.identitas.Wilayah && (
                  <p className="raport-kop-wilayah">{parsedView.identitas.Wilayah}</p>
                )}
                {parsedView.tahunAjaran && (
                  <p className="raport-kop-ta">TAHUN AJARAN {parsedView.tahunAjaran}</p>
                )}
                {parsedView.identitas.Alamat && (
                  <p className="raport-kop-alamat">{parsedView.identitas.Alamat}</p>
                )}
              </div>
            </header>

            <div className="raport-kop-divider" />

            {/* 1. IDENTITAS SANTRI */}
            <section className="raport-identitas">
              <div className="raport-id-col">
                <div className="raport-id-row">
                  <span className="raport-id-label">Nama Santri</span>
                  <span className="raport-id-colon">:</span>
                  <span className="raport-id-value">{parsedView.namaSiswa}</span>
                </div>
                <div className="raport-id-row">
                  <span className="raport-id-label">NISN</span>
                  <span className="raport-id-colon">:</span>
                  <span className="raport-id-value tabular-nums">{parsedView.nisn}</span>
                </div>
              </div>

              <div className="raport-id-col">
                <div className="raport-id-row">
                  <span className="raport-id-label">Jenjang / Kelas</span>
                  <span className="raport-id-colon">:</span>
                  <span className="raport-id-value">
                    MDT. {parsedView.jenjang} / Kelas {parsedView.kelas}
                  </span>
                </div>
                <div className="raport-id-row">
                  <span className="raport-id-label">Tahun Ajaran / Smt</span>
                  <span className="raport-id-colon">:</span>
                  <span className="raport-id-value tabular-nums">
                    {parsedView.tahunAjaran || '-'} / {parsedView.semester}
                  </span>
                </div>
              </div>
            </section>

            {/* 2. TABEL NILAI */}
            <section>
              <table className="raport-table">
                <thead>
                  <tr>
                    <th style={{ width: '9mm' }}>No</th>
                    <th style={{ width: '48mm' }}>Mata Pelajaran</th>
                    <th style={{ width: '13mm' }}>KKM</th>
                    <th style={{ width: '43mm' }}>Nilai</th>
                    <th style={{ width: '16mm' }}>Predikat</th>
                    <th>Deskripsi Capaian</th>
                  </tr>
                </thead>
                <tbody>
                  {parsedView.daftarNilai.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="raport-td-num">
                        Belum ada data nilai mata pelajaran.
                      </td>
                    </tr>
                  ) : (
                    parsedView.daftarNilai.map((row, idx) => (
                      <tr key={`${row.latinMapel}-${idx}`}>
                        <td className="raport-td-num">{idx + 1}</td>
                        <td className="raport-td-left">
                          <div className="raport-mapel-pair">
                            <span dir="ltr">{row.latinMapel}</span>
                            {row.arabMapel && (
                              <span dir="rtl" lang="ar" className="raport-arab">
                                {row.arabMapel}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="raport-td-num">{row.kkm}</td>
                        <td>
                          <div
                            className={`raport-nilai-angka ${
                              row.belowKkm ? 'raport-below-kkm' : ''
                            }`}
                          >
                            {row.nilai}
                          </div>
                          <div className="raport-terbilang">
                            <span dir="ltr">{row.terbilangLatin}</span>
                            <span dir="rtl" lang="ar" className="raport-arab">
                              {row.terbilangArab}
                            </span>
                          </div>
                        </td>
                        <td className="raport-td-num" style={{ fontWeight: 700 }}>
                          {row.predikat}
                        </td>
                        <td className="raport-td-desc">{row.deskripsi}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </section>

            {/* 3. RINGKASAN & 4. CATATAN WALI KELAS */}
            <section>
              <div className="raport-summary-box">
                <div className="raport-summary-cell">
                  <span className="raport-summary-label">Jumlah Nilai</span>
                  <span className="raport-summary-num">{parsedView.jumlahNilai}</span>
                </div>
                <div className="raport-summary-cell">
                  <span className="raport-summary-label">Nilai Rata-rata</span>
                  <span className="raport-summary-num">{parsedView.rataRataFormatted}</span>
                </div>
                <div className="raport-summary-cell">
                  <span className="raport-summary-label">Ketidakhadiran (hari)</span>
                  <span className="raport-summary-sub">
                    S: {parsedView.sakit} · I: {parsedView.izin} · A: {parsedView.alpha}
                  </span>
                </div>
                <div className="raport-summary-cell">
                  <span className="raport-summary-label">Status Raport</span>
                  <span className="raport-summary-sub">{parsedView.statusLabel}</span>
                </div>
              </div>

              <div className="raport-rank-grid">
                <div className="raport-rank-box">
                  <span className="raport-rank-label">Peringkat Kelas</span>
                  <span className="raport-rank-val">{parsedView.peringkatKelasText}</span>
                </div>
                <div className="raport-rank-box">
                  <span className="raport-rank-label">Peringkat Jenjang</span>
                  <span className="raport-rank-val">{parsedView.peringkatJenjangText}</span>
                </div>
              </div>

              <div className="raport-catatan-box">
                <div className="raport-catatan-title">Catatan Wali Kelas</div>
                <p className="raport-catatan-text">{parsedView.catatanWali}</p>
              </div>
            </section>

            {/* TANDA TANGAN */}
            <footer className="raport-ttd-area">
              <div className="raport-ttd-top">
                <div className="raport-ttd-block">
                  <p className="raport-ttd-line">&nbsp;</p>
                  <p className="raport-ttd-jabatan">{parsedView.identitas.Label_Ortu}</p>
                  <div className="raport-ttd-space" />
                  <p className="raport-ttd-nama">(..........................)</p>
                </div>

                <div className="raport-ttd-block">
                  <p className="raport-ttd-line">
                    {parsedView.identitas.Tempat_Raport}
                    {parsedView.identitas.Tanggal_Raport
                      ? `, ${parsedView.identitas.Tanggal_Raport}`
                      : ''}
                  </p>
                  <p className="raport-ttd-jabatan">{parsedView.identitas.Label_Wali}</p>
                  <div className="raport-ttd-space" />
                  <p className="raport-ttd-nama">{parsedView.namaWali}</p>
                  <p className="raport-ttd-nip">
                    {parsedView.identitas.Label_NIP}: {parsedView.nipWali || '-'}
                  </p>
                </div>
              </div>

              <div className="raport-ttd-bottom">
                <div className="raport-ttd-block">
                  {parsedView.identitas.Kata_Pengesah && (
                    <p className="raport-ttd-line">{parsedView.identitas.Kata_Pengesah}</p>
                  )}
                  <p className="raport-ttd-jabatan">{parsedView.identitas.Jabatan_Kepala}</p>
                  <div className="raport-ttd-space" />
                  <p className="raport-ttd-nama">{parsedView.namaKepala}</p>
                  <p className="raport-ttd-nip">
                    {parsedView.identitas.Label_NIP}: {parsedView.nipKepala || '-'}
                  </p>
                </div>
              </div>
            </footer>
          </div>
        </div>
      </article>
    </div>
  );
};

export const CetakRaportPage: React.FC<CetakRaportPageProps> = ({
  user,
  settings,
  initialNisn = '',
  presetStudents,
  isSantriSelf = false,
}) => {
  const [students, setStudents] = useState<CetakRaportStudentOption[]>(presetStudents || []);
  const [printScope, setPrintScope] = useState<PrintScope>('perorangan');
  const [selectedNisn, setSelectedNisn] = useState<string>(
    initialNisn || (isSantriSelf ? user.idUser : '')
  );
  const [filterMarhalah, setFilterMarhalah] = useState<'Ula' | 'Wustho'>(
    normalizeJenjang(user.jenjang)
  );
  const [filterKelas, setFilterKelas] = useState<string>('ALL');

  const [loadingStudents, setLoadingStudents] = useState(false);
  const [loadingRaport, setLoadingRaport] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number }>({
    done: 0,
    total: 0,
  });
  const [error, setError] = useState('');
  const [raportList, setRaportList] = useState<RaportDetailResponse[]>([]);

  const wrapperRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);

  // Sync presetStudents if provided by parent (e.g. WaliKelasWorkspace)
  useEffect(() => {
    if (presetStudents && presetStudents.length > 0) {
      setStudents(presetStudents);
      if (!selectedNisn && !isSantriSelf) {
        setSelectedNisn(initialNisn || presetStudents[0].NISN);
      }
    }
  }, [presetStudents, initialNisn, isSantriSelf, selectedNisn]);

  useEffect(() => {
    if (initialNisn) {
      setSelectedNisn(initialNisn);
      setPrintScope('perorangan');
    }
  }, [initialNisn]);

  // Load student list if not Santri self-view and no presetStudents passed
  useEffect(() => {
    if (isSantriSelf) {
      setStudents([
        {
          NISN: user.idUser,
          Nama_Siswa: user.namaLengkap,
          Jenjang: user.jenjang,
          Kelas: user.kelasBinaan,
        },
      ]);
      setSelectedNisn(user.idUser);
      setPrintScope('perorangan');
      return;
    }

    if (presetStudents && presetStudents.length > 0) return;

    let cancelled = false;
    setLoadingStudents(true);
    setError('');

    const filter =
      user.role === 'Wali Kelas'
        ? { jenjang: user.jenjang || 'Ula', kelas: user.kelasBinaan || '1' }
        : {};

    api<Array<Record<string, unknown>>>('getSiswa', user, filter)
      .then((res) => {
        if (cancelled) return;
        const rows = Array.isArray(res.data) ? res.data : [];
        const mapped: CetakRaportStudentOption[] = rows
          .map((r) => ({
            NISN: getStringField(r, ['NISN', 'nisn']),
            Nama_Siswa: getStringField(r, ['Nama_Siswa', 'namaSiswa', 'Nama']),
            Jenjang: getStringField(r, ['Jenjang', 'jenjang']),
            Kelas: getStringField(r, ['Kelas', 'kelas']),
          }))
          .filter((s) => Boolean(s.NISN));

        setStudents(mapped);
        if (mapped.length > 0) {
          setSelectedNisn((prev) => prev || initialNisn || mapped[0].NISN);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Gagal memuat daftar santri.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingStudents(false);
      });

    return () => {
      cancelled = true;
    };
  }, [user, isSantriSelf, presetStudents, initialNisn]);

  // Target students based on PrintScope
  const targetBatchStudents = useMemo(() => {
    if (printScope === 'perorangan') {
      const found = students.find((s) => s.NISN === selectedNisn);
      if (found) return [found];
      if (selectedNisn) return [{ NISN: selectedNisn, Nama_Siswa: selectedNisn }];
      return [];
    }
    if (printScope === 'marhalah') {
      return students.filter((s) => {
        const j = normalizeJenjang(s.Jenjang);
        const matchMarhalah = j === filterMarhalah;
        const matchKelas = filterKelas === 'ALL' || String(s.Kelas || '') === filterKelas;
        return matchMarhalah && matchKelas;
      });
    }
    // keseluruhan
    return students;
  }, [printScope, students, selectedNisn, filterMarhalah, filterKelas]);

  const loadRaportsForTargets = useCallback(
    async (targets: CetakRaportStudentOption[], signal?: { cancelled: boolean }) => {
      if (targets.length === 0) {
        setRaportList([]);
        return;
      }

      setLoadingRaport(true);
      setError('');
      setBatchProgress({ done: 0, total: targets.length });

      const loaded: RaportDetailResponse[] = [];
      const failedNames: string[] = [];

      // Fetch in small batches of 3 to avoid overloading Google Apps Script
      const chunkSize = 3;
      try {
        for (let i = 0; i < targets.length; i += chunkSize) {
          if (signal?.cancelled) return;
          const chunk = targets.slice(i, i + chunkSize);
          const results = await Promise.all(
            chunk.map(async (st) => {
              try {
                const res = await api('getRaportDetail', user, { nisn: st.NISN });
                if (res.status === 'error' || !res.raport) {
                  failedNames.push(st.Nama_Siswa || st.NISN);
                  return null;
                }
                return res.raport;
              } catch {
                failedNames.push(st.Nama_Siswa || st.NISN);
                return null;
              }
            })
          );

          if (signal?.cancelled) return;
          results.forEach((r) => {
            if (r) loaded.push(r);
          });
          setBatchProgress({
            done: Math.min(i + chunk.length, targets.length),
            total: targets.length,
          });
        }

        if (!signal?.cancelled) {
          setRaportList(loaded);
          if (loaded.length === 0) {
            setError('Data raport santri tidak ditemukan.');
          } else if (failedNames.length > 0) {
            setError(
              `Sebagian raport gagal dimuat (${failedNames.length} santri): ${failedNames.slice(0, 5).join(', ')}`
            );
          }
        }
      } catch (err) {
        if (!signal?.cancelled) {
          setRaportList([]);
          setError(err instanceof Error ? err.message : 'Terjadi kesalahan saat mengambil raport.');
        }
      } finally {
        if (!signal?.cancelled) {
          setLoadingRaport(false);
        }
      }
    },
    [user]
  );

  useEffect(() => {
    const signal = { cancelled: false };
    if (printScope === 'perorangan') {
      if (selectedNisn) {
        loadRaportsForTargets(
          [{ NISN: selectedNisn, Nama_Siswa: selectedNisn }],
          signal
        );
      } else {
        setRaportList([]);
      }
    } else if (targetBatchStudents.length > 0) {
      loadRaportsForTargets(targetBatchStudents, signal);
    } else {
      setRaportList([]);
    }
    return () => {
      signal.cancelled = true;
    };
  }, [printScope, selectedNisn, targetBatchStudents, loadRaportsForTargets]);

  // Scale A4 preview proportionally on narrow/mobile viewports without horizontal scroll
  useEffect(() => {
    const updateScale = () => {
      if (!wrapperRef.current) return;
      const availableWidth = wrapperRef.current.clientWidth;
      const a4PixelWidth = 794; // 210mm at 96dpi
      if (availableWidth < a4PixelWidth + 16) {
        setScale(Math.max(0.32, (availableWidth - 16) / a4PixelWidth));
      } else {
        setScale(1);
      }
    };

    updateScale();
    const timer = setTimeout(updateScale, 150);
    window.addEventListener('resize', updateScale);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', updateScale);
    };
  }, [raportList.length]);

  const scopeTitle =
    printScope === 'perorangan'
      ? 'Perorangan'
      : printScope === 'marhalah'
        ? `Per Marhalah (MDT. ${filterMarhalah}${filterKelas !== 'ALL' ? ` Kls ${filterKelas}` : ''})`
        : 'Cetak Keseluruhan';

  return (
    <div className="space-y-4">
      {/* Toolbar di atas lembar raport (disembunyikan saat cetak) */}
      <div className="no-print overflow-hidden rounded-2xl border border-emerald-900/20 bg-white shadow-sm">
        <div className="bg-gradient-to-r from-emerald-950 via-emerald-800 to-teal-900 px-5 py-4 text-white pesantren-pattern">
          <h2 className="text-lg font-extrabold text-white sm:text-xl">Cetak Raport Santri</h2>
          <p className="text-xs text-emerald-100/90 sm:text-sm">
            Pilih mode cetak (Perorangan, Per Marhalah, atau Cetak Keseluruhan) untuk pratinjau A4 dan
            mencetak atau menyimpan sebagai PDF.
          </p>
        </div>

        <div className="space-y-4 p-4">
          {/* Pilihan Mode Cetak (hanya untuk Operator / Wali Kelas) */}
          {!isSantriSelf && (
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-100 pb-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-emerald-950 mr-1">Mode Cetak:</span>
                {[
                  { id: 'perorangan' as PrintScope, label: 'Perorangan', icon: User },
                  { id: 'marhalah' as PrintScope, label: 'Per Marhalah', icon: Layers },
                  { id: 'keseluruhan' as PrintScope, label: 'Cetak Keseluruhan', icon: Users },
                ].map((opt) => {
                  const Icon = opt.icon;
                  const active = printScope === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setPrintScope(opt.id)}
                      className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all ${
                        active
                          ? 'bg-emerald-800 text-amber-200 shadow-xs ring-1 ring-amber-400/50'
                          : 'border border-stone-300 bg-white text-stone-700 hover:bg-emerald-50'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{opt.label}</span>
                    </button>
                  );
                })}
              </div>

              <span className="text-xs font-semibold text-emerald-900 tabular-nums">
                {targetBatchStudents.length} santri terpilih ({scopeTitle})
              </span>
            </div>
          )}

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            {/* Kontrol Filter sesuai Mode Cetak */}
            {printScope === 'perorangan' ? (
              <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
                <label
                  htmlFor="cetak-raport-santri-select"
                  className="text-sm font-bold text-emerald-950 whitespace-nowrap"
                >
                  Pilih Santri:
                </label>
                <select
                  id="cetak-raport-santri-select"
                  disabled={isSantriSelf || loadingStudents}
                  value={selectedNisn}
                  onChange={(e) => setSelectedNisn(e.target.value)}
                  className="w-full max-w-md rounded-lg border border-emerald-300 bg-white px-3 py-2 text-sm font-medium text-stone-900 focus:border-emerald-700 focus:outline-none disabled:bg-stone-100"
                >
                  {students.length === 0 ? (
                    <option value="">
                      {loadingStudents ? 'Memuat daftar santri...' : '-- Tidak ada data santri --'}
                    </option>
                  ) : (
                    students.map((s) => (
                      <option key={s.NISN} value={s.NISN}>
                        {s.Nama_Siswa} ({s.NISN})
                        {s.Jenjang ? ` — ${s.Jenjang} Kls ${s.Kelas || '-'}` : ''}
                      </option>
                    ))
                  )}
                </select>
              </div>
            ) : printScope === 'marhalah' ? (
              <div className="flex flex-1 flex-wrap items-center gap-3">
                <div className="flex items-center gap-2">
                  <label
                    htmlFor="cetak-marhalah-select"
                    className="text-sm font-bold text-emerald-950 whitespace-nowrap"
                  >
                    Marhalah:
                  </label>
                  <select
                    id="cetak-marhalah-select"
                    value={filterMarhalah}
                    onChange={(e) => {
                      setFilterMarhalah(e.target.value as 'Ula' | 'Wustho');
                      setFilterKelas('ALL');
                    }}
                    className="rounded-lg border border-emerald-300 bg-white px-3 py-2 text-sm font-semibold text-stone-900 focus:border-emerald-700 focus:outline-none"
                  >
                    <option value="Ula">MDT. Ula</option>
                    <option value="Wustho">MDT. Wustho</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <label
                    htmlFor="cetak-kelas-select"
                    className="text-sm font-bold text-emerald-950 whitespace-nowrap"
                  >
                    Kelas:
                  </label>
                  <select
                    id="cetak-kelas-select"
                    value={filterKelas}
                    onChange={(e) => setFilterKelas(e.target.value)}
                    className="rounded-lg border border-emerald-300 bg-white px-3 py-2 text-sm font-semibold text-stone-900 focus:border-emerald-700 focus:outline-none"
                  >
                    <option value="ALL">Semua Kelas</option>
                    {getKelasOptions(filterMarhalah).map((k) => (
                      <option key={k} value={k}>
                        Kelas {k}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              <div className="flex-1 text-sm text-stone-700">
                Menampilkan seluruh raport santri terdaftar (MDT. Ula &amp; MDT. Wustho), masing-masing
                dalam 1 halaman A4 terpisah saat dicetak.
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => loadRaportsForTargets(targetBatchStudents)}
                disabled={targetBatchStudents.length === 0 || loadingRaport}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm font-semibold text-stone-700 hover:bg-stone-50 disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${loadingRaport ? 'animate-spin' : ''}`} />
                <span>Muat Ulang</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                disabled={raportList.length === 0 || loadingRaport}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-gradient-to-r from-emerald-800 to-teal-800 px-5 py-2 text-sm font-bold text-white shadow-sm hover:from-emerald-900 hover:to-teal-900 disabled:opacity-50"
              >
                <Printer className="h-4 w-4 text-amber-300" />
                <span>
                  Cetak / Simpan PDF (A4)
                  {raportList.length > 1 ? ` · ${raportList.length} Lembar` : ''}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {error && (
        <AlertBanner
          type="error"
          message={error}
          onDismiss={() => setError('')}
          className="no-print"
        />
      )}

      {(loadingStudents || loadingRaport) && (
        <div className="no-print flex flex-col items-center justify-center gap-3 rounded-xl border border-stone-200 bg-white px-6 py-12 text-center">
          <Loader2 className="h-7 w-7 animate-spin text-emerald-700" />
          <p className="text-sm font-medium text-stone-600 tabular-nums">
            {loadingStudents
              ? 'Memuat daftar santri...'
              : batchProgress.total > 1
                ? `Mengambil raport santri (${batchProgress.done} / ${batchProgress.total})...`
                : 'Mengambil data raport dari server...'}
          </p>
        </div>
      )}

      {!loadingStudents && !loadingRaport && raportList.length === 0 && !error && (
        <div className="no-print rounded-xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-500">
          Tidak ada data santri untuk ditampilkan pada mode {scopeTitle}.
        </div>
      )}

      {/* Lembar Raport A4 (1 atau banyak halaman untuk Per Marhalah / Keseluruhan) */}
      {!loadingRaport && raportList.length > 0 && (
        <div ref={wrapperRef} className="raport-preview-stage">
          {raportList.map((raportItem, idx) => {
            const siswaObj = (raportItem.siswa || {}) as Record<string, unknown>;
            const keyNisn = getStringField(siswaObj, ['NISN', 'nisn'], String(idx));
            return (
              <RaportSheetCard
                key={`${keyNisn}-${idx}`}
                raport={raportItem}
                settings={settings}
                scale={scale}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};
