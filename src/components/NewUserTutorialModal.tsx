import React, {useEffect, useState} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ExternalLink,
  Gift,
  Globe,
  MapPin,
  Sparkles,
  X,
} from 'lucide-react';
import type {CampaignPeriod, ThemeConfig, UserProfile} from '../types';
import {
  ANOMALY_DAILY_BONUS_LIMIT,
  DEFAULT_PRIZE_VALUE_IDR,
  DEFAULT_TARGET_POINTS,
  calculateRupiahPerPoint,
  formatIdr,
} from '../utils/points';
import {BUGIS_DIALECTS, REFERRAL_BONUS_POINTS, REFERRAL_TARGET_TRANSLATIONS} from '../utils/userUtils';

interface NewUserTutorialModalProps {
  open: boolean;
  theme: ThemeConfig;
  userProfile: UserProfile | null;
  campaign: CampaignPeriod;
  anomalyUsedToday: number;
  onSaveProfile: (patch: {dialect: string; translatewikiId: string}) => Promise<void>;
  onComplete: (startTranslate: boolean) => void;
  onClose: () => void;
}

const SPELLING_RULES = [
  {
    title: 'Tanda glotal pakai q',
    desc: 'Gunakan huruf q untuk bunyi glotal, bukan apostrof (\') atau k.',
    example: 'bémbéq, mabbacaq',
  },
  {
    title: 'Peringkasan nasal rangkap',
    desc: 'Ringkas ngng menjadi nng dan nyny menjadi nny.',
    example: 'manngé, mannyameng',
  },
  {
    title: 'Peringkasan iya / uwa',
    desc: 'Ringkas iya menjadi ia dan uwa menjadi ua.',
    example: 'ia, ua, taua',
  },
  {
    title: 'Huruf mati tengah & akhir',
    desc: 'Tengah kata hanya nasal m (b/p), n (t/d/r), ng (k/g) & glotal q. Akhiran hanya ng, q, atau vokal terbuka.',
    example: 'mattampa, taddampeng',
  },
  {
    title: 'Bedakan e (pepet) & é (taling)',
    desc: 'Gunakan e untuk pepet dan é untuk bunyi taling (tombol pintasan é, nng, nny tersedia di kolom terjemahan).',
    example: 'tellu vs bémbéq',
  },
  {
    title: 'Kata tanpa padanan Bugis',
    desc: 'Jika suatu istilah belum memiliki padanan Bugis yang umum, diperbolehkan memakai Bahasa Indonesia.',
    example: 'server, cookie, plugin',
  },
];

const STEPS = [
  {id: 'dialect', label: 'Dialek', icon: MapPin},
  {id: 'wiki', label: 'Akun Wiki', icon: Globe},
  {id: 'spelling', label: 'Ejaan', icon: BookOpen},
  {id: 'rewards', label: 'Hadiah', icon: Gift},
] as const;

export const NewUserTutorialModal: React.FC<NewUserTutorialModalProps> = ({
  open,
  theme,
  userProfile,
  campaign,
  anomalyUsedToday,
  onSaveProfile,
  onComplete,
  onClose,
}) => {
  const [step, setStep] = useState(0);
  const [dialect, setDialect] = useState('');
  const [translatewikiId, setTranslatewikiId] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setStep(0);
    setDialect(userProfile?.dialect || '');
    setTranslatewikiId(userProfile?.translatewikiId || '');
  }, [open, userProfile?.dialect, userProfile?.translatewikiId]);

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
  const prizeValueIdr = campaign.prizeValueIdr ?? DEFAULT_PRIZE_VALUE_IDR;
  const targetPoints = campaign.targetPoints || DEFAULT_TARGET_POINTS;
  const rpPerPoint = calculateRupiahPerPoint(prizeValueIdr, targetPoints);
  const anomalyRemaining = Math.max(0, ANOMALY_DAILY_BONUS_LIMIT - anomalyUsedToday);

  const persistIfChanged = async () => {
    if (!userProfile) return;
    const nextDialect = dialect.trim();
    const nextTwId = translatewikiId.trim();
    if (
      nextDialect !== (userProfile.dialect || '').trim() ||
      nextTwId !== (userProfile.translatewikiId || '').trim()
    ) {
      setSaving(true);
      try {
        await onSaveProfile({dialect: nextDialect, translatewikiId: nextTwId});
      } finally {
        setSaving(false);
      }
    }
  };

  const handleNext = async () => {
    if (step === 0 || step === 1) {
      await persistIfChanged();
    }
    if (step < STEPS.length - 1) {
      setStep((s) => s + 1);
    } else {
      await persistIfChanged();
      onComplete(true);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Panduan Kontributor Baru OrbitWiki Bugis"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm md:p-4"
      onClick={onClose}
    >
      <div
        className="pixel-panel relative flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden"
        style={{
          backgroundColor: theme.panel,
          color: theme.text,
          borderColor: theme.accent,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex shrink-0 items-center justify-between gap-3 px-4 py-3"
          style={{backgroundColor: theme.surface, borderBottom: `2px solid ${theme.border}`}}
        >
          <div className="min-w-0">
            <div className="font-mono text-[10px] uppercase tracking-wider" style={{color: theme.accent}}>
              Panduan Kontributor Baru · {step + 1}/{STEPS.length}
            </div>
            <h2 className={`${headingFont} truncate text-sm md:text-base`} style={{color: theme.text}}>
              {step === 0 && 'Selamat Datang! Pilih Dialek Bugis'}
              {step === 1 && 'Buat & Hubungkan Akun translatewiki.net'}
              {step === 2 && 'Aturan Ejaan Latin Bugis (Sumangeq Crew)'}
              {step === 3 && 'Skema Poin, Bonus & Hadiah'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panduan"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded hover:opacity-85"
            style={{backgroundColor: theme.panel, color: theme.muted}}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Step Indicator */}
        <div
          className="grid shrink-0 grid-cols-4 gap-1 px-4 py-2"
          style={{borderBottom: `1px solid ${theme.border}`}}
        >
          {STEPS.map((s, idx) => {
            const Icon = s.icon;
            const active = idx === step;
            const done = idx < step;
            return (
              <button
                key={s.id}
                type="button"
                onClick={() => setStep(idx)}
                className="flex items-center justify-center gap-1 rounded py-1.5 text-[11px] font-semibold transition-colors"
                style={{
                  backgroundColor: active ? `${theme.accent}26` : 'transparent',
                  color: active ? theme.accent : done ? theme.text : theme.muted,
                  border: `1px solid ${active ? theme.accent : 'transparent'}`,
                }}
              >
                {done ? <CheckCircle2 className="h-3 w-3" style={{color: '#34d399'}} /> : <Icon className="h-3 w-3" />}
                <span className="hidden sm:inline">{s.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="studio-scroll min-h-0 flex-1 space-y-3 overflow-y-auto p-4 text-xs leading-relaxed">
          {step === 0 && (
            <div className="space-y-3">
              <p style={{color: theme.muted}}>
                Setiap daerah di Sulawesi Selatan memiliki kekhasan kosakata Bugis. Pilih dialek yang paling sering Anda gunakan agar peninjau (admin) memahami pilihan kata Anda.
              </p>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {BUGIS_DIALECTS.map((d) => {
                  const selected = dialect === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDialect(d)}
                      className="rounded px-2.5 py-2 text-left text-xs font-semibold transition-colors"
                      style={{
                        backgroundColor: selected ? theme.accent : theme.surface,
                        color: selected ? theme.accentInk : theme.text,
                        border: `1px solid ${selected ? theme.accent : theme.border}`,
                      }}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
              <div className="space-y-1">
                <label className="block text-[11px] font-medium" style={{color: theme.muted}}>
                  Atau ketik dialek lain (opsional)
                </label>
                <input
                  type="text"
                  maxLength={40}
                  value={dialect}
                  onChange={(e) => setDialect(e.target.value)}
                  placeholder="mis. Bone Selatan, Wajo, Soppeng..."
                  className="w-full rounded px-3 py-2 text-xs outline-none"
                  style={{
                    backgroundColor: theme.surface,
                    color: theme.text,
                    border: `1px solid ${theme.border}`,
                  }}
                />
              </div>
              {!userProfile && (
                <p className="rounded px-3 py-2 text-[11px]" style={{backgroundColor: theme.surface, color: theme.accent}}>
                  Masuk dengan Google terlebih dahulu agar pilihan dialek tersimpan permanen di profil Anda.
                </p>
              )}
            </div>
          )}

          {step === 1 && (
            <div className="space-y-3">
              <div
                className="space-y-2 rounded p-3"
                style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
              >
                <div className="font-semibold" style={{color: theme.accent}}>
                  Sangat disarankan membuat akun translatewiki.net
                </div>
                <p style={{color: theme.muted}}>
                  Dengan akun resmi di <strong style={{color: theme.text}}>translatewiki.net</strong>, terjemahan Anda langsung masuk ke antarmuka MediaWiki/Wikipedia Bugis dan mendapat bonus <strong style={{color: theme.accent}}>+2 poin</strong> setiap pesan resmi!
                </p>
                <a
                  href="https://translatewiki.net/wiki/Special:CreateAccount"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pixel-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold"
                  style={{backgroundColor: theme.accent, color: theme.accentInk}}
                >
                  Buat Akun translatewiki.net
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>

              <div className="space-y-1.5">
                <label className="block font-medium" style={{color: theme.text}}>
                  ID / Username translatewiki.net Anda (opsional sekarang)
                </label>
                <input
                  type="text"
                  maxLength={60}
                  value={translatewikiId}
                  onChange={(e) => setTranslatewikiId(e.target.value)}
                  placeholder="mis. Ridwanggg"
                  className="w-full rounded px-3 py-2 text-xs outline-none"
                  style={{
                    backgroundColor: theme.surface,
                    color: theme.text,
                    border: `1px solid ${theme.border}`,
                  }}
                />
                <p className="text-[11px]" style={{color: theme.muted}}>
                  Jika belum punya ID, Anda tetap bisa menyimpan <strong>Draf</strong> dan melengkapinya nanti lewat menu Profil Pengguna.
                </p>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-2">
              <p style={{color: theme.muted}}>
                Ikuti pedoman ejaan Latin Bugis berikut agar terjemahan rapi, konsisten, dan lebih mudah diterima admin:
              </p>
              <div className="space-y-1.5">
                {SPELLING_RULES.map((rule, idx) => (
                  <div
                    key={rule.title}
                    className="rounded px-3 py-2"
                    style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-semibold" style={{color: theme.accent}}>
                        {idx + 1}. {rule.title}
                      </span>
                      <span className="shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px]" style={{backgroundColor: theme.panel, color: theme.text}}>
                        {rule.example}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px]" style={{color: theme.muted}}>
                      {rule.desc}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-3">
              <div
                className="flex items-center justify-between gap-3 rounded p-3"
                style={{backgroundColor: theme.surface, border: `1.5px solid ${theme.accent}`}}
              >
                <div className="min-w-0">
                  <div className="inline-flex items-center gap-1 text-[11px] font-semibold" style={{color: theme.accent}}>
                    <Sparkles className="h-3 w-3" />
                    Hadiah Periode Aktif
                  </div>
                  <div className="truncate text-sm font-bold">{campaign.prizeName}</div>
                  <div className="text-[11px]" style={{color: theme.muted}}>
                    Target {targetPoints.toLocaleString('id-ID')} poin terverifikasi (~{formatIdr(rpPerPoint)}/poin)
                  </div>
                </div>
                <div className="shrink-0 font-mono text-sm font-bold" style={{color: theme.accent}}>
                  {formatIdr(prizeValueIdr)}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-1.5">
                {[
                  {label: 'Pesan singkat (1–3 kata)', pts: '3 poin'},
                  {label: 'Pesan sedang (4–10 kata)', pts: '6 poin'},
                  {label: 'Pesan panjang (>10 kata)', pts: '12 poin'},
                  {label: 'Bonus kirim resmi ke translatewiki.net', pts: '+2 poin'},
                  {
                    label: `Bonus tantangan Anomali (maks ${ANOMALY_DAILY_BONUS_LIMIT}×/hari)`,
                    pts: `+2 poin · sisa ${anomalyRemaining}/${ANOMALY_DAILY_BONUS_LIMIT}`,
                  },
                  {label: 'Bonus revisi terjemahan Anomali diterima', pts: '+3 poin'},
                  {
                    label: `Bonus ajak teman (${REFERRAL_TARGET_TRANSLATIONS} terjemahan diterima)`,
                    pts: `+${REFERRAL_BONUS_POINTS} poin`,
                  },
                ].map((item) => (
                  <div
                    key={item.label}
                    className="flex items-center justify-between gap-2 rounded px-3 py-1.5"
                    style={{backgroundColor: theme.surface}}
                  >
                    <span>{item.label}</span>
                    <span className="shrink-0 font-mono text-[11px] font-semibold" style={{color: theme.accent}}>
                      {item.pts}
                    </span>
                  </div>
                ))}
              </div>
              <p className="text-[11px]" style={{color: theme.muted}}>
                Poin dihitung setelah diperiksa &amp; disetujui admin. Terjemahan duplikat yang sudah pernah diterima akan otomatis ditolak agar persaingan tetap adil.
              </p>
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="flex shrink-0 items-center justify-between gap-2 px-4 py-3"
          style={{backgroundColor: theme.surface, borderTop: `1px solid ${theme.border}`}}
        >
          <button
            type="button"
            onClick={() => (step === 0 ? onComplete(false) : setStep((s) => s - 1))}
            className="inline-flex items-center gap-1 rounded px-3 py-2 text-xs font-semibold hover:opacity-85"
            style={{backgroundColor: theme.panel, color: theme.muted}}
          >
            {step === 0 ? (
              'Lewati'
            ) : (
              <>
                <ArrowLeft className="h-3.5 w-3.5" />
                Kembali
              </>
            )}
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleNext()}
            className="pixel-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold disabled:opacity-60"
            style={{backgroundColor: theme.accent, color: theme.accentInk}}
          >
            {saving
              ? 'Menyimpan...'
              : step < STEPS.length - 1
                ? 'Lanjut'
                : 'Simpan & Mulai Terjemah'}
            {step < STEPS.length - 1 && <ArrowRight className="h-3.5 w-3.5" />}
          </button>
        </div>
      </div>
    </div>
  );
};
