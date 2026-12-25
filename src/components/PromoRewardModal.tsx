import React, {useEffect} from 'react';
import {Gift, Music, Sparkles, X} from 'lucide-react';
import type {CampaignPeriod, ThemeConfig} from '../types';
import {EditableText} from './EditableTextContext';
import {EditableTitle} from './EditableTitle';
import {DEFAULT_TARGET_POINTS, formatIdr} from '../utils/points';

interface PromoRewardModalProps {
  open: boolean;
  theme: ThemeConfig;
  campaign: CampaignPeriod;
  userPoints: number;
  musicPlaying: boolean;
  stationLogoUrl?: string;
  isAdmin: boolean;
  ctaLabel: string;
  onSaveCtaLabel: (next: string) => void;
  onClose: () => void;
  onStartTranslate: () => void;
  onOpenDetails: () => void;
  onToggleMusic: () => void;
}

export const PromoRewardModal: React.FC<PromoRewardModalProps> = ({
  open,
  theme,
  campaign,
  userPoints,
  musicPlaying,
  stationLogoUrl,
  isAdmin,
  ctaLabel,
  onSaveCtaLabel,
  onClose,
  onStartTranslate,
  onOpenDetails,
  onToggleMusic,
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

  const target = campaign.targetPoints || DEFAULT_TARGET_POINTS;
  const pct = Math.min(100, Math.round((userPoints / Math.max(1, target)) * 1000) / 10);
  const headingFont = theme.fontMode === 'pixel_clean' ? 'font-pixel' : 'font-sans font-bold';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Promo Hadiah ${campaign.prizeName}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="pixel-panel relative w-full max-w-md overflow-hidden"
        style={{
          backgroundColor: theme.panel,
          color: theme.text,
          borderColor: theme.accent,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Tutup promo hadiah"
          className="absolute top-3 right-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white transition-opacity hover:opacity-85"
        >
          <X className="h-4 w-4" />
        </button>

        {/* Visual Showcase */}
        <div
          className="relative flex h-48 w-full items-center justify-center overflow-hidden"
          style={{backgroundColor: theme.spaceBg, borderBottom: `2px solid ${theme.border}`}}
        >
          {campaign.imageUrl ? (
            <img
              src={campaign.imageUrl}
              alt={campaign.prizeName}
              className="h-full w-full object-cover"
            />
          ) : (
            <div className="flex flex-col items-center gap-2 text-center">
              <div
                className="relative flex h-20 w-20 items-center justify-center rounded-lg"
                style={{
                  backgroundColor: theme.surface,
                  border: `2px solid ${theme.accent}`,
                  boxShadow: `0 0 28px ${theme.accent}44`,
                }}
              >
                {stationLogoUrl ? (
                  <img
                    src={stationLogoUrl}
                    alt=""
                    className="h-12 w-12 object-contain"
                  />
                ) : (
                  <Gift className="h-10 w-10" style={{color: theme.accent}} />
                )}
              </div>
              <span className="font-pixel text-[11px]" style={{color: theme.anomalyMain}}>
                Hadiah Spesial Periode Ini
              </span>
            </div>
          )}

          <div
            className="absolute bottom-2.5 left-3 inline-flex items-center gap-1 rounded px-2 py-0.5 text-[11px] font-semibold"
            style={{backgroundColor: theme.accent, color: theme.accentInk}}
          >
            <Sparkles className="h-3 w-3" />
            Senilai {formatIdr(campaign.prizeValueIdr)}
          </div>
        </div>

        {/* Promo Copy & Actions */}
        <div className="space-y-4 p-5">
          <div className="space-y-1">
            <div className="text-[11px] font-medium" style={{color: theme.muted}}>
              <EditableText id="promo_campaign_label" fallback={campaign.title} />
              {campaign.periodStart || campaign.periodEnd
                ? ` · ${campaign.periodStart || '…'} – ${campaign.periodEnd || '…'}`
                : ''}
            </div>
            <h2 className={`${headingFont} text-lg leading-snug`} style={{color: theme.accent}}>
              <EditableText id="promo_prize_title" fallback={campaign.prizeName} />
            </h2>
            <EditableText
              id="promo_description"
              fallback={
                campaign.description ||
                `Terjemahkan pesan MediaWiki, kumpulkan ${target.toLocaleString('id-ID')} poin terverifikasi admin, dan dapatkan hadiah kaus senilai ${formatIdr(campaign.prizeValueIdr)}.`
              }
              as="p"
              multiline
              className="text-xs leading-relaxed"
              style={{color: theme.muted}}
            />
          </div>

          {/* Progress strip */}
          <div className="space-y-1.5 rounded p-3" style={{backgroundColor: theme.surface}}>
            <div className="flex items-center justify-between text-xs tabular-nums">
              <span className="font-semibold">
                {userPoints.toLocaleString('id-ID')} / {target.toLocaleString('id-ID')} poin
              </span>
              <span className="font-mono" style={{color: theme.accent}}>
                {pct}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-sm" style={{backgroundColor: theme.bg}}>
              <div
                className="h-full transition-all duration-300"
                style={{
                  width: `${Math.max(userPoints > 0 ? 2 : 0, pct)}%`,
                  backgroundColor: theme.accent,
                }}
              />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={onStartTranslate}
              className="pixel-btn w-full py-2.5 text-sm font-bold"
              style={{backgroundColor: theme.accent, color: theme.accentInk}}
            >
              <EditableTitle
                value={ctaLabel}
                isAdmin={isAdmin}
                onSave={onSaveCtaLabel}
              />
            </button>
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={onOpenDetails}
                className="flex-1 rounded py-2 text-xs font-semibold hover:opacity-85"
                style={{backgroundColor: theme.surface, color: theme.text}}
              >
                <EditableText id="promo_details_btn" fallback="Lihat Detail Hadiah" />
              </button>
              <button
                type="button"
                onClick={onToggleMusic}
                className="inline-flex items-center gap-1.5 rounded px-3 py-2 text-xs font-medium hover:opacity-85"
                style={{
                  backgroundColor: musicPlaying ? `${theme.anomalyMain}22` : theme.surface,
                  color: musicPlaying ? theme.anomalyMain : theme.muted,
                  border: `1px solid ${musicPlaying ? theme.anomalyMain : 'transparent'}`,
                }}
                title="Putar / jeda musik retro dreamcore space"
              >
                <Music className="h-3.5 w-3.5" />
                {musicPlaying ? 'Musik On' : 'Musik Off'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
