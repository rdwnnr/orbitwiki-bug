import React, {useMemo, useRef, useState} from 'react';
import {
  Award,
  Check,
  ExternalLink,
  ImagePlus,
  LogIn,
  LogOut,
  Plus,
  ShieldCheck,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {TARGET_LANG_OPTIONS, TRANSLATION_GROUP_OPTIONS} from '../data/presets';
import type {
  CampaignPeriod,
  SubmissionRecord,
  TargetLangCode,
  ThemeConfig,
  TranslationGroupId,
  UserProfile,
} from '../types';
import {EditableText} from './EditableTextContext';
import {EditableTitle} from './EditableTitle';
import {
  DEFAULT_PRIZE_VALUE_IDR,
  DEFAULT_TARGET_POINTS,
  calculateRupiahPerPoint,
  calculateTargetPointsFromPrizeValue,
  compressImageToDataUrl,
  formatIdr,
  sanitizeId,
} from '../utils/points';

export type RewardsTab = 'prize' | 'mine' | 'admin';

interface RewardsAdminDrawerProps {
  theme: ThemeConfig;
  initialTab: RewardsTab;
  activeTab: RewardsTab;
  onTabChange: (tab: RewardsTab) => void;
  onClose: () => void;
  user: UserProfile | null;
  authLoading: boolean;
  isAdmin: boolean;
  isAtmin?: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  activeCampaign: CampaignPeriod;
  campaigns: CampaignPeriod[];
  leaderboard: UserProfile[];
  mySubmissions: SubmissionRecord[];
  allSubmissions: SubmissionRecord[];
  stationLogoUrl?: string;
  stationName: string;
  drawerTitle: string;
  onSaveDrawerTitle: (next: string) => void;
  onReviewSubmission: (
    sub: SubmissionRecord,
    decision: 'approved' | 'rejected',
    awardedPoints: number,
    note: string,
  ) => Promise<void>;
  onMarkSubmissionSent: (sub: SubmissionRecord) => Promise<void>;
  onDeleteSubmission: (sub: SubmissionRecord) => Promise<void>;
  onResubmitRejected?: (sub: SubmissionRecord, nextText: string) => Promise<boolean>;
  onSaveCampaign: (campaign: Omit<CampaignPeriod, 'isActive'> & {isActive: boolean}) => Promise<void>;
  onSaveStationLogo: (logoUrl: string) => Promise<void>;
  onOpenReportDashboard?: () => void;
  onOpenUserProfile?: (uid: string) => void;
  showStaffInLeaderboard?: boolean;
  onToggleShowStaffInLeaderboard?: (next: boolean) => void;
  activeTranslationGroup?: TranslationGroupId;
  activeLangCode?: TargetLangCode;
  savingGlobalFocus?: boolean;
  onChangeGlobalGroup?: (group: TranslationGroupId) => void;
  onChangeGlobalLang?: (code: TargetLangCode) => void;
  onNotify: (msg: string) => void;
}

export const RewardsAdminDrawer: React.FC<RewardsAdminDrawerProps> = ({
  theme,
  activeTab,
  onTabChange,
  onClose,
  user,
  authLoading,
  isAdmin,
  isAtmin = false,
  onSignIn,
  onSignOut,
  activeCampaign,
  campaigns,
  leaderboard,
  mySubmissions,
  allSubmissions,
  stationLogoUrl,
  stationName,
  drawerTitle,
  onSaveDrawerTitle,
  onReviewSubmission,
  onMarkSubmissionSent,
  onDeleteSubmission,
  onResubmitRejected,
  onSaveCampaign,
  onSaveStationLogo,
  onOpenReportDashboard,
  onOpenUserProfile,
  showStaffInLeaderboard = true,
  onToggleShowStaffInLeaderboard,
  activeTranslationGroup = 'mediawiki',
  activeLangCode = 'bug',
  savingGlobalFocus = false,
  onChangeGlobalGroup,
  onChangeGlobalLang,
  onNotify,
}) => {
  const [adminSubFilter, setAdminSubFilter] = useState<'pending' | 'approved' | 'rejected' | 'all'>('pending');
  const [reviewPoints, setReviewPoints] = useState<Record<string, number>>({});
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [editingRejectedId, setEditingRejectedId] = useState<string | null>(null);
  const [rejectedDraftText, setRejectedDraftText] = useState('');
  const [resubmittingId, setResubmittingId] = useState<string | null>(null);

  // Campaign editor state (Admin)
  const [editingCampaignId, setEditingCampaignId] = useState<string>(activeCampaign.id);
  const [campTitle, setCampTitle] = useState(activeCampaign.title);
  const [campPrizeName, setCampPrizeName] = useState(activeCampaign.prizeName);
  const [campValue, setCampValue] = useState(String(activeCampaign.prizeValueIdr));
  const [campTarget, setCampTarget] = useState(String(activeCampaign.targetPoints));
  const [campStart, setCampStart] = useState(activeCampaign.periodStart);
  const [campEnd, setCampEnd] = useState(activeCampaign.periodEnd);
  const [campDesc, setCampDesc] = useState(activeCampaign.description);
  const [campImage, setCampImage] = useState(activeCampaign.imageUrl);
  const [campSaving, setCampSaving] = useState(false);

  const tshirtInputRef = useRef<HTMLInputElement | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);

  const headingFont = theme.fontMode === 'pixel_clean' ? 'font-pixel' : 'font-sans font-bold';

  const userPoints = user?.approvedPoints ?? 0;
  const prizeValueIdr = activeCampaign.prizeValueIdr || DEFAULT_PRIZE_VALUE_IDR;
  const targetPoints = Math.max(1, activeCampaign.targetPoints || DEFAULT_TARGET_POINTS);
  const rpPerPoint = calculateRupiahPerPoint(prizeValueIdr, targetPoints);
  const progressPct = Math.min(100, Math.round((userPoints / Math.max(1, targetPoints)) * 1000) / 10);
  const remainingPts = Math.max(0, targetPoints - userPoints);

  const formPrizeValue = Math.max(0, Number(campValue) || 0);
  const formTargetPoints = Math.max(1, Math.round(Number(campTarget) || DEFAULT_TARGET_POINTS));
  const formRpPerPoint = calculateRupiahPerPoint(formPrizeValue, formTargetPoints);

  const pendingMyCount = useMemo(
    () => mySubmissions.filter((s) => s.status === 'pending').length,
    [mySubmissions],
  );
  const pendingAdminCount = useMemo(
    () => allSubmissions.filter((s) => s.status === 'pending').length,
    [allSubmissions],
  );

  const filteredAdminSubs = useMemo(() => {
    if (adminSubFilter === 'all') return allSubmissions;
    return allSubmissions.filter((s) => s.status === adminSubFilter);
  }, [allSubmissions, adminSubFilter]);

  const loadCampaignIntoForm = (c: CampaignPeriod) => {
    setEditingCampaignId(c.id);
    setCampTitle(c.title);
    setCampPrizeName(c.prizeName);
    setCampValue(String(c.prizeValueIdr));
    setCampTarget(String(c.targetPoints));
    setCampStart(c.periodStart);
    setCampEnd(c.periodEnd);
    setCampDesc(c.description);
    setCampImage(c.imageUrl);
  };

  const handleNewCampaign = () => {
    const newId = sanitizeId(`periode-${Date.now()}`);
    const today = new Date().toISOString().slice(0, 10);
    setEditingCampaignId(newId);
    setCampTitle('Periode Baru');
    setCampPrizeName('Kaus OrbitWiki Bugis');
    setCampValue(String(DEFAULT_PRIZE_VALUE_IDR));
    setCampTarget(String(DEFAULT_TARGET_POINTS));
    setCampStart(today);
    setCampEnd('');
    setCampDesc(
      `Kumpulkan ${DEFAULT_TARGET_POINTS.toLocaleString('id-ID')} poin terjemahan MediaWiki yang disetujui admin untuk mendapatkan 1 kaus senilai ${formatIdr(DEFAULT_PRIZE_VALUE_IDR)}.`,
    );
    setCampImage('');
  };

  const handleUploadTshirt = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file, 480, 0.78);
      setCampImage(compressed);
      onNotify('Foto kaus siap disimpan. Tekan Simpan Periode.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal memuat foto kaus.');
    }
  };

  const handleUploadGlobalLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file, 256, 0.85);
      await onSaveStationLogo(compressed);
      onNotify('Logo stasiun & Anomali berhasil disimpan.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menyimpan logo.');
    }
  };

  const handleSaveCampSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!campTitle.trim() || !campPrizeName.trim()) {
      onNotify('Isi nama periode dan nama kaus terlebih dahulu.');
      return;
    }
    setCampSaving(true);
    try {
      await onSaveCampaign({
        id: sanitizeId(editingCampaignId),
        title: campTitle.trim().slice(0, 100),
        prizeName: campPrizeName.trim().slice(0, 100),
        prizeValueIdr: Math.max(0, Math.min(10_000_000, Number(campValue) || DEFAULT_PRIZE_VALUE_IDR)),
        targetPoints: Math.max(1, Math.min(100_000, Math.round(Number(campTarget) || DEFAULT_TARGET_POINTS))),
        periodStart: campStart.trim().slice(0, 20),
        periodEnd: campEnd.trim().slice(0, 20),
        description: campDesc.trim().slice(0, 500),
        imageUrl: campImage,
        isActive: true,
      });
      onNotify('Periode hadiah kaus berhasil disimpan.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menyimpan periode.');
    } finally {
      setCampSaving(false);
    }
  };

  const statusMeta = (status: SubmissionRecord['status']) => {
    if (status === 'approved') return {label: 'Diterima', color: '#34d399'};
    if (status === 'rejected') return {label: 'Ditolak', color: '#f87171'};
    return {label: 'Menunggu', color: theme.accent};
  };

  return (
    <aside
      className="fixed inset-x-0 bottom-0 z-40 flex max-h-[82dvh] w-full flex-col overflow-hidden md:inset-x-auto md:top-14 md:right-3 md:bottom-3 md:max-h-none md:w-[440px] lg:w-[470px]"
      style={{
        backgroundColor: theme.panel,
        color: theme.text,
        border: `2px solid ${theme.border}`,
        borderRadius: `${theme.uiRadius}px`,
        boxShadow: '0 10px 30px rgba(0,0,0,0.45)',
      }}
      aria-label="Poin, Hadiah Kaus, dan Admin"
    >
      {/* Mobile drag bar cue */}
      <div className="flex justify-center pt-2 md:hidden">
        <div className="h-1 w-10 rounded-full opacity-40" style={{backgroundColor: theme.muted}} />
      </div>

      {/* Header */}
      <div
        className="flex items-center justify-between gap-3 px-4 py-3"
        style={{borderBottom: `1px solid ${theme.border}`}}
      >
        <div className="flex min-w-0 items-center gap-2">
          <Award className="h-4 w-4 shrink-0" style={{color: theme.accent}} />
          <h2 className={`${headingFont} truncate text-sm`} style={{color: theme.accent}}>
            <EditableTitle
              value={drawerTitle}
              isAdmin={isAtmin}
              onSave={onSaveDrawerTitle}
            />
          </h2>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded"
          style={{backgroundColor: theme.surface, color: theme.text}}
          aria-label="Tutup panel poin"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Account strip */}
      <div
        className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
        style={{backgroundColor: theme.surface, borderBottom: `1px solid ${theme.border}`}}
      >
        {user ? (
          <>
            <div className="flex min-w-0 items-center gap-2">
              {user.photoUrl ? (
                <img src={user.photoUrl} alt="" className="h-7 w-7 shrink-0 rounded-full object-cover" />
              ) : (
                <div
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full font-bold"
                  style={{backgroundColor: theme.accent, color: theme.accentInk}}
                >
                  {user.displayName.slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 truncate font-semibold">
                  <span className="truncate">{user.displayName}</span>
                  {(isAtmin || isAdmin) && (
                    <span
                      className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-bold"
                      style={{
                        backgroundColor: isAtmin ? '#141418' : theme.accent,
                        color: isAtmin ? '#ef4444' : theme.accentInk,
                        border: isAtmin ? '1px solid #ef4444' : undefined,
                      }}
                    >
                      <ShieldCheck className="h-2.5 w-2.5" />
                      {isAtmin ? 'Atmin' : 'Admin'}
                    </span>
                  )}
                </div>
                <div className="font-mono text-[11px] tabular-nums" style={{color: theme.muted}}>
                  {userPoints.toLocaleString('id-ID')} poin terverifikasi
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex shrink-0 items-center gap-1 rounded px-2.5 py-1.5 text-[11px] font-medium hover:opacity-85"
              style={{backgroundColor: theme.panel, color: theme.muted}}
            >
              <LogOut className="h-3 w-3" />
              Keluar
            </button>
          </>
        ) : (
          <>
            <span style={{color: theme.muted}}>Masuk untuk menyimpan poin & ditinjau admin.</span>
            <button
              type="button"
              disabled={authLoading}
              onClick={onSignIn}
              className="pixel-btn inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
              style={{backgroundColor: theme.accent, color: theme.accentInk}}
            >
              <LogIn className="h-3.5 w-3.5" />
              Masuk Google
            </button>
          </>
        )}
      </div>

      {/* Tabs */}
      <div
        className="flex gap-1 p-2"
        style={{backgroundColor: theme.surface, borderBottom: `1px solid ${theme.border}`}}
      >
        <button
          type="button"
          onClick={() => onTabChange('prize')}
          className="flex-1 whitespace-nowrap rounded py-1.5 text-xs font-semibold"
          style={{
            backgroundColor: activeTab === 'prize' ? theme.accent : 'transparent',
            color: activeTab === 'prize' ? theme.accentInk : theme.muted,
          }}
        >
          Hadiah Kaus
        </button>
        <button
          type="button"
          onClick={() => onTabChange('mine')}
          className="flex-1 whitespace-nowrap rounded py-1.5 text-xs font-semibold"
          style={{
            backgroundColor: activeTab === 'mine' ? theme.accent : 'transparent',
            color: activeTab === 'mine' ? theme.accentInk : theme.muted,
          }}
        >
          Kiriman ({pendingMyCount})
        </button>
        {isAdmin && (
          <button
            type="button"
            onClick={() => onTabChange('admin')}
            className="flex-1 whitespace-nowrap rounded py-1.5 text-xs font-semibold"
            style={{
              backgroundColor: activeTab === 'admin' ? theme.accent : 'transparent',
              color: activeTab === 'admin' ? theme.accentInk : theme.muted,
            }}
          >
            Admin ({pendingAdminCount})
          </button>
        )}
      </div>

      {/* Body */}
      <div className="studio-scroll flex-1 space-y-4 overflow-y-auto px-4 py-4 text-sm">
        {/* ==================== TAB 1: HADIAH & POIN ==================== */}
        {activeTab === 'prize' && (
          <>
            {/* Active T-Shirt Campaign Card */}
            <div
              className="overflow-hidden rounded"
              style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
            >
              {activeCampaign.imageUrl ? (
                <img
                  src={activeCampaign.imageUrl}
                  alt={activeCampaign.prizeName}
                  className="h-44 w-full object-cover"
                />
              ) : (
                <div
                  className="flex h-28 flex-col items-center justify-center gap-1 text-xs"
                  style={{backgroundColor: theme.bg, color: theme.muted}}
                >
                  <Award className="h-7 w-7 opacity-40" style={{color: theme.accent}} />
                  <span>Foto kaus periode belum diunggah admin</span>
                </div>
              )}
              <div className="space-y-2 p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px]" style={{color: theme.muted}}>
                      <EditableText id="promo_campaign_label" fallback={activeCampaign.title} />
                      {activeCampaign.periodStart || activeCampaign.periodEnd
                        ? ` · ${activeCampaign.periodStart || '…'} s/d ${activeCampaign.periodEnd || '…'}`
                        : ''}
                    </div>
                    <h3 className="text-base font-bold leading-snug">
                      <EditableText id="promo_prize_title" fallback={activeCampaign.prizeName} />
                    </h3>
                  </div>
                  <span
                    className="shrink-0 font-mono text-xs font-semibold"
                    style={{color: theme.accent}}
                  >
                    {formatIdr(activeCampaign.prizeValueIdr)}
                  </span>
                </div>
                {activeCampaign.description && (
                  <EditableText
                    id="promo_description"
                    fallback={activeCampaign.description}
                    as="p"
                    multiline
                    className="text-xs leading-relaxed"
                    style={{color: theme.muted}}
                  />
                )}

                <div className="space-y-1 pt-1">
                  <div className="flex items-baseline justify-between text-xs tabular-nums">
                    <span className="font-semibold">
                      {userPoints.toLocaleString('id-ID')} / {targetPoints.toLocaleString('id-ID')} poin
                    </span>
                    <span className="font-mono" style={{color: theme.accent}}>
                      {progressPct}%
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-sm" style={{backgroundColor: theme.bg}}>
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${Math.max(userPoints > 0 ? 2 : 0, progressPct)}%`,
                        backgroundColor: theme.accent,
                      }}
                    />
                  </div>
                  <div className="text-[11px]" style={{color: theme.muted}}>
                    {remainingPts === 0
                      ? 'Selamat! Kamu sudah mencapai target penukaran kaus.'
                      : `Kurang ${remainingPts.toLocaleString('id-ID')} poin lagi yang disetujui admin.`}
                  </div>
                </div>
              </div>
            </div>

            {/* Fair Point Formula Explanation (dynamically tracks active campaign T-shirt value) */}
            <div className="space-y-2 border-t pt-3" style={{borderColor: theme.border}}>
              <div className="text-xs font-semibold" style={{color: theme.accent}}>
                Skema poin periode aktif ({formatIdr(prizeValueIdr)} ≈ {targetPoints.toLocaleString('id-ID')} poin / ~{formatIdr(rpPerPoint)} per poin)
              </div>
              <div className="grid grid-cols-1 gap-1.5 text-xs">
                {[
                  {id: 'rule_short', label: 'Pesan singkat (1–3 kata)', pts: '3 poin', num: 3},
                  {id: 'rule_mid', label: 'Pesan sedang (4–10 kata)', pts: '6 poin', num: 6},
                  {id: 'rule_long', label: 'Pesan panjang (>10 kata)', pts: '12 poin', num: 12},
                  {id: 'rule_wiki', label: 'Bonus kirim resmi ke translatewiki.net', pts: '+2 poin', num: 2},
                  {id: 'rule_anom', label: 'Bonus pertanyaan karakter Anomali (maks 5×/hari)', pts: '+2 poin', num: 2},
                  {id: 'rule_rev', label: 'Bonus revisi terjemahan Anomali', pts: '+3 poin', num: 3},
                ].map((row) => (
                  <div
                    key={row.id}
                    className="flex items-center justify-between gap-2 rounded px-3 py-1.5"
                    style={{backgroundColor: theme.surface}}
                  >
                    <EditableText id={`rewards_${row.id}_label`} fallback={row.label} style={{color: theme.text}} />
                    <span className="shrink-0 font-mono text-[11px] tabular-nums">
                      <span className="font-semibold" style={{color: theme.accent}}>
                        {row.pts}
                      </span>
                      {rpPerPoint > 0 && (
                        <span className="ml-1.5" style={{color: theme.muted}}>
                          (~{formatIdr(row.num * rpPerPoint)})
                        </span>
                      )}
                    </span>
                  </div>
                ))}
              </div>
              <EditableText
                id="rewards_schema_note"
                fallback="Semua terjemahan (draf maupun yang sudah dikirim ke translatewiki.net) masuk antrean tinjauan. Poin hanya bertambah setelah disetujui admin agar tidak ada poin asal-asalan."
                as="p"
                multiline
                className="text-[11px] leading-relaxed"
                style={{color: theme.muted}}
              />
            </div>

            {/* Leaderboard */}
            <div className="space-y-2 border-t pt-3" style={{borderColor: theme.border}}>
              <div className="text-xs font-medium" style={{color: theme.muted}}>
                <EditableText id="rewards_leaderboard_title" fallback="Peringkat poin terverifikasi" />
              </div>
              {leaderboard.length === 0 ? (
                <EditableText
                  id="rewards_leaderboard_empty"
                  fallback="Belum ada poin terverifikasi pada periode ini."
                  as="p"
                  multiline
                  className="py-3 text-center text-xs"
                  style={{color: theme.muted}}
                />
              ) : (
                <div className="divide-y rounded" style={{backgroundColor: theme.surface, borderColor: theme.border}}>
                  {leaderboard.slice(0, 8).map((entry, idx) => (
                    <button
                      type="button"
                      key={entry.uid}
                      onClick={() => onOpenUserProfile?.(entry.uid)}
                      className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:opacity-85"
                      style={{borderColor: theme.border}}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <span className="w-5 font-mono opacity-60">#{idx + 1}</span>
                        <span className="truncate font-medium underline decoration-dotted underline-offset-2">{entry.displayName}</span>
                      </div>
                      <span className="shrink-0 font-mono font-semibold tabular-nums" style={{color: theme.accent}}>
                        {entry.approvedPoints.toLocaleString('id-ID')} poin
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {/* ==================== TAB 2: KIRIMAN SAYA ==================== */}
        {activeTab === 'mine' && (
          <>
            {!user ? (
              <div className="space-y-3 py-8 text-center">
                <EditableText
                  id="rewards_mine_signin_desc"
                  fallback="Masuk terlebih dahulu untuk melihat riwayat draf dan kiriman terjemahanmu yang dinilai admin."
                  as="p"
                  multiline
                  className="text-xs"
                  style={{color: theme.muted}}
                />
                <button
                  type="button"
                  onClick={onSignIn}
                  className="pixel-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold"
                  style={{backgroundColor: theme.accent, color: theme.accentInk}}
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Masuk dengan Google
                </button>
              </div>
            ) : mySubmissions.length === 0 ? (
              <EditableText
                id="rewards_mine_empty"
                fallback="Belum ada terjemahan yang dikirim untuk dinilai. Mulai terjemahkan dari Lab MediaWiki atau karakter Anomali."
                as="p"
                multiline
                className="py-8 text-center text-xs"
                style={{color: theme.muted}}
              />
            ) : (
              <div className="divide-y" style={{borderColor: theme.border}}>
                {mySubmissions.map((sub) => {
                  const st = statusMeta(sub.status);
                  return (
                    <div key={sub.submissionId} className="space-y-1.5 py-3" style={{borderColor: theme.border}}>
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="truncate font-mono" style={{color: theme.accent}}>
                          {sub.langCode} · {sub.messageKey}
                        </span>
                        <span className="shrink-0 font-semibold" style={{color: st.color}}>
                          {st.label}
                          {sub.status === 'approved' ? ` (+${sub.awardedPoints})` : ` (est. +${sub.suggestedPoints})`}
                        </span>
                      </div>
                      <div className="text-xs opacity-80">{sub.sourceText}</div>
                      <div
                        className="rounded px-2.5 py-1.5 text-xs font-lontara"
                        style={{backgroundColor: theme.surface}}
                      >
                        {sub.translatedText}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]" style={{color: theme.muted}}>
                        <span>
                          {sub.channel === 'translatewiki' ? 'Dikirim ke translatewiki.net' : 'Draf lokal'}
                          {sub.fromAnomaly ? ' · Anomali' : ''}
                        </span>
                        <div className="flex items-center gap-2">
                          {sub.status === 'pending' && sub.channel === 'draft' && (
                            <button
                              type="button"
                              onClick={() => void onMarkSubmissionSent(sub)}
                              className="underline hover:opacity-100"
                              style={{color: theme.accent}}
                            >
                              Tandai sudah kirim wiki
                            </button>
                          )}
                          {sub.status === 'rejected' && onResubmitRejected && editingRejectedId !== sub.submissionId && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingRejectedId(sub.submissionId);
                                setRejectedDraftText(sub.translatedText);
                              }}
                              className="font-semibold underline hover:opacity-100"
                              style={{color: theme.accent}}
                            >
                              Perbaiki &amp; Kirim Ulang
                            </button>
                          )}
                          {sub.status === 'pending' && (
                            <button
                              type="button"
                              onClick={() => void onDeleteSubmission(sub)}
                              className="inline-flex items-center gap-0.5 text-red-400 hover:underline"
                            >
                              <Trash2 className="h-3 w-3" />
                              Hapus
                            </button>
                          )}
                        </div>
                      </div>
                      {sub.reviewNote && (
                        <div className="rounded px-2 py-1 text-[11px]" style={{backgroundColor: theme.bg, color: theme.muted}}>
                          Catatan admin: {sub.reviewNote}
                        </div>
                      )}
                      {sub.status === 'rejected' && onResubmitRejected && editingRejectedId === sub.submissionId && (
                        <div
                          className="space-y-2 rounded p-2.5"
                          style={{backgroundColor: theme.surface, border: `1px solid ${theme.accent}`}}
                        >
                          <div className="flex items-center justify-between gap-2 text-[10px]" style={{color: theme.muted}}>
                            <span>Perbaiki terjemahan lalu kirim ulang ke admin:</span>
                            <div className="flex items-center gap-1">
                              {(['é', 'nng', 'nny'] as const).map((tok) => (
                                <button
                                  key={tok}
                                  type="button"
                                  onClick={() => setRejectedDraftText((prev) => `${prev}${tok}`)}
                                  className="rounded px-1.5 py-0.5 font-mono font-bold hover:opacity-85"
                                  style={{backgroundColor: theme.panel, color: theme.accent, border: `1px solid ${theme.border}`}}
                                >
                                  {tok}
                                </button>
                              ))}
                            </div>
                          </div>
                          <textarea
                            rows={2}
                            value={rejectedDraftText}
                            onChange={(e) => setRejectedDraftText(e.target.value)}
                            className="w-full rounded p-2 text-xs font-lontara outline-none"
                            style={{backgroundColor: theme.panel, color: theme.text, border: `1px solid ${theme.border}`}}
                          />
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={!rejectedDraftText.trim() || resubmittingId === sub.submissionId}
                              onClick={async () => {
                                const trimmed = rejectedDraftText.trim();
                                if (!trimmed) return;
                                setResubmittingId(sub.submissionId);
                                try {
                                  const ok = await onResubmitRejected(sub, trimmed);
                                  if (ok) {
                                    setEditingRejectedId(null);
                                    setRejectedDraftText('');
                                  }
                                } finally {
                                  setResubmittingId(null);
                                }
                              }}
                              className="pixel-btn inline-flex flex-1 items-center justify-center gap-1 py-1.5 text-[11px] font-bold disabled:opacity-50"
                              style={{backgroundColor: theme.accent, color: theme.accentInk}}
                            >
                              <Check className="h-3.5 w-3.5" />
                              {resubmittingId === sub.submissionId ? 'Mengirim...' : 'Kirim Ulang ke Admin'}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingRejectedId(null);
                                setRejectedDraftText('');
                              }}
                              className="rounded px-2.5 py-1.5 text-[11px] font-medium hover:opacity-85"
                              style={{backgroundColor: theme.panel, color: theme.muted, border: `1px solid ${theme.border}`}}
                            >
                              Batal
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* ==================== TAB 3: PANEL ADMIN ==================== */}
        {activeTab === 'admin' && isAdmin && (
          <div className="space-y-5">
            {onOpenReportDashboard && (
              <div
                className="flex items-center justify-between gap-3 rounded p-3"
                style={{backgroundColor: theme.surface, border: `1px solid ${theme.accent}`}}
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold" style={{color: theme.accent}}>
                    Dasbor Laporan Lengkap
                  </div>
                  <div className="text-[11px]" style={{color: theme.muted}}>
                    Filter draf, klik wiki, rekap pengguna & ekspor CSV ({allSubmissions.length} kiriman).
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onOpenReportDashboard}
                  className="pixel-btn shrink-0 px-3 py-2 text-xs font-semibold"
                  style={{backgroundColor: theme.accent, color: theme.accentInk}}
                >
                  Buka Dasbor
                </button>
              </div>
            )}

            {/* Global Station Logo & Leaderboard Settings (Atmin only) */}
            {isAtmin && (
              <>
                <div className="space-y-2 rounded p-3" style={{backgroundColor: theme.surface}}>
                  <div className="text-xs font-semibold" style={{color: theme.accent}}>
                    Logo Stasiun & Karakter Anomali (Global)
                  </div>
                  <div className="flex items-center gap-3">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded"
                      style={{backgroundColor: theme.bg, border: `1px solid ${theme.border}`}}
                    >
                      {stationLogoUrl ? (
                        <img src={stationLogoUrl} alt={stationName} className="h-full w-full object-contain p-1" />
                      ) : (
                        <ImagePlus className="h-4 w-4 opacity-40" />
                      )}
                    </div>
                    <input
                      ref={logoInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handleUploadGlobalLogo(e)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => logoInputRef.current?.click()}
                      className="pixel-btn px-3 py-1.5 text-xs font-semibold"
                      style={{backgroundColor: theme.accent, color: theme.accentInk}}
                    >
                      Unggah Logo
                    </button>
                    <span className="text-[11px]" style={{color: theme.muted}}>
                      Tampil di header & Anomali untuk semua pengguna.
                    </span>
                  </div>
                </div>

                {onToggleShowStaffInLeaderboard && (
                  <div
                    className="flex items-center justify-between gap-3 rounded p-3"
                    style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold" style={{color: theme.accent}}>
                        Poin Admin & Atmin masuk Leaderboard
                      </div>
                      <div className="text-[11px]" style={{color: theme.muted}}>
                        {showStaffInLeaderboard
                          ? 'ON: Poin admin dan atmin ikut tampil di urutan Leaderboard.'
                          : 'OFF: Poin admin dan atmin tidak masuk ke Leaderboard.'}
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={showStaffInLeaderboard}
                      onClick={() => onToggleShowStaffInLeaderboard(!showStaffInLeaderboard)}
                      className="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors"
                      style={{backgroundColor: showStaffInLeaderboard ? theme.accent : '#475569'}}
                      aria-label="Atur poin admin dan atmin masuk leaderboard"
                    >
                      <span
                        className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                          showStaffInLeaderboard ? 'translate-x-6' : 'translate-x-1'
                        }`}
                      />
                    </button>
                  </div>
                )}

                {(onChangeGlobalGroup || onChangeGlobalLang) && (
                  <div
                    className="space-y-3 rounded p-3"
                    style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
                  >
                    <div>
                      <div className="text-xs font-semibold" style={{color: theme.accent}}>
                        Fokus Terjemahan Global
                      </div>
                      <div className="text-[11px]" style={{color: theme.muted}}>
                        Mengunci proyek & aksara target untuk semua pengguna secara real-time.
                      </div>
                    </div>

                    {onChangeGlobalGroup && (
                      <div className="space-y-1.5">
                        <div className="text-[10px] font-semibold uppercase tracking-wide" style={{color: theme.muted}}>
                          Grup Proyek Prioritas
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {TRANSLATION_GROUP_OPTIONS.map((grp) => {
                            const active = activeTranslationGroup === grp.id;
                            return (
                              <button
                                key={grp.id}
                                type="button"
                                disabled={savingGlobalFocus}
                                onClick={() => onChangeGlobalGroup(grp.id)}
                                className="rounded px-2.5 py-1.5 text-[11px] font-semibold transition-colors disabled:opacity-60"
                                style={{
                                  backgroundColor: active ? theme.accent : theme.panel,
                                  color: active ? theme.accentInk : theme.text,
                                  border: `1px solid ${active ? theme.accent : theme.border}`,
                                }}
                                title={grp.description}
                              >
                                {grp.shortLabel}
                              </button>
                            );
                          })}
                        </div>
                        <div className="text-[10px]" style={{color: theme.muted}}>
                          {TRANSLATION_GROUP_OPTIONS.find((g) => g.id === activeTranslationGroup)?.description}
                        </div>
                      </div>
                    )}

                    {onChangeGlobalLang && (
                      <div className="space-y-1.5 border-t pt-2.5" style={{borderColor: theme.border}}>
                        <div className="text-[10px] font-semibold uppercase tracking-wide" style={{color: theme.muted}}>
                          Aksara / Kode Bahasa Target
                        </div>
                        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                          {TARGET_LANG_OPTIONS.map((opt) => {
                            const active = activeLangCode === opt.code;
                            return (
                              <button
                                key={opt.code}
                                type="button"
                                disabled={savingGlobalFocus}
                                onClick={() => onChangeGlobalLang(opt.code)}
                                className="flex flex-col items-start rounded px-2.5 py-2 text-left transition-colors disabled:opacity-60"
                                style={{
                                  backgroundColor: active ? theme.accent : theme.panel,
                                  color: active ? theme.accentInk : theme.text,
                                  border: `1px solid ${active ? theme.accent : theme.border}`,
                                }}
                              >
                                <span className="text-[11px] font-bold">{opt.label}</span>
                                <span
                                  className="font-lontara text-[10px]"
                                  style={{opacity: active ? 0.9 : 0.7}}
                                >
                                  {opt.scriptSample}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </>
            )}

            {/* Translation Review Queue */}
            <div className="space-y-2.5 border-t pt-3" style={{borderColor: theme.border}}>
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold" style={{color: theme.accent}}>
                  Verifikasi Terjemahan
                </div>
                <div className="flex gap-1 text-[11px]">
                  {(
                    [
                      {id: 'pending', label: 'Tunggu'},
                      {id: 'approved', label: 'Terima'},
                      {id: 'rejected', label: 'Tolak'},
                      {id: 'all', label: 'Semua'},
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setAdminSubFilter(f.id)}
                      className="rounded px-2 py-1 font-medium"
                      style={{
                        backgroundColor: adminSubFilter === f.id ? theme.accent : theme.surface,
                        color: adminSubFilter === f.id ? theme.accentInk : theme.muted,
                      }}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredAdminSubs.length === 0 ? (
                <div className="py-5 text-center text-xs" style={{color: theme.muted}}>
                  Tidak ada kiriman pada status ini.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {filteredAdminSubs.map((sub) => {
                    const st = statusMeta(sub.status);
                    const ptsVal =
                      reviewPoints[sub.submissionId] ??
                      (sub.status === 'approved' ? sub.awardedPoints : sub.suggestedPoints);
                    const noteVal = reviewNotes[sub.submissionId] ?? sub.reviewNote;
                    const busy = busyId === sub.submissionId;

                    return (
                      <div
                        key={sub.submissionId}
                        className="space-y-2 rounded p-3 text-xs"
                        style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
                      >
                        <div className="flex items-center justify-between gap-2">
                          {onOpenUserProfile ? (
                            <button
                              type="button"
                              onClick={() => onOpenUserProfile(sub.userId)}
                              className="truncate text-left font-semibold underline decoration-dotted underline-offset-2 hover:opacity-80"
                            >
                              {sub.displayName}
                            </button>
                          ) : (
                            <span className="truncate font-semibold">{sub.displayName}</span>
                          )}
                          <span className="shrink-0 font-semibold" style={{color: st.color}}>
                            {st.label}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px]" style={{color: theme.accent}}>
                          <span className="truncate">{sub.langCode} · {sub.messageKey}</span>
                          <a
                            href={sub.translateUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex shrink-0 items-center gap-0.5 underline"
                          >
                            Cek Wiki
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                        <div className="opacity-80">{sub.sourceText}</div>
                        <div
                          className="rounded px-2.5 py-1.5 font-lontara text-sm"
                          style={{backgroundColor: theme.bg}}
                        >
                          {sub.translatedText}
                        </div>
                        <div className="text-[11px]" style={{color: theme.muted}}>
                          Sumber: {sub.channel === 'translatewiki' ? 'translatewiki.net' : 'Draf'}
                          {sub.fromAnomaly ? ' · Tantangan Anomali' : ''}
                          {' · '}Usulan: +{sub.suggestedPoints} poin
                        </div>

                        <div className="grid grid-cols-[88px_1fr] gap-2 pt-1">
                          <input
                            type="number"
                            min={0}
                            max={30}
                            value={ptsVal}
                            onChange={(e) =>
                              setReviewPoints((p) => ({
                                ...p,
                                [sub.submissionId]: Math.max(0, Math.min(30, Number(e.target.value) || 0)),
                              }))
                            }
                            aria-label="Poin diberikan"
                            className="rounded px-2 py-1.5 font-mono text-xs outline-none"
                            style={{backgroundColor: theme.bg, border: `1px solid ${theme.border}`}}
                          />
                          <input
                            type="text"
                            value={noteVal}
                            onChange={(e) =>
                              setReviewNotes((n) => ({...n, [sub.submissionId]: e.target.value}))
                            }
                            placeholder="Catatan opsional (mis. kurangi spasi / bagus)"
                            className="rounded px-2 py-1.5 text-xs outline-none"
                            style={{backgroundColor: theme.bg, border: `1px solid ${theme.border}`}}
                          />
                        </div>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              setBusyId(sub.submissionId);
                              try {
                                await onReviewSubmission(sub, 'approved', ptsVal, noteVal);
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="pixel-btn flex flex-1 items-center justify-center gap-1 py-1.5 text-xs font-semibold disabled:opacity-50"
                            style={{backgroundColor: '#10b981', color: '#062018'}}
                          >
                            <Check className="h-3.5 w-3.5" />
                            Terima (+{ptsVal})
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={async () => {
                              setBusyId(sub.submissionId);
                              try {
                                await onReviewSubmission(sub, 'rejected', 0, noteVal);
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="pixel-btn flex flex-1 items-center justify-center gap-1 py-1.5 text-xs font-semibold disabled:opacity-50"
                            style={{backgroundColor: '#ef4444', color: '#fff'}}
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Tolak (0)
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Reward Campaign Period Editor (Atmin only) */}
            {isAtmin && (
            <form
              onSubmit={(e) => void handleSaveCampSubmit(e)}
              className="space-y-2.5 border-t pt-3"
              style={{borderColor: theme.border}}
            >
              <div className="flex items-center justify-between">
                <div className="text-xs font-semibold" style={{color: theme.accent}}>
                  Periode Hadiah Kaus
                </div>
                <button
                  type="button"
                  onClick={handleNewCampaign}
                  className="inline-flex items-center gap-1 text-[11px] font-medium underline"
                  style={{color: theme.muted}}
                >
                  <Plus className="h-3 w-3" />
                  Periode baru
                </button>
              </div>

              {campaigns.length > 1 && (
                <div className="flex flex-wrap gap-1">
                  {campaigns.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => loadCampaignIntoForm(c)}
                      className="rounded px-2 py-1 text-[11px]"
                      style={{
                        backgroundColor: editingCampaignId === c.id ? theme.accent : theme.surface,
                        color: editingCampaignId === c.id ? theme.accentInk : theme.muted,
                      }}
                    >
                      {c.title}
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-3">
                <div
                  className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded"
                  style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
                >
                  {campImage ? (
                    <img src={campImage} alt="Preview kaus" className="h-full w-full object-cover" />
                  ) : (
                    <ImagePlus className="h-5 w-5 opacity-40" />
                  )}
                </div>
                <input
                  ref={tshirtInputRef}
                  type="file"
                  accept="image/*"
                  onChange={(e) => void handleUploadTshirt(e)}
                  className="hidden"
                />
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => tshirtInputRef.current?.click()}
                    className="pixel-btn px-3 py-1.5 text-xs font-semibold"
                    style={{backgroundColor: theme.surface, color: theme.text}}
                  >
                    {campImage ? 'Ganti Foto Kaus' : 'Upload Foto Kaus'}
                  </button>
                  {campImage && (
                    <button
                      type="button"
                      onClick={() => setCampImage('')}
                      className="text-[11px] underline"
                      style={{color: theme.muted}}
                    >
                      Hapus
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                <input
                  type="text"
                  value={campTitle}
                  onChange={(e) => setCampTitle(e.target.value)}
                  placeholder="Nama periode"
                  className="rounded px-2.5 py-1.5 outline-none"
                  style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
                />
                <input
                  type="text"
                  value={campPrizeName}
                  onChange={(e) => setCampPrizeName(e.target.value)}
                  placeholder="Nama kaus"
                  className="rounded px-2.5 py-1.5 outline-none"
                  style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
                />
                <label className="space-y-0.5">
                  <span className="text-[10px]" style={{color: theme.muted}}>Target poin</span>
                  <input
                    type="number"
                    min={1}
                    max={100000}
                    value={campTarget}
                    onChange={(e) => setCampTarget(e.target.value)}
                    className="w-full rounded px-2.5 py-1.5 font-mono outline-none"
                    style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
                  />
                </label>
                <label className="space-y-0.5">
                  <span className="text-[10px]" style={{color: theme.muted}}>Nilai kaus (Rp)</span>
                  <input
                    type="number"
                    min={0}
                    max={10000000}
                    value={campValue}
                    onChange={(e) => {
                      const nextRaw = e.target.value;
                      setCampValue(nextRaw);
                      const nextNum = Number(nextRaw);
                      if (Number.isFinite(nextNum) && nextNum > 0) {
                        setCampTarget(String(calculateTargetPointsFromPrizeValue(nextNum)));
                      }
                    }}
                    className="w-full rounded px-2.5 py-1.5 font-mono outline-none"
                    style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
                  />
                </label>
                <div
                  className="flex flex-wrap items-center justify-between gap-2 rounded px-2.5 py-1.5 text-[10px] sm:col-span-2"
                  style={{backgroundColor: theme.surface, color: theme.muted}}
                >
                  <span className="font-mono tabular-nums">
                    ~{formatIdr(formRpPerPoint)}/poin · 3p≈{formatIdr(3 * formRpPerPoint)} · 6p≈{formatIdr(6 * formRpPerPoint)} · 12p≈{formatIdr(12 * formRpPerPoint)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (formPrizeValue > 0) {
                        setCampTarget(String(calculateTargetPointsFromPrizeValue(formPrizeValue)));
                      }
                    }}
                    className="underline hover:opacity-100"
                    style={{color: theme.accent}}
                  >
                    Sesuaikan target (~Rp68/poin)
                  </button>
                </div>
                <label className="space-y-0.5">
                  <span className="text-[10px]" style={{color: theme.muted}}>Mulai</span>
                  <input
                    type="date"
                    value={campStart}
                    onChange={(e) => setCampStart(e.target.value)}
                    className="w-full rounded px-2.5 py-1.5 outline-none"
                    style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
                  />
                </label>
                <label className="space-y-0.5">
                  <span className="text-[10px]" style={{color: theme.muted}}>Berakhir</span>
                  <input
                    type="date"
                    value={campEnd}
                    onChange={(e) => setCampEnd(e.target.value)}
                    className="w-full rounded px-2.5 py-1.5 outline-none"
                    style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
                  />
                </label>
              </div>
              <textarea
                rows={2}
                value={campDesc}
                onChange={(e) => setCampDesc(e.target.value)}
                placeholder="Catatan singkat syarat penukaran kaus..."
                className="w-full rounded p-2 text-xs outline-none"
                style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
              />
              <button
                type="submit"
                disabled={campSaving}
                className="pixel-btn w-full py-2 text-xs font-semibold disabled:opacity-50"
                style={{backgroundColor: theme.accent, color: theme.accentInk}}
              >
                {campSaving ? 'Menyimpan...' : 'Simpan & Aktifkan Periode Kaus'}
              </button>
            </form>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
