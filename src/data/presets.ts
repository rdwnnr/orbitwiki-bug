import type {
  CustomContent,
  LanguageOption,
  PalettePreset,
  ProjectSummary,
  TargetLangCode,
  ThemeConfig,
  TranslationGroupId,
  TranslationMessage,
} from '../types';

export const TRANSLATION_GROUP_OPTIONS: Array<{
  id: TranslationGroupId;
  label: string;
  shortLabel: string;
  description: string;
}> = [
  {
    id: 'mediawiki',
    label: 'MediaWiki Core',
    shortLabel: 'MediaWiki Core',
    description: 'Antarmuka inti Wikipedia Bugis, Wikikamus, dan proyek wiki.',
  },
  {
    id: 'ext-visualeditor',
    label: 'VisualEditor',
    shortLabel: 'VisualEditor',
    description: 'Editor visual WYSIWYG tanpa harus menghafal markup wiki.',
  },
  {
    id: 'ext-mobilefrontend',
    label: 'MobileFrontend',
    shortLabel: 'Mobile',
    description: 'Tampilan seluler Wikipedia dan proyek Wikimedia di ponsel.',
  },
  {
    id: 'ext-echo',
    label: 'Echo (Notifikasi)',
    shortLabel: 'Echo',
    description: 'Notifikasi suntingan, diskusi, dan ucapan terima kasih.',
  },
];

export const TARGET_LANG_OPTIONS: Array<{
  code: TargetLangCode;
  label: string;
  shortLabel: string;
  scriptSample: string;
  description: string;
}> = [
  {
    code: 'bug',
    label: 'Bugis Latin (bug)',
    shortLabel: 'Latin (bug)',
    scriptSample: 'Basa Ugi',
    description: 'Terjemahan Bahasa Bugis menggunakan alfabet Latin.',
  },
  {
    code: 'bug-bugi',
    label: 'Bugis Lontara (bug-bugi)',
    shortLabel: 'Lontara (bug-bugi)',
    scriptSample: 'ᨅᨔ ᨕᨘᨁᨗ',
    description: 'Terjemahan Bahasa Bugis dalam Aksara Lontara (U+1A00–U+1A1F).',
  },
];

export function normalizeTranslationGroup(raw: unknown): TranslationGroupId {
  if (
    raw === 'ext-visualeditor' ||
    raw === 'ext-mobilefrontend' ||
    raw === 'ext-echo' ||
    raw === 'mediawiki'
  ) {
    return raw;
  }
  return 'mediawiki';
}

export function normalizeTargetLangCode(raw: unknown): TargetLangCode {
  if (raw === 'bug-bugi' || raw === 'bug') {
    return raw;
  }
  return 'bug';
}

export const LONTARA_CHIPS = [
  {char: 'ᨅ', label: 'ba'},
  {char: 'ᨔ', label: 'sa'},
  {char: 'ᨕ', label: 'a'},
  {char: 'ᨁ', label: 'ga'},
  {char: 'ᨀ', label: 'ka'},
  {char: 'ᨄ', label: 'pa'},
  {char: 'ᨈ', label: 'ta'},
  {char: 'ᨊ', label: 'na'},
  {char: 'ᨌ', label: 'ca'},
  {char: 'ᨎ', label: 'nya'},
  {char: 'ᨐ', label: 'ya'},
  {char: 'ᨑ', label: 'ra'},
  {char: 'ᨒ', label: 'la'},
  {char: 'ᨓ', label: 'wa'},
  {char: 'ᨖ', label: 'ha'},
  {char: 'ᨗ', label: 'i'},
  {char: 'ᨘ', label: 'u'},
  {char: 'ᨙ', label: 'e'},
  {char: 'ᨚ', label: 'o'},
  {char: 'ᨛ', label: 'ae'},
];

export const LANGUAGES: LanguageOption[] = [
  {
    code: 'bug',
    name: 'Bahasa Bugis',
    nativeName: 'Basa Ugi · ᨅᨔ ᨕᨘᨁᨗ',
    scriptNote: 'Mendukung huruf Latin maupun Aksara Lontara (U+1A00–U+1A1F).',
    region: 'Sulawesi Selatan',
    isPrimary: true,
    sampleCompletion: 34.2,
    sampleTranslated: 1094,
    sampleTotal: 3200,
  },
  {
    code: 'bug-bugi',
    name: 'Bahasa Bugis (Lontara)',
    nativeName: 'ᨅᨔ ᨕᨘᨁᨗ',
    scriptNote: 'Terjemahan khusus Aksara Lontara Bugis (U+1A00–U+1A1F).',
    region: 'Sulawesi Selatan',
    isPrimary: true,
    sampleCompletion: 18.0,
    sampleTranslated: 576,
    sampleTotal: 3200,
  },
  {
    code: 'id',
    name: 'Bahasa Indonesia',
    nativeName: 'Bahasa Indonesia',
    region: 'Nasional',
    sampleCompletion: 96.4,
    sampleTranslated: 3085,
    sampleTotal: 3200,
  },
  {
    code: 'mak',
    name: 'Bahasa Makassar',
    nativeName: 'Basa Mangkasaraʼ',
    scriptNote: 'Kerabat dekat Bahasa Bugis di Sulawesi Selatan.',
    region: 'Sulawesi Selatan',
    sampleCompletion: 21.8,
    sampleTranslated: 698,
    sampleTotal: 3200,
  },
  {
    code: 'jv',
    name: 'Bahasa Jawa',
    nativeName: 'Basa Jawa',
    region: 'Jawa Tengah & Timur',
    sampleCompletion: 78.5,
    sampleTranslated: 2512,
    sampleTotal: 3200,
  },
  {
    code: 'su',
    name: 'Bahasa Sunda',
    nativeName: 'Basa Sunda',
    region: 'Jawa Barat',
    sampleCompletion: 67.2,
    sampleTranslated: 2150,
    sampleTotal: 3200,
  },
  {
    code: 'ban',
    name: 'Bahasa Bali',
    nativeName: 'Basa Bali',
    region: 'Bali',
    sampleCompletion: 54.0,
    sampleTranslated: 1728,
    sampleTotal: 3200,
  },
  {
    code: 'min',
    name: 'Bahasa Minangkabau',
    nativeName: 'Baso Minangkabau',
    region: 'Sumatera Barat',
    sampleCompletion: 61.9,
    sampleTranslated: 1981,
    sampleTotal: 3200,
  },
  {
    code: 'ms',
    name: 'Bahasa Melayu',
    nativeName: 'Bahasa Melayu',
    region: 'Nusantara',
    sampleCompletion: 91.2,
    sampleTranslated: 2918,
    sampleTotal: 3200,
  },
  {
    code: 'bjn',
    name: 'Bahasa Banjar',
    nativeName: 'Bahasa Banjar',
    region: 'Kalimantan Selatan',
    sampleCompletion: 42.6,
    sampleTranslated: 1363,
    sampleTotal: 3200,
  },
  {
    code: 'ace',
    name: 'Bahasa Aceh',
    nativeName: 'Bahsa Acèh',
    region: 'Aceh',
    sampleCompletion: 48.3,
    sampleTranslated: 1546,
    sampleTotal: 3200,
  },
  {
    code: 'mad',
    name: 'Bahasa Madura',
    nativeName: 'Bhâsa Madhurâ',
    region: 'Madura',
    sampleCompletion: 39.1,
    sampleTranslated: 1251,
    sampleTotal: 3200,
  },
];

// Bahasa Indonesia dan bahasa wiki daerah di Indonesia (khusus pembanding sesi terjemah)
export const INDONESIAN_REFERENCE_LANGUAGES: Array<{code: string; name: string; region: string}> = [
  {code: 'id', name: 'Bahasa Indonesia', region: 'Nasional'},
  {code: 'ace', name: 'Bahasa Aceh', region: 'Aceh'},
  {code: 'ban', name: 'Bahasa Bali', region: 'Bali'},
  {code: 'bjn', name: 'Bahasa Banjar', region: 'Kalimantan Selatan'},
  {code: 'map-bms', name: 'Bahasa Banyumasan', region: 'Jawa Tengah'},
  {code: 'bbc', name: 'Bahasa Batak Toba', region: 'Sumatera Utara'},
  {code: 'btm', name: 'Bahasa Batak Mandailing', region: 'Sumatera Utara'},
  {code: 'bew', name: 'Bahasa Betawi', region: 'DKI Jakarta'},
  {code: 'bug', name: 'Bahasa Bugis', region: 'Sulawesi Selatan'},
  {code: 'gor', name: 'Bahasa Gorontalo', region: 'Gorontalo'},
  {code: 'jv', name: 'Bahasa Jawa', region: 'Jawa Tengah & Timur'},
  {code: 'mad', name: 'Bahasa Madura', region: 'Madura'},
  {code: 'mak', name: 'Bahasa Makassar', region: 'Sulawesi Selatan'},
  {code: 'min', name: 'Bahasa Minangkabau', region: 'Sumatera Barat'},
  {code: 'nia', name: 'Bahasa Nias', region: 'Sumatera Utara'},
  {code: 'su', name: 'Bahasa Sunda', region: 'Jawa Barat'},
];

export const PROJECTS: ProjectSummary[] = [
  {
    id: 'mediawiki',
    name: 'MediaWiki Core',
    category: 'mediawiki',
    description: 'Antarmuka inti yang digunakan Wikipedia Bugis, Wikikamus, dan ribuan wiki di seluruh dunia.',
    priorityLabel: 'Prioritas Utama',
    totalStrings: 3200,
    translatedPercent: {bug: 34.2, id: 96.4, mak: 21.8, jv: 78.5, su: 67.2, ms: 91.2},
    twUrl: 'https://translatewiki.net/wiki/Translating:MediaWiki',
  },
  {
    id: 'ext-visualeditor',
    name: 'VisualEditor',
    category: 'mediawiki',
    description: 'Editor visual WYSIWYG untuk menyunting artikel wiki tanpa harus menghafal kode markup.',
    priorityLabel: 'Ekstensi MediaWiki',
    totalStrings: 840,
    translatedPercent: {bug: 18.5, id: 94.1, mak: 12.0, jv: 66.3, su: 54.8, ms: 88.0},
    twUrl: 'https://translatewiki.net/wiki/Special:Translate?group=ext-visualeditor-ve',
  },
  {
    id: 'ext-mobilefrontend',
    name: 'MobileFrontend',
    category: 'mediawiki',
    description: 'Tampilan seluler Wikipedia dan proyek Wikimedia untuk pembaca di ponsel.',
    priorityLabel: 'Ekstensi MediaWiki',
    totalStrings: 410,
    translatedPercent: {bug: 26.8, id: 92.7, mak: 15.6, jv: 71.2, su: 62.4, ms: 84.5},
    twUrl: 'https://translatewiki.net/wiki/Special:Translate?group=ext-mobilefrontend',
  },
  {
    id: 'ext-echo',
    name: 'Echo (Notifikasi)',
    category: 'mediawiki',
    description: 'Sistem pemberitahuan suntingan, pesan diskusi, dan ucapan terima kasih di MediaWiki.',
    priorityLabel: 'Ekstensi MediaWiki',
    totalStrings: 295,
    translatedPercent: {bug: 14.2, id: 90.5, mak: 9.4, jv: 58.9, su: 49.0, ms: 82.1},
    twUrl: 'https://translatewiki.net/wiki/Special:Translate?group=ext-echo',
  },
  {
    id: 'out-osm-site',
    name: 'OpenStreetMap',
    category: 'open_source',
    description: 'Platform peta kolaboratif dunia yang dapat disunting siapa saja.',
    priorityLabel: 'Proyek Terbuka',
    totalStrings: 2450,
    translatedPercent: {bug: 9.4, id: 89.2, mak: 6.1, jv: 44.5, su: 38.0, ms: 79.4},
    twUrl: 'https://translatewiki.net/wiki/Translating:OpenStreetMap',
  },
  {
    id: 'out-kiwix-0-index',
    name: 'Kiwix',
    category: 'open_source',
    description: 'Pembaca Wikipedia luring (offline) untuk sekolah dan daerah minim koneksi.',
    priorityLabel: 'Proyek Terbuka',
    totalStrings: 380,
    translatedPercent: {bug: 11.2, id: 84.0, mak: 7.8, jv: 52.0, su: 41.2, ms: 74.6},
    twUrl: 'https://translatewiki.net/wiki/Translating:Kiwix',
  },
  {
    id: 'out-mantis-core',
    name: 'MantisBT',
    category: 'open_source',
    description: 'Pelacak isu dan bug sumber terbuka berbasis web.',
    priorityLabel: 'Proyek Terbuka',
    totalStrings: 1120,
    translatedPercent: {bug: 4.5, id: 76.2, mak: 2.3, jv: 29.8, su: 22.1, ms: 61.5},
    twUrl: 'https://translatewiki.net/wiki/Translating:MantisBT',
  },
  {
    id: 'out-freecol',
    name: 'FreeCol',
    category: 'open_source',
    description: 'Game strategi giliran sumber terbuka yang terinspirasi klasik.',
    priorityLabel: 'Proyek Terbuka',
    totalStrings: 1960,
    translatedPercent: {bug: 3.1, id: 62.4, mak: 1.8, jv: 19.5, su: 14.3, ms: 48.9},
    twUrl: 'https://translatewiki.net/wiki/Translating:FreeCol',
  },
];

// Curated authentic MediaWiki messages used when live API is unreachable or as instant boot queue
export function getFallbackMessages(langCode: string, groupId = 'mediawiki'): TranslationMessage[] {
  const base: Array<{
    groupId: string;
    groupLabel: string;
    key: string;
    source: string;
    doc: string;
    tags?: string[];
  }> = [
    {
      groupId: 'mediawiki',
      groupLabel: 'MediaWiki Core',
      key: 'recentchanges-legend-heading',
      source: 'Recent changes options',
      doc: 'Judul kotak filter pada halaman Perubahan Terbaru (Special:RecentChanges).',
    },
    {
      groupId: 'mediawiki',
      groupLabel: 'MediaWiki Core',
      key: 'savechanges',
      source: 'Save changes',
      doc: 'Tombol utama untuk menyimpan suntingan halaman atau preferensi pengguna.',
    },
    {
      groupId: 'mediawiki',
      groupLabel: 'MediaWiki Core',
      key: 'editsectionhint',
      source: 'Edit section: $1',
      doc: 'Tooltip saat mengarahkan kursor ke tautan sunting bagian. Pertahankan parameter $1.',
    },
    {
      groupId: 'mediawiki',
      groupLabel: 'MediaWiki Core',
      key: 'searchsuggest-search',
      source: 'Search {{SITENAME}}',
      doc: 'Placeholder kolom pencarian utama wiki. Jangan terjemahkan {{SITENAME}}.',
    },
    {
      groupId: 'mediawiki',
      groupLabel: 'MediaWiki Core',
      key: 'watchthis',
      source: 'Watch this page',
      doc: 'Label tombol untuk menambahkan halaman ke daftar pantauan pengguna.',
    },
    {
      groupId: 'mediawiki',
      groupLabel: 'MediaWiki Core',
      key: 'history-title',
      source: 'Revision history of "$1"',
      doc: 'Judul halaman riwayat revisi artikel. Pertahankan variabel $1.',
    },
    {
      groupId: 'mediawiki',
      groupLabel: 'MediaWiki Core',
      key: 'newarticletext',
      source: 'You have followed a link to a page that does not exist yet. To create the page, start typing in the box below.',
      doc: 'Pesan sambutan saat kontributor membuka tautan halaman baru yang belum dibuat.',
    },
    {
      groupId: 'mediawiki',
      groupLabel: 'MediaWiki Core',
      key: 'log-show-hide-patrol',
      source: '$1 patrol log',
      doc: 'Tautan tampil/sembunyikan catatan patroli. $1 akan diganti kata Tampilkan atau Sembunyikan.',
    },
    {
      groupId: 'ext-visualeditor',
      groupLabel: 'VisualEditor',
      key: 'visualeditor-toolbar-savedialog',
      source: 'Publish page',
      doc: 'Label tombol terbitkan di bilah alat VisualEditor.',
    },
    {
      groupId: 'ext-visualeditor',
      groupLabel: 'VisualEditor',
      key: 'visualeditor-dialog-command-help-title',
      source: 'Keyboard shortcuts',
      doc: 'Judul jendela daftar pintasan papan ketik VisualEditor.',
    },
    {
      groupId: 'ext-mobilefrontend',
      groupLabel: 'MobileFrontend',
      key: 'mobile-frontend-editor-continue',
      source: 'Next',
      doc: 'Tombol lanjut ke langkah ringkasan suntingan pada tampilan ponsel.',
    },
    {
      groupId: 'ext-echo',
      groupLabel: 'Echo',
      key: 'echo-notification-markasread',
      source: 'Mark as read',
      doc: 'Aksi untuk menandai satu pemberitahuan wiki sudah dibaca.',
    },
  ];

  const filtered =
    groupId === 'mediawiki' || groupId === 'all'
      ? base
      : base.filter((m) => m.groupId === groupId);
  const pool = filtered.length > 0 ? filtered : base;

  return pool.map((m) => ({
    id: `${m.groupId}:${m.key}`,
    groupId: m.groupId,
    groupLabel: m.groupLabel,
    key: m.key,
    source: m.source,
    translation: '',
    documentation: m.doc,
    tags: m.tags || ['belum'],
    priority: 'high',
    translateUrl: `https://translatewiki.net/wiki/MediaWiki:${encodeURIComponent(m.key)}/${encodeURIComponent(langCode)}?action=edit`,
    isLive: false,
  }));
}

export const PALETTE_PRESETS: PalettePreset[] = [
  {
    id: 'orbital-night',
    name: 'Orbital Night',
    isLight: false,
    bg: '#131a2b',
    spaceBg: '#090d18',
    floorA: '#24304a',
    floorB: '#2a3754',
    wallTop: '#415278',
    wallFront: '#2e3c5c',
    wallTrim: '#5a6e98',
    panel: '#1a2338',
    surface: '#232f4b',
    border: '#43557a',
    text: '#f1f5f9',
    muted: '#9fb0cc',
    accent: '#f5a623',
    accentInk: '#111827',
    anomalyMain: '#22d3ee',
    anomalyAlt: '#f43f5e',
  },
  {
    id: 'lunar-daylight',
    name: 'Lunar Daylight',
    isLight: true,
    bg: '#e5ebf4',
    spaceBg: '#1c2841',
    floorA: '#eef2f7',
    floorB: '#e3e9f2',
    wallTop: '#9fb1c9',
    wallFront: '#c2cfdf',
    wallTrim: '#6f84a3',
    panel: '#ffffff',
    surface: '#f1f5f9',
    border: '#94a3b8',
    text: '#0f172a',
    muted: '#475569',
    accent: '#2563eb',
    accentInk: '#ffffff',
    anomalyMain: '#0891b2',
    anomalyAlt: '#e11d48',
  },
  {
    id: 'solar-amber',
    name: 'Solar Amber',
    isLight: false,
    bg: '#1c1512',
    spaceBg: '#110c09',
    floorA: '#362922',
    floorB: '#3f3028',
    wallTop: '#6b4e3d',
    wallFront: '#4a3529',
    wallTrim: '#8f6a52',
    panel: '#241b16',
    surface: '#31251f',
    border: '#6e5241',
    text: '#fef3e7',
    muted: '#ccb09b',
    accent: '#fb923c',
    accentInk: '#18100c',
    anomalyMain: '#38bdf8',
    anomalyAlt: '#fb7185',
  },
  {
    id: 'emerald-station',
    name: 'Emerald Bio',
    isLight: false,
    bg: '#101d1c',
    spaceBg: '#081211',
    floorA: '#1d3633',
    floorB: '#233f3b',
    wallTop: '#3a665f',
    wallFront: '#284742',
    wallTrim: '#548b82',
    panel: '#152624',
    surface: '#1d3431',
    border: '#3f6e67',
    text: '#ecfdf5',
    muted: '#99c2b9',
    accent: '#34d399',
    accentInk: '#062018',
    anomalyMain: '#f59e0b',
    anomalyAlt: '#e879f9',
  },
  {
    id: 'twilight-berry',
    name: 'Twilight GBA',
    isLight: false,
    bg: '#1d1629',
    spaceBg: '#100b18',
    floorA: '#312645',
    floorB: '#392c50',
    wallTop: '#5e4a82',
    wallFront: '#42335e',
    wallTrim: '#846cb0',
    panel: '#231b33',
    surface: '#2e2442',
    border: '#624f87',
    text: '#f5f0ff',
    muted: '#bbaad6',
    accent: '#ffd166',
    accentInk: '#1e162a',
    anomalyMain: '#2dd4bf',
    anomalyAlt: '#fb7185',
  },
];

export const DEFAULT_THEME: ThemeConfig = {
  presetId: PALETTE_PRESETS[0].id,
  isLight: PALETTE_PRESETS[0].isLight,
  bg: PALETTE_PRESETS[0].bg,
  spaceBg: PALETTE_PRESETS[0].spaceBg,
  floorA: PALETTE_PRESETS[0].floorA,
  floorB: PALETTE_PRESETS[0].floorB,
  wallTop: PALETTE_PRESETS[0].wallTop,
  wallFront: PALETTE_PRESETS[0].wallFront,
  wallTrim: PALETTE_PRESETS[0].wallTrim,
  panel: PALETTE_PRESETS[0].panel,
  surface: PALETTE_PRESETS[0].surface,
  border: PALETTE_PRESETS[0].border,
  text: PALETTE_PRESETS[0].text,
  muted: PALETTE_PRESETS[0].muted,
  accent: PALETTE_PRESETS[0].accent,
  accentInk: PALETTE_PRESETS[0].accentInk,
  anomalyMain: PALETTE_PRESETS[0].anomalyMain,
  anomalyAlt: PALETTE_PRESETS[0].anomalyAlt,
  fontMode: 'pixel_clean',
  uiRadius: 6,
  scanlines: false,
  npcSpeed: 1,
  glitchIntensity: 68,
  anomalyIntervalSec: 300,
  soundEnabled: false,
};

export const DEFAULT_CONTENT: CustomContent = {
  stationName: 'OrbitWiki',
  subtitle: 'Stasiun Lokalisasi MediaWiki · Basa Ugi (bug)',
  anomalyName: 'Anomali-07',
  anomalyGreeting:
    'Krrzt... sinyal pesan MediaWiki ini belum punya padanan. Bisa bantu terjemahkan sekarang?',
  rooms: {
    home: {
      roomTitle: 'Anjungan Utama',
      npcName: 'Komandan Sari',
      shortLabel: 'Beranda',
      greeting:
        'Selamat datang di OrbitWiki! Misi utama kita menerjemahkan antarmuka MediaWiki ke Bahasa Bugis (bug). Pilih bahasa lain kapan saja di Menara Bahasa.',
    },
    mediawiki: {
      roomTitle: 'Lab MediaWiki',
      npcName: 'Teknisi Daeng',
      shortLabel: 'MediaWiki',
      greeting:
        'Di sini semua pesan MediaWiki Core dan ekstensi diprioritaskan paling atas, lengkap dengan sinkronisasi live dari translatewiki.net.',
    },
    languages: {
      roomTitle: 'Menara Bahasa',
      npcName: 'Linguis Andi',
      shortLabel: 'Bahasa',
      greeting:
        'Basa Ugi (bug) aktif sebagai misi utama. Kamu juga bisa berpindah ke bahasa Makassar, Jawa, Sunda, Indonesia, atau kode bahasa kustom.',
    },
    stats: {
      roomTitle: 'Ruang Statistik',
      npcName: 'Analis Rara',
      shortLabel: 'Statistik',
      greeting:
        'Pantau progres terjemahan MediaWiki secara real-time, jumlah draf lokal yang sudah kamu simpan, serta sisa pesan yang menunggu.',
    },
    guide: {
      roomTitle: 'Dek Panduan',
      npcName: 'Arsiparis Bimo',
      shortLabel: 'Panduan',
      greeting:
        'Tiga langkah sederhana agar terjemahan MediaWiki-mu rapi, aman variabelnya, dan siap dikirim resmi ke translatewiki.net.',
    },
    sumangeq: {
      roomTitle: 'Sumangeq Crew',
      npcName: 'Sumangeq Crew',
      shortLabel: 'Ejaan Bugis',
      greeting:
        'Tabeq! Saya Sumangeq Crew, pemandu penulisan Latin Bugis. Yuk pastikan ejaanmu sesuai kaidah glotal q, nasal ringkas, vokal e/é, dan akhiran yang rapi.',
    },
  },
};

export const NPC_COLORS: Record<string, {suit: string; visor: string; trim: string}> = {
  player: {suit: '#f8fafc', visor: '#f5a623', trim: '#ef4444'},
  home: {suit: '#e2e8f0', visor: '#fbbf24', trim: '#d97706'},
  mediawiki: {suit: '#dbeafe', visor: '#38bdf8', trim: '#2563eb'},
  languages: {suit: '#dcfce7', visor: '#34d399', trim: '#059669'},
  stats: {suit: '#fef9c3', visor: '#facc15', trim: '#ca8a04'},
  guide: {suit: '#f3e8ff', visor: '#c084fc', trim: '#7c3aed'},
  sumangeq: {suit: '#ccfbf1', visor: '#f59e0b', trim: '#0f766e'},
  anomaly: {suit: '#cbd5e1', visor: '#22d3ee', trim: '#f43f5e'},
};
