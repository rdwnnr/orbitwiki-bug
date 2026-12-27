import {CUSTOMIZABLE_BUTTONS} from './buttonLabels';
import type {UiSuggestionCategory} from '../types';

export interface UiCatalogItem {
  key: string;
  category: Exclude<UiSuggestionCategory, 'other'>;
  sourceText: string;
  context: string;
}

const MENU_ITEMS: UiCatalogItem[] = [
  {key: 'menu_home', category: 'menu', sourceText: 'Beranda / Anjungan Utama', context: 'Nama ruangan pusat stasiun'},
  {key: 'menu_mediawiki', category: 'menu', sourceText: 'Lab MediaWiki', context: 'Ruang kerja utama penerjemahan pesan'},
  {key: 'menu_languages', category: 'menu', sourceText: 'Menara Bahasa', context: 'Ruang perbandingan & statistik bahasa'},
  {key: 'menu_stats', category: 'menu', sourceText: 'Ruang Statistik', context: 'Ruang progres & angka terjemahan'},
  {key: 'menu_guide', category: 'menu', sourceText: 'Dek Panduan', context: 'Ruang panduan & dokumentasi singkat'},
  {key: 'menu_sumangeq', category: 'menu', sourceText: 'Sumangeq', context: 'Ruang panduan ejaan Bahasa Bugis'},
  {key: 'menu_promo', category: 'menu', sourceText: 'Promo', context: 'Tombol promo hadiah kaus'},
  {key: 'menu_leaderboard', category: 'menu', sourceText: 'Leaderboard / Papan Peringkat', context: 'Daftar urutan poin kontributor'},
  {key: 'menu_mading', category: 'menu', sourceText: 'Mading Orbit', context: 'Papan topik singkat di ruang Orbit'},
  {key: 'menu_glossary', category: 'menu', sourceText: 'Glosari', context: 'Daftar kosakata Bugis yang diterima'},
  {key: 'menu_users', category: 'menu', sourceText: 'Pengguna', context: 'Daftar anggota & status online'},
  {key: 'menu_chat', category: 'menu', sourceText: 'Obrolan', context: 'Pesan langsung antar pengguna & admin'},
  {key: 'menu_profile', category: 'menu', sourceText: 'Profil Saya', context: 'Menu akun pengguna'},
  {key: 'menu_theme', category: 'menu', sourceText: 'Setting Tema Global', context: 'Menu khusus atmin ubah tampilan'},
  {key: 'menu_about', category: 'menu', sourceText: 'Tentang Aplikasi', context: 'Ringkasan informasi aplikasi'},
  {key: 'menu_rewards', category: 'menu', sourceText: 'Poin & Hadiah Kaus', context: 'Panel hadiah & verifikasi poin'},
  {key: 'menu_admin', category: 'menu', sourceText: 'Panel Admin / Atmin', context: 'Halaman pengelolaan & tinjauan'},
  {key: 'menu_ui_suggestions', category: 'menu', sourceText: 'Saran Bahasa Bugis', context: 'Menu usulan terjemahan UI'},
];

const BUTTON_ITEMS: UiCatalogItem[] = CUSTOMIZABLE_BUTTONS.map((btn) => ({
  key: btn.id,
  category: 'button',
  sourceText: btn.defaultText,
  context: btn.label,
}));

const TECHNICAL_ITEMS: UiCatalogItem[] = [
  {key: 'tech_online', category: 'technical', sourceText: 'Online', context: 'Status pengguna sedang aktif di aplikasi'},
  {key: 'tech_offline', category: 'technical', sourceText: 'Offline', context: 'Status pengguna sedang tidak aktif'},
  {key: 'tech_pending', category: 'technical', sourceText: 'Menunggu Tinjauan', context: 'Status kiriman belum diperiksa admin'},
  {key: 'tech_approved', category: 'technical', sourceText: 'Diterima', context: 'Status kiriman telah disetujui'},
  {key: 'tech_rejected', category: 'technical', sourceText: 'Ditolak', context: 'Status kiriman perlu diperbaiki'},
  {key: 'tech_revision', category: 'technical', sourceText: 'Revisi', context: 'Perbaikan untuk terjemahan yang sudah ada'},
  {key: 'tech_draft', category: 'technical', sourceText: 'Draf', context: 'Simpanan sementara sebelum dikirim resmi'},
  {key: 'tech_live_sync', category: 'technical', sourceText: 'Sinkron live', context: 'Data terhubung langsung ke translatewiki.net'},
  {key: 'tech_inspect_mode', category: 'technical', sourceText: 'Mode Inspeksi', context: 'Akses baca-saja untuk akun yang diblokir'},
  {key: 'tech_placeholder', category: 'technical', sourceText: 'Variabel terlindungi ($1, PLURAL, tag HTML)', context: 'Kode teknis yang tidak boleh diubah'},
  {key: 'tech_pinned', category: 'technical', sourceText: 'Disematkan', context: 'Topik mading yang ditempel di paling atas'},
  {key: 'tech_points', category: 'technical', sourceText: 'Poin', context: 'Satuan skor kontribusi terjemahan'},
  {key: 'tech_rank', category: 'technical', sourceText: 'Peringkat', context: 'Posisi kontributor pada leaderboard'},
  {key: 'tech_source_text', category: 'technical', sourceText: 'Teks Sumber', context: 'Kalimat asli yang harus diterjemahkan'},
  {key: 'tech_translation', category: 'technical', sourceText: 'Terjemahan', context: 'Hasil alih bahasa oleh kontributor'},
  {key: 'tech_search', category: 'technical', sourceText: 'Cari...', context: 'Kolom pencarian data'},
  {key: 'tech_save', category: 'technical', sourceText: 'Simpan', context: 'Aksi menyimpan perubahan'},
  {key: 'tech_cancel', category: 'technical', sourceText: 'Batal', context: 'Aksi membatalkan tindakan'},
  {key: 'tech_delete', category: 'technical', sourceText: 'Hapus', context: 'Aksi menghapus item'},
  {key: 'tech_close', category: 'technical', sourceText: 'Tutup', context: 'Aksi menutup jendela/panel'},
];

const EXPLANATION_ITEMS: UiCatalogItem[] = [
  {
    key: 'exp_welcome',
    category: 'explanation',
    sourceText: 'Kantor virtual stasiun luar angkasa untuk menerjemahkan antarmuka MediaWiki ke Bahasa Bugis.',
    context: 'Deskripsi utama aplikasi',
  },
  {
    key: 'exp_mediawiki_lab',
    category: 'explanation',
    sourceText: 'Semua pesan MediaWiki Core dan ekstensi diprioritaskan paling atas, lengkap dengan sinkronisasi live dari translatewiki.net.',
    context: 'Penjelasan Lab MediaWiki',
  },
  {
    key: 'exp_anomaly',
    category: 'explanation',
    sourceText: 'Karakter Anomali muncul tiap 5 menit membawa pertanyaan terjemahan bonus poin.',
    context: 'Penjelasan fitur Anomali',
  },
  {
    key: 'exp_global_lock',
    category: 'explanation',
    sourceText: 'Grup proyek dan aksara target (bug Latin atau bug-bugi Lontara) ditetapkan atmin secara global.',
    context: 'Penjelasan kunci fokus terjemahan',
  },
  {
    key: 'exp_glossary',
    category: 'explanation',
    sourceText: 'Kosakata yang sering dipakai dari terjemahan yang sudah diterima admin.',
    context: 'Penjelasan menu Glosari',
  },
  {
    key: 'exp_mading',
    category: 'explanation',
    sourceText: 'Papan untuk berbagi topik singkat, pertanyaan, saran, atau info antar penghuni stasiun Orbit.',
    context: 'Penjelasan Papan Mading',
  },
  {
    key: 'exp_variable_warning',
    category: 'explanation',
    sourceText: 'Pertahankan simbol variabel seperti $1, $2, dan kurung siku agar pesan tidak rusak di sistem MediaWiki.',
    context: 'Peringatan teknis saat menerjemahkan',
  },
  {
    key: 'exp_blocked_notice',
    category: 'explanation',
    sourceText: 'Akunmu sedang dalam mode inspeksi dan hanya dapat melihat leaderboard, pengguna online, dan mading.',
    context: 'Pesan bagi akun yang diblokir',
  },
];

export const UI_TRANSLATION_CATALOG: UiCatalogItem[] = [
  ...MENU_ITEMS,
  ...BUTTON_ITEMS,
  ...TECHNICAL_ITEMS,
  ...EXPLANATION_ITEMS,
];
