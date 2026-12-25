import React, {useEffect, useMemo, useState} from 'react';
import {
  Award,
  BookOpen,
  Check,
  Download,
  ExternalLink,
  FileText,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import type {
  CampaignPeriod,
  EventReport,
  SubmissionRecord,
  ThemeConfig,
  UserProfile,
} from '../types';
import {calculateSuggestedPoints} from '../utils/points';
import {computeGlossaryStats} from '../utils/userUtils';
import {EditableText} from './EditableTextContext';

interface AdminReportDashboardProps {
  open: boolean;
  theme: ThemeConfig;
  isAtmin: boolean;
  submissions: SubmissionRecord[];
  leaderboard: UserProfile[];
  eventReports: EventReport[];
  totalUsersCount: number | null;
  activeCampaign: CampaignPeriod;
  loading: boolean;
  errorMessage?: string | null;
  onRefresh: () => void;
  onClose: () => void;
  onReviewSubmission: (
    sub: SubmissionRecord,
    decision: 'approved' | 'rejected' | 'pending',
    awardedPoints: number,
    note: string,
  ) => Promise<void>;
  onDeleteSubmission: (sub: SubmissionRecord) => Promise<void>;
  onOpenUserProfile: (uid: string) => void;
  onEndEventAndReset: (eventTitle: string) => Promise<void>;
  onOpenCampaignSettings: () => void;
  showStaffInLeaderboard?: boolean;
  onToggleShowStaffInLeaderboard?: (next: boolean) => void;
}

type StatusFilter = 'pending' | 'approved' | 'rejected' | 'all';
type ChannelFilter = 'all' | 'draft' | 'translatewiki' | 'anomaly';
type SortMode = 'newest' | 'oldest' | 'points_desc';
type DashboardTab = 'submissions' | 'contributors' | 'glossary';

function formatDateTime(ms: number): string {
  if (!ms) return '—';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ms));
  } catch {
    return '—';
  }
}

function escapeCsvCell(value: unknown): string {
  const s = String(value ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export const AdminReportDashboard: React.FC<AdminReportDashboardProps> = ({
  open,
  theme,
  isAtmin,
  submissions,
  leaderboard,
  eventReports,
  totalUsersCount,
  activeCampaign,
  loading,
  errorMessage,
  onRefresh,
  onClose,
  onReviewSubmission,
  onDeleteSubmission,
  onOpenUserProfile,
  onEndEventAndReset,
  onOpenCampaignSettings,
  showStaffInLeaderboard = true,
  onToggleShowStaffInLeaderboard,
}) => {
  const [tab, setTab] = useState<DashboardTab>('submissions');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [channelFilter, setChannelFilter] = useState<ChannelFilter>('all');
  const [langFilter, setLangFilter] = useState<string>('all');
  const [userFilter, setUserFilter] = useState<string>('all');
  const [sortMode, setSortMode] = useState<SortMode>('newest');
  const [searchQuery, setSearchQuery] = useState('');
  const [reviewPoints, setReviewPoints] = useState<Record<string, number>>({});
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);
  const [resetTitle, setResetTitle] = useState('');
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setResetTitle(activeCampaign.title || `Event ${new Date().toLocaleDateString('id-ID')}`);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, activeCampaign.title]);

  const metrics = useMemo(() => {
    let pending = 0;
    let approved = 0;
    let rejected = 0;
    let draft = 0;
    let wiki = 0;
    let anomaly = 0;
    let totalAwarded = 0;
    const uniqueUsers = new Set<string>();

    for (const s of submissions) {
      uniqueUsers.add(s.userId);
      if (s.status === 'pending') pending++;
      else if (s.status === 'approved') {
        approved++;
        totalAwarded += s.awardedPoints;
      } else if (s.status === 'rejected') rejected++;

      if (s.channel === 'translatewiki') wiki++;
      else draft++;

      if (s.fromAnomaly) anomaly++;
    }

    return {
      total: submissions.length,
      pending,
      approved,
      rejected,
      draft,
      wiki,
      anomaly,
      totalAwarded,
      activeContributors: uniqueUsers.size,
    };
  }, [submissions]);

  const glossaryStats = useMemo(() => computeGlossaryStats(submissions, 45), [submissions]);

  const languages = useMemo(() => {
    const set = new Set<string>();
    submissions.forEach((s) => set.add(s.langCode));
    return Array.from(set).sort();
  }, [submissions]);

  const contributors = useMemo(() => {
    const map = new Map<
      string,
      {
        userId: string;
        displayName: string;
        dialect: string;
        total: number;
        draft: number;
        wiki: number;
        pending: number;
        approved: number;
        rejected: number;
        awardedPoints: number;
        profilePoints: number;
      }
    >();

    const profileMap = new Map<string, UserProfile>();
    leaderboard.forEach((u) => profileMap.set(u.uid, u));

    for (const s of submissions) {
      const prof = profileMap.get(s.userId);
      const existing = map.get(s.userId) || {
        userId: s.userId,
        displayName: s.displayName || prof?.displayName || 'Kontributor',
        dialect: prof?.dialect || '',
        total: 0,
        draft: 0,
        wiki: 0,
        pending: 0,
        approved: 0,
        rejected: 0,
        awardedPoints: 0,
        profilePoints: prof?.approvedPoints ?? 0,
      };
      existing.total++;
      if (s.channel === 'translatewiki') existing.wiki++;
      else existing.draft++;
      if (s.status === 'pending') existing.pending++;
      else if (s.status === 'approved') {
        existing.approved++;
        existing.awardedPoints += s.awardedPoints;
      } else if (s.status === 'rejected') existing.rejected++;
      map.set(s.userId, existing);
    }

    return Array.from(map.values()).sort((a, b) => {
      if (b.approved !== a.approved) return b.approved - a.approved;
      if (b.awardedPoints !== a.awardedPoints) return b.awardedPoints - a.awardedPoints;
      return b.total - a.total;
    });
  }, [submissions, leaderboard]);

  const filteredSubmissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const rows = submissions.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (channelFilter === 'draft' && s.channel !== 'draft') return false;
      if (channelFilter === 'translatewiki' && s.channel !== 'translatewiki') return false;
      if (channelFilter === 'anomaly' && !s.fromAnomaly) return false;
      if (langFilter !== 'all' && s.langCode !== langFilter) return false;
      if (userFilter !== 'all' && s.userId !== userFilter) return false;
      if (q) {
        const hay = `${s.displayName} ${s.userId} ${s.messageKey} ${s.sourceText} ${s.translatedText} ${s.reviewNote} ${s.groupId}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    rows.sort((a, b) => {
      if (sortMode === 'oldest') return a.createdAtMs - b.createdAtMs;
      if (sortMode === 'points_desc') {
        const ap = a.status === 'approved' ? a.awardedPoints : calculateSuggestedPoints(a.sourceText, a.channel, a.fromAnomaly).totalPoints + (a.isRevision ? 3 : 0);
        const bp = b.status === 'approved' ? b.awardedPoints : calculateSuggestedPoints(b.sourceText, b.channel, b.fromAnomaly).totalPoints + (b.isRevision ? 3 : 0);
        return bp - ap;
      }
      return b.createdAtMs - a.createdAtMs;
    });

    return rows;
  }, [submissions, statusFilter, channelFilter, langFilter, userFilter, searchQuery, sortMode]);

  const handleExportCsv = () => {
    const header = [
      'ID Kiriman',
      'Waktu',
      'Kontributor',
      'UID',
      'Bahasa',
      'Grup',
      'Kunci Pesan',
      'Kanal',
      'Anomali',
      'Revisi',
      'Status',
      'Poin Disarankan',
      'Poin Diberikan',
      'Teks Sumber',
      'Terjemahan',
      'Catatan Admin',
      'Tautan TranslateWiki',
    ];
    const lines = [header.map(escapeCsvCell).join(',')];
    for (const s of filteredSubmissions) {
      const est = calculateSuggestedPoints(s.sourceText, s.channel, s.fromAnomaly).totalPoints + (s.isRevision ? 3 : 0);
      lines.push(
        [
          s.submissionId,
          formatDateTime(s.createdAtMs),
          s.displayName,
          s.userId,
          s.langCode,
          s.groupId,
          s.messageKey,
          s.channel === 'translatewiki' ? 'Klik TranslateWiki' : 'Draf',
          s.fromAnomaly ? 'Ya' : 'Tidak',
          s.isRevision ? 'Ya' : 'Tidak',
          s.status,
          est,
          s.awardedPoints,
          s.sourceText,
          s.translatedText,
          s.reviewNote,
          s.translateUrl,
        ]
          .map(escapeCsvCell)
          .join(','),
      );
    }
    const blob = new Blob([`\uFEFF${lines.join('\n')}`], {type: 'text/csv;charset=utf-8;'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laporan-terjemahan-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (!open) return null;

  const headingFont = theme.fontMode === 'pixel_clean' ? 'font-pixel' : 'font-sans font-bold';
  const targetPoints = activeCampaign.targetPoints || 2211;

  const statusMeta = (status: SubmissionRecord['status']) => {
    if (status === 'approved') return {label: 'Diterima', color: '#34d399', bg: 'rgba(52,211,153,0.14)'};
    if (status === 'rejected') return {label: 'Ditolak', color: '#f87171', bg: 'rgba(248,113,113,0.14)'};
    return {label: 'Menunggu', color: theme.accent, bg: `${theme.accent}22`};
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Dasbor Laporan Terjemahan Admin"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 backdrop-blur-sm sm:p-4 md:p-6"
      onClick={onClose}
    >
      <div
        className="pixel-panel flex h-full max-h-[94dvh] w-full max-w-6xl flex-col overflow-hidden"
        style={{
          backgroundColor: theme.panel,
          color: theme.text,
          borderColor: theme.accent,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Pinned Compact Header */}
        <div
          className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-3 py-2.5 sm:px-5 sm:py-3"
          style={{borderBottom: `2px solid ${theme.border}`}}
        >
          <div className="flex min-w-0 items-center gap-2">
            <div
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded sm:h-9 sm:w-9"
              style={{backgroundColor: theme.surface, border: `1px solid ${theme.accent}`}}
            >
              <ShieldCheck className="h-4 w-4 sm:h-5 sm:w-5" style={{color: theme.accent}} />
            </div>
            <div className="min-w-0">
              <h2 className={`${headingFont} truncate text-xs sm:text-sm md:text-base`} style={{color: theme.accent}}>
                <EditableText id="admin_dash_title" fallback="Dasbor Laporan & Kurasi Terjemahan" />
              </h2>
              <EditableText
                id="admin_dash_subtitle"
                fallback="Pantau seluruh draf & klik kirim translatewiki.net dari semua kontributor untuk memilah poin."
                as="p"
                className="hidden truncate text-xs sm:block"
                style={{color: theme.muted}}
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {isAtmin && onToggleShowStaffInLeaderboard && (
              <button
                type="button"
                role="switch"
                aria-checked={showStaffInLeaderboard}
                onClick={() => onToggleShowStaffInLeaderboard(!showStaffInLeaderboard)}
                className="inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-semibold transition-colors hover:opacity-90"
                style={{
                  backgroundColor: showStaffInLeaderboard ? theme.surface : 'rgba(239, 68, 68, 0.14)',
                  color: showStaffInLeaderboard ? theme.text : '#fca5a5',
                  border: `1px solid ${showStaffInLeaderboard ? theme.border : '#ef4444'}`,
                }}
                title="Atur apakah poin Admin & Atmin ikut masuk ke Leaderboard"
              >
                <span className="hidden md:inline">Poin Staff di LB:</span>
                <span>{showStaffInLeaderboard ? 'ON' : 'OFF'}</span>
              </button>
            )}
            {isAtmin && (
              <button
                type="button"
                onClick={onOpenCampaignSettings}
                className="hidden rounded px-2.5 py-1.5 text-xs font-medium hover:opacity-85 sm:inline-flex"
                style={{backgroundColor: theme.surface, color: theme.text, border: `1px solid ${theme.border}`}}
              >
                Atur Hadiah Kaus
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredSubmissions.length === 0}
              className="inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-semibold hover:opacity-85 disabled:opacity-45"
              style={{backgroundColor: theme.surface, color: theme.text, border: `1px solid ${theme.border}`}}
              title="Unduh data yang sedang difilter sebagai CSV"
            >
              <Download className="h-3.5 w-3.5" style={{color: theme.accent}} />
              <span className="hidden sm:inline">Ekspor CSV</span>
            </button>
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="inline-flex h-8 w-8 items-center justify-center rounded hover:opacity-85 disabled:opacity-50"
              style={{backgroundColor: theme.surface, color: theme.text, border: `1px solid ${theme.border}`}}
              title="Muat ulang semua laporan"
              aria-label="Muat ulang laporan"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-8 w-8 items-center justify-center rounded hover:opacity-85"
              style={{backgroundColor: theme.surface, color: theme.text, border: `1px solid ${theme.border}`}}
              aria-label="Tutup dasbor laporan"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Mobile-friendly unified scroll container; desktop keeps pinned KPI/filters + inner scroll */}
        <div className="studio-scroll flex min-h-0 flex-1 flex-col overflow-y-auto lg:overflow-hidden">
          {errorMessage && (
            <div
              className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-3 py-2 text-xs sm:px-5"
              style={{
                backgroundColor: 'rgba(248, 113, 113, 0.14)',
                color: '#fca5a5',
                borderBottom: '1px solid #ef4444',
              }}
            >
              <span className="min-w-0 flex-1">
                Gagal memuat antrean terjemahan: {errorMessage}
              </span>
              <button
                type="button"
                onClick={onRefresh}
                className="shrink-0 rounded bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white hover:opacity-90"
              >
                Muat ulang
              </button>
            </div>
          )}
          {/* Summary KPI Strip */}
          <div
            className="grid shrink-0 grid-cols-3 gap-1.5 px-3 py-2.5 sm:grid-cols-4 sm:gap-2 sm:px-5 sm:py-3 lg:grid-cols-7"
            style={{backgroundColor: theme.bg, borderBottom: `1px solid ${theme.border}`}}
          >
            {[
              {label: 'Total', value: metrics.total, color: theme.text},
              {label: 'Menunggu', value: metrics.pending, color: theme.accent},
              {label: 'Draf', value: metrics.draft, color: theme.muted},
              {label: 'Wiki', value: metrics.wiki, color: '#38bdf8'},
              {label: 'Diterima', value: metrics.approved, color: '#34d399'},
              {label: 'Ditolak', value: metrics.rejected, color: '#f87171'},
              {label: 'Poin', value: metrics.totalAwarded, color: theme.accent},
            ].map((k) => (
              <div
                key={k.label}
                className="rounded px-2 py-1.5 sm:px-2.5 sm:py-2"
                style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
              >
                <div className="truncate text-[10px] font-medium" style={{color: theme.muted}}>
                  {k.label}
                </div>
                <div className="font-mono text-sm font-bold tabular-nums sm:text-base" style={{color: k.color}}>
                  {k.value.toLocaleString('id-ID')}
                </div>
              </div>
            ))}
          </div>

          {/* Mode Tabs + Filters */}
          <div
            className="shrink-0 space-y-2 px-3 py-2.5 sm:space-y-2.5 sm:px-5 sm:py-3"
            style={{backgroundColor: theme.surface, borderBottom: `1px solid ${theme.border}`}}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTab('submissions')}
                  className="inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-semibold sm:px-3"
                  style={{
                    backgroundColor: tab === 'submissions' ? theme.accent : theme.panel,
                    color: tab === 'submissions' ? theme.accentInk : theme.muted,
                  }}
                >
                  <FileText className="h-3.5 w-3.5" />
                  Terjemahan ({filteredSubmissions.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTab('contributors')}
                  className="inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-semibold sm:px-3"
                  style={{
                    backgroundColor: tab === 'contributors' ? theme.accent : theme.panel,
                    color: tab === 'contributors' ? theme.accentInk : theme.muted,
                  }}
                >
                  <Users className="h-3.5 w-3.5" />
                  Kontributor ({contributors.length}
                  {totalUsersCount !== null ? `/${totalUsersCount}` : ''})
                </button>
                <button
                  type="button"
                  onClick={() => setTab('glossary')}
                  className="inline-flex items-center gap-1.5 rounded px-2.5 py-1.5 text-xs font-semibold sm:px-3"
                  style={{
                    backgroundColor: tab === 'glossary' ? theme.accent : theme.panel,
                    color: tab === 'glossary' ? theme.accentInk : theme.muted,
                  }}
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  Glosarium & Event
                </button>
              </div>

              {tab === 'submissions' && (
                <div className="flex flex-wrap items-center gap-1 text-[11px]">
                  {(
                    [
                      {id: 'all', label: `Semua (${metrics.total})`},
                      {id: 'pending', label: `Menunggu (${metrics.pending})`},
                      {id: 'approved', label: `Diterima (${metrics.approved})`},
                      {id: 'rejected', label: `Ditolak (${metrics.rejected})`},
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setStatusFilter(f.id)}
                      className="rounded px-2 py-1 font-medium sm:px-2.5"
                      style={{
                        backgroundColor: statusFilter === f.id ? theme.accent : theme.panel,
                        color: statusFilter === f.id ? theme.accentInk : theme.text,
                      }}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {tab === 'submissions' && (
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-12">
                <div className="relative sm:col-span-2 lg:col-span-4">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 opacity-50" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama, kunci pesan, teks sumber, terjemahan..."
                    className="w-full rounded py-1.5 pr-3 pl-8 text-xs outline-none"
                    style={{
                      backgroundColor: theme.panel,
                      color: theme.text,
                      border: `1px solid ${theme.border}`,
                    }}
                  />
                </div>

                <select
                  value={channelFilter}
                  onChange={(e) => setChannelFilter(e.target.value as ChannelFilter)}
                  className="rounded px-2.5 py-1.5 text-xs outline-none lg:col-span-2"
                  style={{backgroundColor: theme.panel, color: theme.text, border: `1px solid ${theme.border}`}}
                >
                  <option value="all">Semua Kanal</option>
                  <option value="draft">Hanya Draf ({metrics.draft})</option>
                  <option value="translatewiki">Klik TranslateWiki ({metrics.wiki})</option>
                  <option value="anomaly">Dari Anomali ({metrics.anomaly})</option>
                </select>

                <select
                  value={langFilter}
                  onChange={(e) => setLangFilter(e.target.value)}
                  className="rounded px-2.5 py-1.5 text-xs outline-none lg:col-span-2"
                  style={{backgroundColor: theme.panel, color: theme.text, border: `1px solid ${theme.border}`}}
                >
                  <option value="all">Semua Bahasa</option>
                  {languages.map((code) => (
                    <option key={code} value={code}>
                      Bahasa: {code}
                    </option>
                  ))}
                </select>

                <select
                  value={userFilter}
                  onChange={(e) => setUserFilter(e.target.value)}
                  className="rounded px-2.5 py-1.5 text-xs outline-none lg:col-span-2"
                  style={{backgroundColor: theme.panel, color: theme.text, border: `1px solid ${theme.border}`}}
                >
                  <option value="all">Semua Pengguna</option>
                  {contributors.map((c) => (
                    <option key={c.userId} value={c.userId}>
                      {c.displayName} ({c.total})
                    </option>
                  ))}
                </select>

                <select
                  value={sortMode}
                  onChange={(e) => setSortMode(e.target.value as SortMode)}
                  className="rounded px-2.5 py-1.5 text-xs outline-none lg:col-span-2"
                  style={{backgroundColor: theme.panel, color: theme.text, border: `1px solid ${theme.border}`}}
                >
                  <option value="newest">Urut: Terbaru</option>
                  <option value="oldest">Urut: Terlama</option>
                  <option value="points_desc">Urut: Poin Tertinggi</option>
                </select>
              </div>
            )}
          </div>

          {/* Results Pane (flows naturally on mobile scroll; scrolls independently on desktop) */}
          <div className="px-3 py-3 sm:px-5 sm:py-4 lg:studio-scroll lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
            {tab === 'glossary' ? (
              <div className="space-y-5">
                {/* Atmin Event Reset Control */}
                {isAtmin && (
                  <div
                    className="space-y-3 rounded p-4"
                    style={{backgroundColor: theme.surface, border: `1px solid #dc2626`}}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-sm font-bold" style={{color: '#fca5a5'}}>
                          Akhiri Event & Reset Poin (Khusus Atmin)
                        </div>
                        <p className="text-xs" style={{color: theme.muted}}>
                          Menyimpan laporan hasil event (glosarium & pemenang Bugis terbanyak) lalu mereset poin seluruh pengguna ke 0 untuk periode baru.
                        </p>
                      </div>
                      {!confirmResetOpen && (
                        <button
                          type="button"
                          onClick={() => setConfirmResetOpen(true)}
                          className="rounded bg-red-600 px-3 py-2 text-xs font-bold text-white hover:opacity-90"
                        >
                          Akhiri Event & Reset Poin
                        </button>
                      )}
                    </div>
                    {confirmResetOpen && (
                      <div className="flex flex-wrap items-center gap-2 border-t pt-3" style={{borderColor: theme.border}}>
                        <input
                          type="text"
                          value={resetTitle}
                          maxLength={100}
                          onChange={(e) => setResetTitle(e.target.value)}
                          placeholder="Judul laporan event..."
                          className="min-w-[200px] flex-1 rounded px-3 py-1.5 text-xs outline-none"
                          style={{backgroundColor: theme.panel, color: theme.text, border: `1px solid ${theme.border}`}}
                        />
                        <button
                          type="button"
                          disabled={resetting || !resetTitle.trim()}
                          onClick={async () => {
                            setResetting(true);
                            try {
                              await onEndEventAndReset(resetTitle.trim());
                              setConfirmResetOpen(false);
                            } finally {
                              setResetting(false);
                            }
                          }}
                          className="rounded bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:opacity-90 disabled:opacity-50"
                        >
                          {resetting ? 'Memproses...' : 'Konfirmasi Reset & Simpan Laporan'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmResetOpen(false)}
                          className="rounded px-3 py-1.5 text-xs"
                          style={{backgroundColor: theme.panel, color: theme.muted}}
                        >
                          Batal
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {/* Top Bugis Translators */}
                <div className="space-y-2">
                  <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide" style={{color: theme.accent}}>
                    <Award className="h-4 w-4" />
                    Kontributor Terjemahan Bugis Terbanyak Diterima
                  </h3>
                  {contributors.filter((c) => c.approved > 0).length === 0 ? (
                    <p className="text-xs" style={{color: theme.muted}}>
                      Belum ada terjemahan Bugis yang diterima pada periode ini.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {contributors
                        .filter((c) => c.approved > 0)
                        .slice(0, 6)
                        .map((c, idx) => (
                          <button
                            key={c.userId}
                            type="button"
                            onClick={() => onOpenUserProfile(c.userId)}
                            className="flex items-center justify-between rounded p-3 text-left hover:opacity-90"
                            style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
                          >
                            <div className="min-w-0">
                              <div className="truncate text-xs font-bold">
                                #{idx + 1} {c.displayName}
                              </div>
                              <div className="text-[11px]" style={{color: theme.muted}}>
                                {c.approved} diterima · {c.dialect || 'Dialek belum diatur'}
                              </div>
                            </div>
                            <span className="shrink-0 font-mono text-xs font-bold" style={{color: theme.accent}}>
                              {c.awardedPoints} pt
                            </span>
                          </button>
                        ))}
                    </div>
                  )}
                </div>

                {/* Glossary Analysis */}
                <div className="space-y-2 border-t pt-4" style={{borderColor: theme.border}}>
                  <h3 className="text-xs font-bold uppercase tracking-wide" style={{color: theme.accent}}>
                    Analisa Glosarium Bugis (Padanan Umum Diterima)
                  </h3>
                  {glossaryStats.length === 0 ? (
                    <p className="text-xs" style={{color: theme.muted}}>
                      Glosarium otomatis akan terisi dari terjemahan Bugis yang sudah disetujui admin (contoh: upload → lureng).
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
                      {glossaryStats.map((g) => (
                        <div
                          key={`${g.source}-${g.bugis}`}
                          className="flex items-center justify-between gap-2 rounded px-3 py-2 text-xs"
                          style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
                        >
                          <div className="min-w-0 truncate">
                            <span style={{color: theme.muted}}>{g.source}</span>
                            <span className="mx-1.5 opacity-60">→</span>
                            <span className="font-semibold" style={{color: theme.text}}>
                              {g.bugis}
                            </span>
                          </div>
                          <span className="shrink-0 font-mono text-[10px]" style={{color: theme.accent}}>
                            ×{g.count}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Historical Event Reports */}
                {eventReports.length > 0 && (
                  <div className="space-y-2 border-t pt-4" style={{borderColor: theme.border}}>
                    <h3 className="text-xs font-bold uppercase tracking-wide" style={{color: theme.accent}}>
                      Riwayat Laporan Event Sebelumnya ({eventReports.length})
                    </h3>
                    <div className="space-y-2.5">
                      {eventReports.map((rep) => (
                        <div
                          key={rep.id}
                          className="space-y-2 rounded p-3 text-xs"
                          style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold">{rep.title}</span>
                            <span className="font-mono text-[11px]" style={{color: theme.muted}}>
                              {formatDateTime(rep.endedAtMs)}
                            </span>
                          </div>
                          <div className="flex flex-wrap gap-3 text-[11px]" style={{color: theme.muted}}>
                            <span>Total: {rep.totalSubmissions}</span>
                            <span style={{color: '#34d399'}}>Diterima: {rep.totalApproved}</span>
                            <span style={{color: '#f87171'}}>Ditolak: {rep.totalRejected}</span>
                            <span>Glosarium: {rep.glossary.length} kata</span>
                          </div>
                          {rep.topUsers.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {rep.topUsers.slice(0, 5).map((u, idx) => (
                                <span
                                  key={u.uid}
                                  className="rounded px-2 py-0.5 text-[11px]"
                                  style={{backgroundColor: theme.bg, color: theme.text}}
                                >
                                  #{idx + 1} {u.displayName} ({u.approvedCount} / {u.approvedPoints} pt)
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : tab === 'contributors' ? (
              contributors.length === 0 ? (
                <div className="py-12 text-center text-sm" style={{color: theme.muted}}>
                  Belum ada kontributor yang mengirimkan terjemahan.
                </div>
              ) : (
                <div className="overflow-x-auto rounded" style={{border: `1px solid ${theme.border}`}}>
                  <table className="w-full min-w-[680px] text-left text-xs">
                    <thead style={{backgroundColor: theme.surface, color: theme.muted}}>
                      <tr style={{borderBottom: `1px solid ${theme.border}`}}>
                        <th className="px-3 py-2.5 font-semibold">Kontributor</th>
                        <th className="px-3 py-2.5 text-right font-semibold">Total</th>
                        <th className="px-3 py-2.5 text-right font-semibold">Draf</th>
                        <th className="px-3 py-2.5 text-right font-semibold">TranslateWiki</th>
                        <th className="px-3 py-2.5 text-right font-semibold">Menunggu</th>
                        <th className="px-3 py-2.5 text-right font-semibold">Diterima</th>
                        <th className="px-3 py-2.5 text-right font-semibold">Ditolak</th>
                        <th className="px-3 py-2.5 text-right font-semibold">Poin Terverifikasi</th>
                        <th className="px-3 py-2.5 text-right font-semibold">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y" style={{borderColor: theme.border}}>
                      {contributors.map((c) => {
                        const pct = Math.min(
                          100,
                          Math.round((Math.max(c.profilePoints, c.awardedPoints) / Math.max(1, targetPoints)) * 1000) / 10,
                        );
                        return (
                          <tr
                            key={c.userId}
                            className="hover:opacity-95"
                            style={{backgroundColor: theme.bg, borderColor: theme.border}}
                          >
                            <td className="px-3 py-2.5">
                              <button
                                type="button"
                                onClick={() => onOpenUserProfile(c.userId)}
                                className="font-semibold underline decoration-dotted underline-offset-2 hover:opacity-85"
                                style={{color: theme.text}}
                              >
                                {c.displayName}
                              </button>
                              <div className="font-mono text-[10px]" style={{color: theme.muted}}>
                                {c.dialect ? `${c.dialect} · ` : ''}{pct}% target kaus
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums">{c.total}</td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums" style={{color: theme.muted}}>
                              {c.draft}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums" style={{color: '#38bdf8'}}>
                              {c.wiki}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums" style={{color: theme.accent}}>
                              {c.pending}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums" style={{color: '#34d399'}}>
                              {c.approved}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono tabular-nums" style={{color: '#f87171'}}>
                              {c.rejected}
                            </td>
                            <td className="px-3 py-2.5 text-right font-mono font-semibold tabular-nums" style={{color: theme.accent}}>
                              {Math.max(c.profilePoints, c.awardedPoints).toLocaleString('id-ID')}
                            </td>
                            <td className="px-3 py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => {
                                  setUserFilter(c.userId);
                                  setStatusFilter('all');
                                  setTab('submissions');
                                }}
                                className="rounded px-2.5 py-1 text-[11px] font-semibold hover:opacity-85"
                                style={{backgroundColor: theme.surface, color: theme.accent}}
                              >
                                Lihat Kiriman
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )
            ) : filteredSubmissions.length === 0 ? (
              <div className="space-y-2 py-12 text-center">
                <p className="text-sm font-medium">Tidak ada terjemahan yang cocok dengan filter saat ini.</p>
                <p className="text-xs" style={{color: theme.muted}}>
                  Semua input draf maupun klik kirim ke translatewiki.net dari pengguna yang login akan muncul otomatis di sini.
                </p>
                {(statusFilter !== 'all' || channelFilter !== 'all' || langFilter !== 'all' || userFilter !== 'all' || searchQuery) && (
                  <button
                    type="button"
                    onClick={() => {
                      setStatusFilter('all');
                      setChannelFilter('all');
                      setLangFilter('all');
                      setUserFilter('all');
                      setSearchQuery('');
                    }}
                    className="pixel-btn mt-2 px-3 py-1.5 text-xs font-semibold"
                    style={{backgroundColor: theme.surface, color: theme.accent}}
                  >
                    Reset Filter
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-3 pb-6">
                {filteredSubmissions.map((sub) => {
                  const st = statusMeta(sub.status);
                  const recommended =
                    calculateSuggestedPoints(sub.sourceText, sub.channel, sub.fromAnomaly).totalPoints +
                    (sub.isRevision ? 3 : 0);
                  const ptsVal =
                    reviewPoints[sub.submissionId] ??
                    (sub.status === 'approved' ? sub.awardedPoints : recommended);
                  const noteVal = reviewNotes[sub.submissionId] ?? sub.reviewNote;
                  const busy = busyId === sub.submissionId;

                  return (
                    <div
                      key={sub.submissionId}
                      className="space-y-2.5 rounded p-3 sm:p-3.5"
                      style={{
                        backgroundColor: theme.bg,
                        border: `1px solid ${sub.status === 'pending' ? theme.border : st.color + '66'}`,
                      }}
                    >
                      {/* Meta row */}
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="flex min-w-0 flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenUserProfile(sub.userId)}
                            className="inline-flex items-center gap-1.5 font-semibold underline decoration-dotted underline-offset-2 hover:opacity-85"
                            title="Lihat profil pengguna"
                          >
                            <span
                              className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold"
                              style={{backgroundColor: theme.accent, color: theme.accentInk}}
                            >
                              {sub.displayName.slice(0, 1).toUpperCase()}
                            </span>
                            <span>{sub.displayName}</span>
                          </button>
                          <span className="font-mono text-[11px]" style={{color: theme.muted}}>
                            {formatDateTime(sub.createdAtMs)}
                          </span>
                          <span
                            className="rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold"
                            style={{backgroundColor: theme.surface, color: theme.accent}}
                          >
                            {sub.langCode}
                          </span>
                          <span
                            className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                            style={{
                              backgroundColor:
                                sub.channel === 'translatewiki' ? 'rgba(56,189,248,0.16)' : theme.surface,
                              color: sub.channel === 'translatewiki' ? '#38bdf8' : theme.muted,
                            }}
                          >
                            {sub.channel === 'translatewiki' ? 'Klik TranslateWiki' : 'Draf'}
                          </span>
                          {sub.fromAnomaly && (
                            <span
                              className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                              style={{backgroundColor: `${theme.anomalyMain}22`, color: theme.anomalyMain}}
                            >
                              Anomali +2
                            </span>
                          )}
                          {sub.isRevision && (
                            <span
                              className="rounded px-1.5 py-0.5 text-[10px] font-semibold"
                              style={{backgroundColor: `${theme.accent}22`, color: theme.accent}}
                            >
                              Revisi +3
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          <span
                            className="rounded px-2 py-0.5 text-[11px] font-bold"
                            style={{backgroundColor: st.bg, color: st.color}}
                          >
                            {st.label}
                            {sub.status === 'approved' ? ` · +${sub.awardedPoints} poin` : ` · est. +${recommended}`}
                          </span>
                          <a
                            href={sub.translateUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] underline hover:opacity-80"
                            style={{color: theme.muted}}
                            title="Buka pesan asli di translatewiki.net"
                          >
                            <ExternalLink className="h-3 w-3" />
                            Wiki
                          </a>
                        </div>
                      </div>

                      {/* Key */}
                      <div className="truncate font-mono text-[11px]" style={{color: theme.muted}}>
                        {sub.groupId} · {sub.messageKey}
                      </div>

                      {/* Side-by-side Source vs Translation */}
                      <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
                        <div
                          className="rounded px-3 py-2 text-xs leading-relaxed"
                          style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
                        >
                          <div className="mb-1 text-[10px] font-semibold uppercase tracking-wide" style={{color: theme.muted}}>
                            Teks Sumber
                          </div>
                          <div>{sub.sourceText}</div>
                        </div>
                        <div
                          className="rounded px-3 py-2 font-lontara text-sm leading-relaxed"
                          style={{backgroundColor: theme.panel, border: `1px solid ${theme.accent}55`}}
                        >
                          <div className="mb-1 font-sans text-[10px] font-semibold uppercase tracking-wide" style={{color: theme.accent}}>
                            Terjemahan Pengguna
                          </div>
                          <div className="whitespace-pre-wrap break-words">{sub.translatedText}</div>
                        </div>
                      </div>

                      {/* Review Controls */}
                      <div className="flex flex-wrap items-center gap-2 pt-0.5">
                        <label className="flex items-center gap-1.5 text-[11px]" style={{color: theme.muted}}>
                          <span>Poin:</span>
                          <input
                            type="number"
                            min={0}
                            max={30}
                            value={ptsVal}
                            onChange={(e) =>
                              setReviewPoints((prev) => ({
                                ...prev,
                                [sub.submissionId]: Number(e.target.value),
                              }))
                            }
                            className="w-16 rounded px-2 py-1 font-mono text-xs outline-none"
                            style={{
                              backgroundColor: theme.surface,
                              color: theme.text,
                              border: `1px solid ${theme.border}`,
                            }}
                          />
                        </label>

                        <input
                          type="text"
                          value={noteVal}
                          onChange={(e) =>
                            setReviewNotes((prev) => ({
                              ...prev,
                              [sub.submissionId]: e.target.value,
                            }))
                          }
                          placeholder="Catatan kurasi untuk pengguna..."
                          className="min-w-[160px] flex-1 rounded px-2.5 py-1.5 text-xs outline-none"
                          style={{
                            backgroundColor: theme.surface,
                            color: theme.text,
                            border: `1px solid ${theme.border}`,
                          }}
                        />

                        <div className="flex flex-wrap items-center gap-1.5">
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
                            className="inline-flex items-center gap-1 rounded px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                            style={{backgroundColor: '#059669'}}
                          >
                            <Check className="h-3.5 w-3.5" />
                            Terima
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
                            className="inline-flex items-center gap-1 rounded px-3 py-1.5 text-xs font-semibold text-white hover:opacity-90 disabled:opacity-50"
                            style={{backgroundColor: '#dc2626'}}
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Tolak
                          </button>
                          {sub.status !== 'pending' && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={async () => {
                                setBusyId(sub.submissionId);
                                try {
                                  await onReviewSubmission(sub, 'pending', 0, noteVal);
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="inline-flex items-center gap-1 rounded px-2.5 py-1.5 text-xs font-medium hover:opacity-85 disabled:opacity-50"
                              style={{backgroundColor: theme.surface, color: theme.text, border: `1px solid ${theme.border}`}}
                              title="Kembalikan status ke menunggu tinjauan"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              Ulang
                            </button>
                          )}
                          {isAtmin && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={async () => {
                                setBusyId(sub.submissionId);
                                try {
                                  await onDeleteSubmission(sub);
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="inline-flex h-8 w-8 items-center justify-center rounded text-red-400 hover:bg-red-500/15 disabled:opacity-50"
                              title="Hapus kiriman ini"
                              aria-label="Hapus kiriman"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
