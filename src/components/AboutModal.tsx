import React, {useEffect} from 'react';
import {
  BookOpen,
  ClipboardList,
  Globe2,
  Info,
  Languages,
  MessageSquare,
  Rocket,
  ShieldCheck,
  Sparkles,
  Trophy,
  X,
} from 'lucide-react';
import type {ThemeConfig} from '../types';

interface AboutModalProps {
  open: boolean;
  theme: ThemeConfig;
  stationName: string;
  stationLogoUrl?: string;
  onOpenUiSuggestions?: () => void;
  onClose: () => void;
}

export const AboutModal: React.FC<AboutModalProps> = ({
  open,
  theme,
  stationName,
  stationLogoUrl,
  onOpenUiSuggestions,
  onClose,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const headingFont = theme.fontMode === 'pixel_clean' ? 'font-pixel' : 'font-sans font-bold';

  const features = [
    {
      icon: Rocket,
      title: 'Stasiun Virtual Pixel Art',
      desc: 'Jelajahi 6 ruangan kolaboratif bergaya GBA (Anjungan, Lab MediaWiki, Menara Bahasa, Statistik, Panduan, dan Sumangeq) bersama kontributor yang sedang online.',
    },
    {
      icon: Globe2,
      title: 'Sinkronisasi translatewiki.net',
      desc: 'Mengambil pesan dan statistik resmi MediaWiki Core, VisualEditor, MobileFrontend, dan Echo secara live, mendukung Bugis Latin (bug) maupun Aksara Lontara (bug-bugi).',
    },
    {
      icon: Sparkles,
      title: 'Karakter Anomali Tiap 5 Menit',
      desc: 'NPC glitch acak yang muncul berkala membawa tantangan terjemahan atau revisi untuk poin bonus harian.',
    },
    {
      icon: ClipboardList,
      title: 'Mading & Papan Leaderboard Tengah',
      desc: 'Papan Mading topik singkat dan Papan Leaderboard berdiri berdampingan di koridor tengah stasiun untuk diskusi ringan dan memantau peringkat kontributor.',
    },
    {
      icon: BookOpen,
      title: 'Glosari Bugis Otomatis',
      desc: 'Kumpulan padanan kata yang sering digunakan dari terjemahan yang telah diterima agar istilah tetap seragam.',
    },
    {
      icon: MessageSquare,
      title: 'Obrolan Real-Time & Kehadiran',
      desc: 'Pantau status online admin/atmin dan sesama kontributor secara langsung serta kirim pesan cepat ketika sedang aktif.',
    },
    {
      icon: ShieldCheck,
      title: 'Tiga Tingkat Peran & Kurasi',
      desc: 'Struktur atmin (pengendali global), admin (peninjau terjemahan), dan pengguna (kontributor) menjaga kualitas hasil terjemahan dan kenyamanan komunitas.',
    },
    {
      icon: Languages,
      title: 'Usulan Lokalisasi Antarmuka',
      desc: 'Pengguna bisa mengusulkan terjemahan Bahasa Bugis untuk nama menu, tombol, istilah teknis, dan teks penjelasan aplikasi.',
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{backgroundColor: 'rgba(6, 10, 20, 0.74)', backdropFilter: 'blur(3px)'}}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Tentang Aplikasi OrbitWiki Bugis"
    >
      <div
        className="pixel-panel relative flex max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden"
        style={{
          backgroundColor: theme.panel,
          color: theme.text,
          borderColor: theme.accent,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex shrink-0 items-center justify-between gap-2 px-4 py-3"
          style={{borderBottom: `1px solid ${theme.border}`}}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            {stationLogoUrl ? (
              <img
                src={stationLogoUrl}
                alt={stationName}
                className="h-8 w-8 shrink-0 rounded object-cover"
                style={{border: `1px solid ${theme.border}`}}
              />
            ) : (
              <div
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded"
                style={{backgroundColor: theme.surface, color: theme.accent, border: `1px solid ${theme.border}`}}
              >
                <Info className="h-4 w-4" />
              </div>
            )}
            <div className="min-w-0">
              <h2 className={`${headingFont} truncate text-sm`} style={{color: theme.accent}}>
                Tentang {stationName}
              </h2>
              <p className="truncate text-[10px]" style={{color: theme.muted}}>
                Kantor virtual penerjemahan MediaWiki · Bahasa Bugis (bug & bug-bugi)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded transition-opacity hover:opacity-85"
            style={{backgroundColor: theme.surface, color: theme.text}}
            aria-label="Tutup tentang aplikasi"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="studio-scroll flex-1 space-y-4 overflow-y-auto px-4 py-4">
          <div
            className="space-y-2 rounded p-3.5 text-xs leading-relaxed"
            style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
          >
            <p className="font-semibold" style={{color: theme.text}}>
              Apa itu {stationName}?
            </p>
            <p style={{color: theme.muted}}>
              <strong>{stationName}</strong> adalah ruang kerja virtual bergaya stasiun luar angkasa pixel art untuk
              membuat kegiatan menerjemahkan antarmuka <strong>MediaWiki</strong> di{' '}
              <strong>translatewiki.net</strong> menjadi lebih ramah, kolaboratif, dan menyenangkan—dengan fokus utama
              pelestarian <strong>Bahasa Bugis</strong> baik dalam tulisan Latin (<code>bug</code>) maupun Aksara Lontara
              (<code>bug-bugi</code> · <span className="font-lontara">ᨅᨔ ᨕᨘᨁᨗ</span>).
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {features.map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className="rounded p-3"
                  style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
                >
                  <div className="flex items-center gap-1.5 text-xs font-bold" style={{color: theme.accent}}>
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate">{feat.title}</span>
                  </div>
                  <p className="mt-1 text-[11px] leading-relaxed" style={{color: theme.muted}}>
                    {feat.desc}
                  </p>
                </div>
              );
            })}
          </div>

          <div
            className="flex flex-wrap items-center justify-between gap-2 rounded p-3 text-[11px]"
            style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
          >
            <div className="flex items-center gap-2" style={{color: theme.muted}}>
              <Trophy className="h-4 w-4 shrink-0" style={{color: theme.accent}} />
              <span>Bantu menerjemahkan nama menu & istilah teknis aplikasi ini ke Bahasa Bugis!</span>
            </div>
            {onOpenUiSuggestions && (
              <button
                type="button"
                onClick={onOpenUiSuggestions}
                className="pixel-btn shrink-0 px-3 py-1.5 text-[11px] font-bold"
                style={{backgroundColor: theme.accent, color: theme.accentInk}}
              >
                Beri Saran Bahasa
              </button>
            )}
          </div>
        </div>

        <div
          className="shrink-0 px-4 py-2 text-center text-[10px]"
          style={{color: theme.muted, borderTop: `1px solid ${theme.border}`}}
        >
          Terhubung dengan translatewiki.net · Dibangun untuk komunitas kontributor Bahasa Bugis.
        </div>
      </div>
    </div>
  );
};
