import React, {useEffect} from 'react';
import {Award, RefreshCw, Trophy, User as UserIcon, Users, X} from 'lucide-react';
import {EditableText} from './EditableTextContext';
import type {ThemeConfig, UserProfile} from '../types';
import {DEFAULT_TARGET_POINTS} from '../utils/points';

interface LeaderboardModalProps {
  open: boolean;
  theme: ThemeConfig;
  leaderboard: UserProfile[];
  totalUsers: number | null;
  targetPoints: number;
  currentUid?: string;
  loading: boolean;
  isAtmin?: boolean;
  showStaffInLeaderboard?: boolean;
  onToggleShowStaffInLeaderboard?: (next: boolean) => void;
  inspectOnly?: boolean;
  onRefresh: () => void;
  onClose: () => void;
  onStartTranslate: () => void;
  onOpenUserProfile?: (uid: string) => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  open,
  theme,
  leaderboard,
  totalUsers,
  targetPoints,
  currentUid,
  loading,
  isAtmin = false,
  showStaffInLeaderboard = true,
  onToggleShowStaffInLeaderboard,
  inspectOnly = false,
  onRefresh,
  onClose,
  onStartTranslate,
  onOpenUserProfile,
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
  const target = targetPoints || DEFAULT_TARGET_POINTS;

  const rankStyle = (idx: number): React.CSSProperties => {
    if (idx === 0) return {backgroundColor: '#f59e0b', color: '#0f172a'};
    if (idx === 1) return {backgroundColor: '#cbd5e1', color: '#0f172a'};
    if (idx === 2) return {backgroundColor: '#d97706', color: '#fff7ed'};
    return {backgroundColor: theme.bg, color: theme.muted};
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{backgroundColor: 'rgba(6, 10, 20, 0.72)', backdropFilter: 'blur(3px)'}}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Leaderboard Kontributor & Jumlah Pengguna"
    >
      <div
        className="pixel-panel relative flex max-h-[84dvh] w-full max-w-md flex-col overflow-hidden"
        style={{
          backgroundColor: theme.panel,
          color: theme.text,
          borderColor: theme.accent,
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between gap-2 px-4 py-3"
          style={{borderBottom: `1px solid ${theme.border}`}}
        >
          <div className="flex min-w-0 items-center gap-2">
            <Trophy className="h-4 w-4 shrink-0" style={{color: theme.accent}} />
            <h2 className={`${headingFont} truncate text-sm`} style={{color: theme.accent}}>
              <EditableText id="leaderboard_title" fallback="Leaderboard" />
            </h2>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onRefresh}
              disabled={loading}
              className="flex h-8 w-8 items-center justify-center rounded transition-opacity hover:opacity-85 disabled:opacity-45"
              style={{backgroundColor: theme.surface, color: theme.text}}
              aria-label="Muat ulang leaderboard"
              title="Muat ulang"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded transition-opacity hover:opacity-85"
              style={{backgroundColor: theme.surface, color: theme.text}}
              aria-label="Tutup leaderboard"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div
          className="space-y-2 px-4 py-3"
          style={{backgroundColor: theme.surface, borderBottom: `1px solid ${theme.border}`}}
        >
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded p-2.5" style={{backgroundColor: theme.panel, border: `1px solid ${theme.border}`}}>
              <div className="flex items-center gap-1.5 text-[11px]" style={{color: theme.muted}}>
                <Users className="h-3.5 w-3.5" style={{color: theme.anomalyMain}} />
                <EditableText id="leaderboard_users_label" fallback="Jumlah Pengguna" />
              </div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums" style={{color: theme.text}}>
                {totalUsers === null ? '—' : totalUsers.toLocaleString('id-ID')}
              </div>
            </div>

            <div className="rounded p-2.5" style={{backgroundColor: theme.panel, border: `1px solid ${theme.border}`}}>
              <div className="flex items-center gap-1.5 text-[11px]" style={{color: theme.muted}}>
                <Award className="h-3.5 w-3.5" style={{color: theme.accent}} />
                <EditableText id="leaderboard_target_label" fallback="Target Kaus" />
              </div>
              <div className="mt-1 font-mono text-lg font-bold tabular-nums" style={{color: theme.accent}}>
                {target.toLocaleString('id-ID')}
              </div>
            </div>
          </div>

          {isAtmin && onToggleShowStaffInLeaderboard && (
            <div
              className="flex items-center justify-between gap-2 rounded px-3 py-2 text-[11px]"
              style={{backgroundColor: theme.panel, border: `1px solid ${theme.border}`}}
            >
              <div className="min-w-0">
                <div className="font-semibold" style={{color: theme.text}}>
                  Poin Admin & Atmin masuk Leaderboard
                </div>
                <div className="text-[10px]" style={{color: theme.muted}}>
                  {showStaffInLeaderboard
                    ? 'ON: Poin staff ikut di peringkat'
                    : 'OFF: Poin staff tidak masuk Leaderboard'}
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={showStaffInLeaderboard}
                onClick={() => onToggleShowStaffInLeaderboard(!showStaffInLeaderboard)}
                className="relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors"
                style={{backgroundColor: showStaffInLeaderboard ? theme.accent : '#475569'}}
                title={showStaffInLeaderboard ? 'ON: Poin Admin/Atmin masuk Leaderboard' : 'OFF: Poin Admin/Atmin tidak masuk Leaderboard'}
              >
                <span
                  className={`inline-block h-4 w-4 rounded-full bg-white transition-transform ${
                    showStaffInLeaderboard ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
          )}
        </div>

        {/* Rankings List */}
        <div className="studio-scroll flex-1 space-y-2 overflow-y-auto px-4 py-3">
          {loading && leaderboard.length === 0 ? (
            <div className="py-8 text-center text-xs" style={{color: theme.muted}}>
              Memuat peringkat kontributor...
            </div>
          ) : leaderboard.length === 0 ? (
            <div className="py-8 text-center text-xs" style={{color: theme.muted}}>
              <EditableText
                id="leaderboard_empty_text"
                fallback="Belum ada kontributor terdaftar. Jadi yang pertama mengumpulkan poin!"
                multiline
              />
            </div>
          ) : (
            leaderboard.map((entry, idx) => {
              const isMe = Boolean(currentUid && entry.uid === currentUid);
              const pct = Math.min(100, Math.round((entry.approvedPoints / Math.max(1, target)) * 100));
              return (
                <div
                  key={entry.uid}
                  className="flex items-center gap-2.5 rounded px-3 py-2.5"
                  style={{
                    backgroundColor: theme.surface,
                    border: `1px solid ${isMe ? theme.accent : theme.border}`,
                  }}
                >
                  <div
                    className="flex h-6 w-6 shrink-0 items-center justify-center rounded font-mono text-[11px] font-bold"
                    style={rankStyle(idx)}
                  >
                    {idx + 1}
                  </div>
                  {entry.photoUrl ? (
                    <img
                      src={entry.photoUrl}
                      alt=""
                      className="h-8 w-8 shrink-0 rounded-full object-cover"
                      style={{border: `1px solid ${theme.border}`}}
                    />
                  ) : (
                    <div
                      className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold"
                      style={{backgroundColor: theme.panel, color: theme.accent}}
                    >
                      {(entry.displayName || 'K').charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 text-xs font-semibold">
                      <span className="truncate">{entry.displayName}</span>
                      {(entry.role === 'atmin' || entry.role === 'admin') && (
                        <span className="shrink-0 text-[10px] font-bold" style={{color: entry.role === 'atmin' ? '#ef4444' : theme.accent}}>
                          {entry.role === 'atmin' ? 'Atmin' : 'Admin'}
                        </span>
                      )}
                      {isMe && (
                        <span className="shrink-0 text-[10px]" style={{color: theme.anomalyMain}}>
                          (Kamu)
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex items-center gap-2">
                      <div className="h-1.5 flex-1 overflow-hidden rounded-sm" style={{backgroundColor: theme.bg}}>
                        <div
                          className="h-full transition-all duration-300"
                          style={{
                            width: `${entry.approvedPoints > 0 ? Math.max(3, pct) : 0}%`,
                            backgroundColor: theme.accent,
                          }}
                        />
                      </div>
                      <span className="shrink-0 text-[10px] font-mono tabular-nums" style={{color: theme.muted}}>
                        {entry.approvedCount} ok
                      </span>
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-mono text-xs font-bold tabular-nums" style={{color: theme.accent}}>
                      {entry.approvedPoints.toLocaleString('id-ID')}
                    </div>
                    <div className="text-[10px]" style={{color: theme.muted}}>
                      poin
                    </div>
                  </div>
                  {onOpenUserProfile && (
                    <button
                      type="button"
                      onClick={() => onOpenUserProfile(entry.uid)}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded transition-opacity hover:opacity-85"
                      style={{backgroundColor: theme.panel, color: theme.muted, border: `1px solid ${theme.border}`}}
                      title={`Profil ${entry.displayName}`}
                      aria-label={`Lihat profil ${entry.displayName}`}
                    >
                      <UserIcon className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer CTA */}
        {!inspectOnly && (
          <div className="px-4 py-3" style={{borderTop: `1px solid ${theme.border}`}}>
            <button
              type="button"
              onClick={onStartTranslate}
              className="pixel-btn w-full py-2 text-xs font-bold"
              style={{backgroundColor: theme.accent, color: theme.accentInk}}
            >
              <EditableText id="leaderboard_cta" fallback="Mulai Terjemah & Naik Peringkat" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
