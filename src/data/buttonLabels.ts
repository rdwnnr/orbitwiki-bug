export interface ButtonLabelDef {
  id: string;
  label: string;
  defaultText: string;
  group: string;
}

export const CUSTOMIZABLE_BUTTONS: ButtonLabelDef[] = [
  {
    id: 'btn_translate',
    label: 'Tombol terjemah (simpan ke antrean)',
    defaultText: 'Terjemah',
    group: 'Sesi Terjemahan',
  },
  {
    id: 'btn_send_wiki',
    label: 'Tombol kirim resmi ke translatewiki.net',
    defaultText: 'Kirim resmi ke translatewiki.net',
    group: 'Sesi Terjemahan',
  },
  {
    id: 'btn_profile_tw_id',
    label: 'Tombol arahkan isi ID translatewiki',
    defaultText: 'Isi ID translatewiki.net di Profil',
    group: 'Sesi Terjemahan',
  },
  {
    id: 'btn_login_to_save',
    label: 'Tombol ajak login sebelum terjemah',
    defaultText: 'Login untuk Terjemah',
    group: 'Sesi Terjemahan',
  },
  {
    id: 'btn_prev_msg',
    label: 'Tombol pesan sebelumnya (←)',
    defaultText: 'Sebelumnya',
    group: 'Sesi Terjemahan',
  },
  {
    id: 'btn_next_msg',
    label: 'Tombol pesan berikutnya (→)',
    defaultText: 'Berikutnya',
    group: 'Sesi Terjemahan',
  },
  {
    id: 'btn_sync_messages',
    label: 'Tombol sinkron ulang pesan',
    defaultText: 'Sinkron',
    group: 'Sesi Terjemahan',
  },
  {
    id: 'btn_anomaly_draft',
    label: 'Tombol simpan jawaban Anomali',
    defaultText: 'Terjemah',
    group: 'Anomali',
  },
  {
    id: 'btn_anomaly_send',
    label: 'Tombol kirim resmi Anomali',
    defaultText: 'Kirim Resmi ke translatewiki.net',
    group: 'Anomali',
  },
  {
    id: 'btn_anomaly_skip',
    label: 'Tombol ganti soal Anomali',
    defaultText: 'Ganti',
    group: 'Anomali',
  },
  {
    id: 'btn_summon_anomaly',
    label: 'Tombol panggil Anomali di Beranda',
    defaultText: 'Panggil Pertanyaan Anomali Sekarang',
    group: 'Beranda & Header',
  },
  {
    id: 'btn_header_login',
    label: 'Tombol Masuk (Header)',
    defaultText: 'Masuk',
    group: 'Beranda & Header',
  },
  {
    id: 'btn_header_logout',
    label: 'Tombol Keluar (Header)',
    defaultText: 'Keluar',
    group: 'Beranda & Header',
  },
  {
    id: 'promo_details_btn',
    label: 'Tombol lihat detail hadiah (Popup)',
    defaultText: 'Lihat Detail Hadiah',
    group: 'Beranda & Header',
  },
  {
    id: 'btn_nav_mobile_translate',
    label: 'Tombol Terjemah (Bawah HP)',
    defaultText: 'Terjemah',
    group: 'Beranda & Header',
  },
];

export const BUTTON_DEFAULT_MAP: Record<string, string> = Object.fromEntries(
  CUSTOMIZABLE_BUTTONS.map((b) => [b.id, b.defaultText]),
);

export function getButtonLabel(publicTexts: Record<string, string>, id: string): string {
  const override = publicTexts[id];
  if (typeof override === 'string' && override.trim()) return override.trim();
  return BUTTON_DEFAULT_MAP[id] || id;
}
