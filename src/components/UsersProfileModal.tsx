import React, {useEffect, useMemo, useState} from 'react';
import {
  ArrowLeft,
  Award,
  Ban,
  Check,
  Copy,
  Gift,
  Globe,
  MessageSquare,
  RefreshCw,
  Search,
  ShieldCheck,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import type {PresenceEntry, ThemeConfig, UserProfile, UserRole} from '../types';
import {
  BUGIS_DIALECTS,
  REFERRAL_BONUS_POINTS,
  REFERRAL_TARGET_TRANSLATIONS,
  getRoleLabel,
  getStaticReferralCode,
  getUniqueUserColor,
  isUserDocOnline,
} from '../utils/userUtils';

interface UsersProfileModalProps {
  open: boolean;
  theme: ThemeConfig;
  users: UserProfile[];
  onlineUsers: PresenceEntry[];
  currentUser: UserProfile | null;
  selectedUid: string | null;
  isAtmin: boolean;
  loading: boolean;
  stationLogoUrl?: string;
  onSelectUid: (uid: string | null) => void;
  onRefresh: () => void;
  onClose: () => void;
  onUpdateOwnProfile: (patch: {dialect: string; translatewikiId: string}) => Promise<void>;
  onApplyReferralCode: (code: string) => Promise<void>;
  onToggleUserRole: (target: UserProfile, nextRole: Exclude<UserRole, 'atmin'>) => Promise<void>;
  onToggleUserBlock?: (target: UserProfile, blocked: boolean) => Promise<void>;
  inspectOnly?: boolean;
  onStartChat?: (peer: {uid: string; displayName: string; role: UserRole}) => void;
  onNotify: (msg: string) => void;
}

export const UsersProfileModal: React.FC<UsersProfileModalProps> = ({
  open,
  theme,
  users,
  onlineUsers,
  currentUser,
  selectedUid,
  isAtmin,
  loading,
  stationLogoUrl,
  onSelectUid,
  onRefresh,
  onClose,
  onUpdateOwnProfile,
  onApplyReferralCode,
  onToggleUserRole,
  onToggleUserBlock,
  inspectOnly = false,
  onStartChat,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [dialectDraft, setDialectDraft] = useState('');
  const [twIdDraft, setTwIdDraft] = useState('');
  const [refInput, setRefInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmBlockUid, setConfirmBlockUid] = useState<string | null>(null);

  const [onlineTick, setOnlineTick] = useState(0);

  // Re-evaluate central DB lastSeenAt heartbeat TTL every 15s while open
  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => setOnlineTick((n) => n + 1), 15_000);
    return () => window.clearInterval(id);
  }, [open]);

  const onlineSet = useMemo(() => {
    const now = Date.now();
    const set = new Set<string>();
    users.forEach((u) => {
      if (isUserDocOnline(u, now)) set.add(u.uid);
    });
    if (currentUser?.uid && currentUser.isOnline !== false) {
      set.add(currentUser.uid);
    }
    return set;
  }, [users, currentUser?.uid, currentUser?.isOnline, onlineTick]);

  const onlineCount = useMemo(
    () => onlineSet.size,
    [onlineSet],
  );

  const selectedProfile = useMemo(() => {
    if (!selectedUid) return null;
    if (currentUser?.uid === selectedUid) return currentUser;
    return users.find((u) => u.uid === selectedUid) || null;
  }, [selectedUid, users, currentUser]);

  const isOwnSelected = Boolean(currentUser && selectedProfile && currentUser.uid === selectedProfile.uid);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (selectedProfile && isOwnSelected) {
      setDialectDraft(selectedProfile.dialect || '');
      setTwIdDraft(selectedProfile.translatewikiId || '');
    }
  }, [selectedProfile?.uid, isOwnSelected, selectedProfile?.dialect, selectedProfile?.translatewikiId]);

  const filteredUsers = useMemo(() => {
    const q = search.trim().toLowerCase();
    const merged = [...users];
    if (currentUser && !merged.some((u) => u.uid === currentUser.uid)) {
      merged.unshift(currentUser);
    }
    return merged
      .filter((u) => {
        if (!q) return true;
        return `${u.displayName} ${u.dialect || ''} ${u.translatewikiId || ''} ${u.role}`
          .toLowerCase()
          .includes(q);
      })
      .sort((a, b) => {
        const ao = onlineSet.has(a.uid) ? 1 : 0;
        const bo = onlineSet.has(b.uid) ? 1 : 0;
        if (bo !== ao) return bo - ao;
        return b.approvedPoints - a.approvedPoints;
      });
  }, [users, currentUser, search, onlineSet]);

  if (!open) return null;

  const headingFont = theme.fontMode === 'pixel_clean' ? 'font-pixel' : 'font-sans font-bold';

  const roleBadgeColor = (role: UserRole) => {
    if (role === 'atmin') return {bg: '#09090b', text: '#fca5a5', border: '#ef4444'};
    if (role === 'admin') return {bg: '#f8fafc', text: '#dc2626', border: '#dc2626'};
    return {bg: theme.surface, text: theme.muted, border: theme.border};
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Daftar Pengguna dan Profil"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm sm:p-5"
      onClick={onClose}
    >
      <div
        className="pixel-panel flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden"
        style={{backgroundColor: theme.panel, color: theme.text, borderColor: theme.accent}}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div
          className="flex shrink-0 items-center justify-between gap-2 px-4 py-3"
          style={{borderBottom: `1px solid ${theme.border}`}}
        >
          <div className="flex min-w-0 items-center gap-2">
            {selectedProfile && (
              <button
                type="button"
                onClick={() => onSelectUid(null)}
                className="flex h-7 w-7 items-center justify-center rounded hover:opacity-80"
                style={{backgroundColor: theme.surface}}
                aria-label="Kembali ke daftar pengguna"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <Users className="h-4 w-4 shrink-0" style={{color: theme.accent}} />
            <h2 className={`${headingFont} truncate text-sm`} style={{color: theme.accent}}>
              {selectedProfile ? 'Profil Pengguna' : `Daftar Pengguna (${filteredUsers.length})`}
            </h2>
            {!selectedProfile && (
              <span
                className="inline-flex shrink-0 items-center gap-1 rounded px-1.5 py-0.5 text-[10px] font-bold"
                style={{
                  backgroundColor: 'rgba(16, 185, 129, 0.14)',
                  color: '#34d399',
                  border: '1px solid rgba(16, 185, 129, 0.35)',
                }}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                {onlineCount} Online
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5">
            {!selectedProfile && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={loading}
                className="flex h-8 w-8 items-center justify-center rounded hover:opacity-80 disabled:opacity-50"
                style={{backgroundColor: theme.surface}}
                aria-label="Muat ulang daftar pengguna"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded hover:opacity-80"
              style={{backgroundColor: theme.surface}}
              aria-label="Tutup"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="studio-scroll min-h-0 flex-1 overflow-y-auto px-4 py-4">
          {selectedProfile ? (
            (() => {
              const color = getUniqueUserColor(selectedProfile.uid, selectedProfile.role);
              const badge = roleBadgeColor(selectedProfile.role);
              const refCode = selectedProfile.referralCode || getStaticReferralCode(selectedProfile.uid);
              const isOnline = onlineSet.has(selectedProfile.uid);
              const isTargetAtmin = selectedProfile.role === 'atmin';
              const targetAdmin = selectedProfile.role === 'admin';

              return (
                <div className="space-y-4">
                  {/* Profile Header Card */}
                  <div
                    className="flex items-center gap-3 rounded p-3.5"
                    style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
                  >
                    <div
                      className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 font-bold text-white"
                      style={{
                        backgroundColor: color.suit,
                        borderColor: color.isStaffShirt || color.isAdminCoat ? '#ef4444' : color.trim,
                      }}
                    >
                      {color.isStaffShirt || color.isAdminCoat ? (
                        stationLogoUrl ? (
                          <img
                            src={stationLogoUrl}
                            alt=""
                            className="h-7 w-7 rounded-sm border border-red-500/80 object-contain"
                            style={{backgroundColor: color.isAdminCoat ? '#ffffff' : '#09090b'}}
                            title={color.isAdminCoat ? 'Jas putih admin & logo merah' : 'Kaos hitam atmin & logo merah'}
                          />
                        ) : (
                          <span
                            className="h-4 w-4 rounded-sm bg-red-500"
                            title={color.isAdminCoat ? 'Jas putih admin & logo merah' : 'Kaos hitam atmin & logo merah'}
                          />
                        )
                      ) : (
                        selectedProfile.displayName.slice(0, 1).toUpperCase()
                      )}
                      {isOnline && (
                        <span
                          className="absolute right-0 bottom-0 h-3 w-3 rounded-full border-2 bg-emerald-400"
                          style={{borderColor: theme.surface}}
                          title="Online sekarang"
                        />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="truncate text-sm font-bold">{selectedProfile.displayName}</span>
                        <span
                          className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-bold"
                          style={{backgroundColor: badge.bg, color: badge.text, border: `1px solid ${badge.border}`}}
                        >
                          {selectedProfile.role !== 'user' && <ShieldCheck className="h-2.5 w-2.5" />}
                          {getRoleLabel(selectedProfile.role)}
                        </span>
                        {selectedProfile.isBlocked && (isAtmin || isOwnSelected) && (
                          <span
                            className="inline-flex items-center gap-0.5 rounded px-1.5 py-0.5 text-[10px] font-bold"
                            style={{backgroundColor: 'rgba(239,68,68,0.16)', color: '#f87171', border: '1px solid #ef4444'}}
                          >
                            <Ban className="h-2.5 w-2.5" />
                            Diblokir
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px]" style={{color: theme.muted}}>
                        <span>{isOnline ? 'Online' : 'Offline'}</span>
                        <span>·</span>
                        <span>Dialek: {selectedProfile.dialect || 'Belum diatur'}</span>
                      </div>
                    </div>
                  </div>

                  {/* Stats */}
                  <div className="grid grid-cols-2 gap-2.5 text-center">
                    <div className="rounded p-2.5" style={{backgroundColor: theme.surface}}>
                      <div className="text-[11px]" style={{color: theme.muted}}>Poin Terverifikasi</div>
                      <div className="mt-0.5 flex items-center justify-center gap-1 font-mono text-lg font-bold" style={{color: theme.accent}}>
                        <Award className="h-4 w-4" />
                        {selectedProfile.approvedPoints.toLocaleString('id-ID')}
                      </div>
                    </div>
                    <div className="rounded p-2.5" style={{backgroundColor: theme.surface}}>
                      <div className="text-[11px]" style={{color: theme.muted}}>Terjemahan Diterima</div>
                      <div className="mt-0.5 font-mono text-lg font-bold">
                        {selectedProfile.approvedCount.toLocaleString('id-ID')}
                      </div>
                    </div>
                  </div>

                  {/* Public TranslateWiki ID info & Online Chat action (non-owner view) */}
                  {!isOwnSelected && (
                    <div className="space-y-2">
                      <div
                        className="flex items-center justify-between rounded px-3 py-2.5 text-xs"
                        style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
                      >
                        <span className="inline-flex items-center gap-1.5" style={{color: theme.muted}}>
                          <Globe className="h-3.5 w-3.5" />
                          ID translatewiki.net
                        </span>
                        <span className="font-mono font-semibold">
                          {selectedProfile.translatewikiId || 'Belum diisi'}
                        </span>
                      </div>
                      {!inspectOnly && onStartChat && currentUser && (() => {
                        const targetOnline = onlineSet.has(selectedProfile.uid);
                        const isTargetStaff = selectedProfile.role === 'atmin' || selectedProfile.role === 'admin';
                        const isSelfStaff = currentUser.role === 'atmin' || currentUser.role === 'admin';
                        const canChatNow = targetOnline || (isSelfStaff && !isTargetStaff);
                        const label = !canChatNow
                          ? isTargetStaff
                            ? 'Admin/Atmin sedang offline (chat nonaktif)'
                            : 'Pengguna sedang offline'
                          : isTargetStaff
                            ? `Chat ke ${getRoleLabel(selectedProfile.role)} (Online)`
                            : 'Chat Sementara (Online)';
                        return (
                          <button
                            type="button"
                            disabled={!canChatNow}
                            onClick={() => {
                              onStartChat({
                                uid: selectedProfile.uid,
                                displayName: selectedProfile.displayName,
                                role: selectedProfile.role,
                              });
                            }}
                            className="pixel-btn inline-flex w-full items-center justify-center gap-1.5 py-2 text-xs font-bold disabled:opacity-45"
                            style={{backgroundColor: theme.accent, color: theme.accentInk}}
                          >
                            <MessageSquare className="h-3.5 w-3.5" />
                            {label}
                          </button>
                        );
                      })()}
                    </div>
                  )}

                  {/* Atmin-only Role Switch & Block User Control */}
                  {isAtmin && !isTargetAtmin && !isOwnSelected && (
                    <div className="space-y-2">
                      <div
                        className="flex items-center justify-between gap-3 rounded p-3"
                        style={{backgroundColor: theme.surface, border: '1px solid #dc2626'}}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold" style={{color: '#fca5a5'}}>
                            Akses Admin Pemeriksa (Atmin Control)
                          </div>
                          <div className="text-[11px]" style={{color: theme.muted}}>
                            Admin memakai jas putih logo merah & memeriksa terjemahan.
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={async () => {
                            setSaving(true);
                            try {
                              await onToggleUserRole(selectedProfile, targetAdmin ? 'user' : 'admin');
                            } finally {
                              setSaving(false);
                            }
                          }}
                          className={`relative h-7 w-12 shrink-0 rounded-full transition-colors disabled:opacity-50 ${
                            targetAdmin ? 'bg-red-600' : 'bg-slate-600'
                          }`}
                          aria-label="Ubah status Admin"
                        >
                          <span
                            className={`absolute top-1 left-1 h-5 w-5 rounded-full bg-white transition-transform ${
                              targetAdmin ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>

                      {onToggleUserBlock && (
                        <div
                          className="space-y-2 rounded p-3"
                          style={{
                            backgroundColor: selectedProfile.isBlocked ? 'rgba(239,68,68,0.08)' : theme.surface,
                            border: `1px solid ${selectedProfile.isBlocked ? '#ef4444' : theme.border}`,
                          }}
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 text-xs font-semibold" style={{color: selectedProfile.isBlocked ? '#f87171' : theme.text}}>
                                <Ban className="h-3.5 w-3.5 shrink-0" />
                                {selectedProfile.isBlocked ? 'Akun Diblokir (Mode Inspect)' : 'Blokir Pengguna'}
                              </div>
                              <div className="text-[11px]" style={{color: theme.muted}}>
                                {selectedProfile.isBlocked
                                  ? 'Pengguna tetap login namun hanya dapat melihat Leaderboard, pengguna online & aktivitas NPC.'
                                  : 'Batasi pengguna menjadi mode inspect saja (hanya Leaderboard & pengguna online).'}
                              </div>
                            </div>
                            {confirmBlockUid !== selectedProfile.uid && (
                              <button
                                type="button"
                                disabled={saving}
                                onClick={() => setConfirmBlockUid(selectedProfile.uid)}
                                className="shrink-0 rounded px-3 py-1.5 text-xs font-bold disabled:opacity-50"
                                style={{
                                  backgroundColor: selectedProfile.isBlocked ? theme.accent : '#b91c1c',
                                  color: selectedProfile.isBlocked ? theme.accentInk : '#fff',
                                }}
                              >
                                {selectedProfile.isBlocked ? 'Buka Blokir' : 'Blokir'}
                              </button>
                            )}
                          </div>
                          {confirmBlockUid === selectedProfile.uid && (
                            <div className="flex items-center justify-between gap-2 rounded p-2 text-[11px]" style={{backgroundColor: theme.panel}}>
                              <span>
                                {selectedProfile.isBlocked
                                  ? `Buka blokir ${selectedProfile.displayName}?`
                                  : `Yakin blokir ${selectedProfile.displayName}?`}
                              </span>
                              <div className="flex shrink-0 items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={() => setConfirmBlockUid(null)}
                                  className="rounded px-2 py-1"
                                  style={{backgroundColor: theme.surface, color: theme.muted}}
                                >
                                  Batal
                                </button>
                                <button
                                  type="button"
                                  disabled={saving}
                                  onClick={async () => {
                                    setSaving(true);
                                    try {
                                      await onToggleUserBlock(selectedProfile, !selectedProfile.isBlocked);
                                      setConfirmBlockUid(null);
                                    } finally {
                                      setSaving(false);
                                    }
                                  }}
                                  className="rounded px-2.5 py-1 font-bold text-white disabled:opacity-50"
                                  style={{backgroundColor: selectedProfile.isBlocked ? '#059669' : '#dc2626'}}
                                >
                                  Ya, {selectedProfile.isBlocked ? 'Buka' : 'Blokir'}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Owner Editable Profile (hidden when blocked in inspect-only mode) */}
                  {isOwnSelected && inspectOnly && (
                    <div
                      className="rounded p-3 text-xs leading-relaxed"
                      style={{
                        backgroundColor: 'rgba(239,68,68,0.1)',
                        color: '#fca5a5',
                        border: '1px solid rgba(239,68,68,0.4)',
                      }}
                    >
                      Akunmu sedang dalam mode <strong>inspect</strong> (dibatasi oleh Atmin). Perubahan profil dan kode referal dinonaktifkan sementara.
                    </div>
                  )}
                  {isOwnSelected && !inspectOnly && (
                    <div className="space-y-3 border-t pt-3" style={{borderColor: theme.border}}>
                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold" style={{color: theme.accent}}>
                          ID Akun translatewiki.net (wajib untuk kirim ke wiki)
                        </label>
                        <input
                          type="text"
                          value={twIdDraft}
                          maxLength={80}
                          onChange={(e) => setTwIdDraft(e.target.value)}
                          placeholder="Contoh: NamaPenggunaWiki"
                          className="w-full rounded px-3 py-2 text-xs outline-none"
                          style={{
                            backgroundColor: theme.surface,
                            color: theme.text,
                            border: `1px solid ${theme.border}`,
                          }}
                        />
                        <p className="text-[11px]" style={{color: theme.muted}}>
                          Jika kosong, terjemahanmu hanya dapat disimpan sebagai draf lokal & tinjauan admin.
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <label className="block text-xs font-semibold" style={{color: theme.accent}}>
                          Dialek Bugis yang Digunakan
                        </label>
                        <div className="flex gap-2">
                          <select
                            value={BUGIS_DIALECTS.includes(dialectDraft as (typeof BUGIS_DIALECTS)[number]) ? dialectDraft : ''}
                            onChange={(e) => {
                              if (e.target.value) setDialectDraft(e.target.value);
                            }}
                            className="rounded px-2.5 py-2 text-xs outline-none"
                            style={{
                              backgroundColor: theme.surface,
                              color: theme.text,
                              border: `1px solid ${theme.border}`,
                            }}
                          >
                            <option value="">Pilih dialek...</option>
                            {BUGIS_DIALECTS.map((d) => (
                              <option key={d} value={d}>
                                {d}
                              </option>
                            ))}
                          </select>
                          <input
                            type="text"
                            value={dialectDraft}
                            maxLength={60}
                            onChange={(e) => setDialectDraft(e.target.value)}
                            placeholder="Atau ketik dialek..."
                            className="min-w-0 flex-1 rounded px-3 py-2 text-xs outline-none"
                            style={{
                              backgroundColor: theme.surface,
                              color: theme.text,
                              border: `1px solid ${theme.border}`,
                            }}
                          />
                        </div>
                      </div>

                      <button
                        type="button"
                        disabled={saving}
                        onClick={async () => {
                          setSaving(true);
                          try {
                            await onUpdateOwnProfile({
                              dialect: dialectDraft.trim(),
                              translatewikiId: twIdDraft.trim(),
                            });
                          } finally {
                            setSaving(false);
                          }
                        }}
                        className="pixel-btn inline-flex w-full items-center justify-center gap-1.5 py-2 text-xs font-semibold disabled:opacity-50"
                        style={{backgroundColor: theme.accent, color: theme.accentInk}}
                      >
                        <Check className="h-3.5 w-3.5" />
                        Simpan Profil
                      </button>

                      {/* Static Referral Code Card */}
                      <div
                        className="space-y-2.5 rounded p-3"
                        style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
                      >
                        <div className="flex items-center gap-1.5 text-xs font-semibold" style={{color: theme.accent}}>
                          <Gift className="h-3.5 w-3.5" />
                          Kode Referal Statis Kamu
                        </div>
                        <div className="flex items-center justify-between gap-2 rounded px-3 py-2" style={{backgroundColor: theme.bg}}>
                          <span className="font-mono text-sm font-bold tracking-wider">{refCode}</span>
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard?.writeText(refCode);
                              onNotify(`Kode referal ${refCode} disalin.`);
                            }}
                            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold hover:opacity-85"
                            style={{backgroundColor: theme.surface, color: theme.accent}}
                          >
                            <Copy className="h-3 w-3" />
                            Salin
                          </button>
                        </div>
                        <p className="text-[11px]" style={{color: theme.muted}}>
                          Bagikan kode ini ke teman baru. Kamu dapat +{REFERRAL_BONUS_POINTS} poin setelah mereka menyelesaikan {REFERRAL_TARGET_TRANSLATIONS} terjemahan yang diterima admin.
                        </p>

                        {selectedProfile.referredByCode ? (
                          <div className="rounded px-2.5 py-1.5 text-[11px]" style={{backgroundColor: theme.bg, color: '#34d399'}}>
                            Referal aktif: <span className="font-mono font-bold">{selectedProfile.referredByCode}</span>
                            {selectedProfile.referralRewarded
                              ? ' (bonus +11 poin sudah diberikan)'
                              : ` (${Math.min(selectedProfile.approvedCount, REFERRAL_TARGET_TRANSLATIONS)}/${REFERRAL_TARGET_TRANSLATIONS} terjemahan)`}
                          </div>
                        ) : (
                          <div className="flex gap-2 pt-1">
                            <input
                              type="text"
                              value={refInput}
                              maxLength={20}
                              onChange={(e) => setRefInput(e.target.value.toUpperCase())}
                              placeholder="Masukkan kode referal teman..."
                              className="min-w-0 flex-1 rounded px-2.5 py-1.5 font-mono text-xs uppercase outline-none"
                              style={{
                                backgroundColor: theme.bg,
                                color: theme.text,
                                border: `1px solid ${theme.border}`,
                              }}
                            />
                            <button
                              type="button"
                              disabled={saving || !refInput.trim()}
                              onClick={async () => {
                                setSaving(true);
                                try {
                                  await onApplyReferralCode(refInput.trim());
                                  setRefInput('');
                                } finally {
                                  setSaving(false);
                                }
                              }}
                              className="pixel-btn shrink-0 px-3 py-1.5 text-xs font-semibold disabled:opacity-50"
                              style={{backgroundColor: theme.accent, color: theme.accentInk}}
                            >
                              Pakai
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()
          ) : (
            <div className="space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 opacity-50" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama, dialek, atau role..."
                  className="w-full rounded py-2 pr-3 pl-8 text-xs outline-none"
                  style={{
                    backgroundColor: theme.surface,
                    color: theme.text,
                    border: `1px solid ${theme.border}`,
                  }}
                />
              </div>

              {filteredUsers.length === 0 ? (
                <div className="py-10 text-center text-xs" style={{color: theme.muted}}>
                  Belum ada pengguna ditemukan.
                </div>
              ) : (
                <div className="divide-y rounded" style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}>
                  {filteredUsers.map((u) => {
                    const col = getUniqueUserColor(u.uid, u.role);
                    const badge = roleBadgeColor(u.role);
                    const online = onlineSet.has(u.uid);
                    return (
                      <div
                        key={u.uid}
                        className="flex w-full items-center justify-between gap-2 px-3 py-2.5"
                        style={{borderColor: theme.border}}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectUid(u.uid)}
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left transition-opacity hover:opacity-90"
                        >
                          <div
                            className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-bold text-white"
                            style={{
                              backgroundColor: col.suit,
                              borderColor: col.isStaffShirt || col.isAdminCoat ? '#ef4444' : col.trim,
                            }}
                          >
                            {col.isStaffShirt || col.isAdminCoat ? (
                              stationLogoUrl ? (
                                <img
                                  src={stationLogoUrl}
                                  alt=""
                                  className="h-5 w-5 rounded-sm border border-red-500/80 object-contain"
                                  style={{backgroundColor: col.isAdminCoat ? '#ffffff' : '#09090b'}}
                                />
                              ) : (
                                <span className="h-2.5 w-2.5 rounded-sm bg-red-500" />
                              )
                            ) : (
                              u.displayName.slice(0, 1).toUpperCase()
                            )}
                            {online && (
                              <span
                                className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border bg-emerald-400"
                                style={{borderColor: theme.surface}}
                              />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="truncate text-xs font-semibold">{u.displayName}</span>
                              {u.role !== 'user' && (
                                <span
                                  className="shrink-0 rounded px-1 py-0.5 text-[9px] font-bold"
                                  style={{backgroundColor: badge.bg, color: badge.text, border: `1px solid ${badge.border}`}}
                                >
                                  {getRoleLabel(u.role)}
                                </span>
                              )}
                              {u.isBlocked && (isAtmin || currentUser?.uid === u.uid) && (
                                <span
                                  className="shrink-0 rounded px-1 py-0.5 text-[9px] font-bold"
                                  style={{backgroundColor: 'rgba(239,68,68,0.16)', color: '#f87171', border: '1px solid #ef4444'}}
                                >
                                  Diblokir
                                </span>
                              )}
                            </div>
                            <div className="truncate text-[11px]" style={{color: theme.muted}}>
                              {online ? 'Online' : 'Offline'} · {u.dialect || 'Dialek belum diatur'}
                            </div>
                          </div>
                        </button>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="font-mono text-xs font-semibold" style={{color: theme.accent}}>
                            {u.approvedPoints.toLocaleString('id-ID')}
                          </span>
                          <button
                            type="button"
                            onClick={() => onSelectUid(u.uid)}
                            className="flex h-7 w-7 items-center justify-center rounded transition-opacity hover:opacity-85"
                            style={{backgroundColor: theme.panel, color: theme.muted, border: `1px solid ${theme.border}`}}
                            title={`Buka profil ${u.displayName}`}
                            aria-label={`Buka profil ${u.displayName}`}
                          >
                            <UserIcon className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
