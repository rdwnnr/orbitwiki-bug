import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  Clock,
  LogIn,
  MessageSquare,
  Send,
  ShieldCheck,
  Trash2,
  User as UserIcon,
  X,
} from 'lucide-react';
import type {ChatMessage, ChatThread, PresenceEntry, ThemeConfig, UserProfile, UserRole} from '../types';
import {getRoleLabel, getUniqueUserColor, isPresenceOnline, isUserDocOnline} from '../utils/userUtils';

export function buildChatThreadId(uidA: string, uidB: string): string {
  return uidA < uidB ? `${uidA}__${uidB}` : `${uidB}__${uidA}`;
}

export function getSortedParticipants(
  uidA: string,
  nameA: string,
  roleA: UserRole,
  uidB: string,
  nameB: string,
  roleB: UserRole,
): {
  threadId: string;
  participants: [string, string];
  participantA: string;
  participantB: string;
  participantAName: string;
  participantBName: string;
  participantARole: UserRole;
  participantBRole: UserRole;
  isTemporary: boolean;
} {
  const isALess = uidA < uidB;
  const participantA = isALess ? uidA : uidB;
  const participantB = isALess ? uidB : uidA;
  const participantAName = (isALess ? nameA : nameB).slice(0, 80) || 'Kontributor';
  const participantBName = (isALess ? nameB : nameA).slice(0, 80) || 'Kontributor';
  const participantARole = isALess ? roleA : roleB;
  const participantBRole = isALess ? roleB : roleA;
  const isTemporary = participantARole === 'user' && participantBRole === 'user';
  return {
    threadId: `${participantA}__${participantB}`,
    participants: [participantA, participantB],
    participantA,
    participantB,
    participantAName,
    participantBName,
    participantARole,
    participantBRole,
    isTemporary,
  };
}

function getPeerFromThread(thread: ChatThread, myUid: string) {
  const isA = thread.participantA === myUid;
  return {
    uid: isA ? thread.participantB : thread.participantA,
    displayName: isA ? thread.participantBName : thread.participantAName,
    role: isA ? thread.participantBRole : thread.participantARole,
  };
}

function formatTime(ms: number): string {
  if (!ms) return '';
  try {
    return new Date(ms).toLocaleTimeString('id-ID', {hour: '2-digit', minute: '2-digit'});
  } catch {
    return '';
  }
}

interface ChatDrawerProps {
  open: boolean;
  theme: ThemeConfig;
  currentUser: UserProfile | null;
  isSignedIn: boolean;
  isReviewer: boolean;
  onlineUsers: PresenceEntry[];
  users?: UserProfile[];
  stationLogoUrl?: string;
  threads: ChatThread[];
  selectedThreadId: string | null;
  pendingPeer: {uid: string; displayName: string; role: UserRole} | null;
  messages: ChatMessage[];
  messagesLoading: boolean;
  lastReadByThread: Record<string, number>;
  sending: boolean;
  onClose: () => void;
  onRequestLogin: () => void;
  onSelectThread: (threadId: string | null) => void;
  onStartChatWithPeer: (peer: {uid: string; displayName: string; role: UserRole}) => void;
  onSendMessage: (text: string) => Promise<boolean>;
  onDeleteTempThread: (threadId: string) => Promise<void>;
  onOpenUserProfile: (uid: string) => void;
}

export const ChatDrawer: React.FC<ChatDrawerProps> = ({
  open,
  theme,
  currentUser,
  isSignedIn,
  isReviewer,
  onlineUsers,
  users = [],
  stationLogoUrl,
  threads,
  selectedThreadId,
  pendingPeer,
  messages,
  messagesLoading,
  lastReadByThread,
  sending,
  onClose,
  onRequestLogin,
  onSelectThread,
  onStartChatWithPeer,
  onSendMessage,
  onDeleteTempThread,
  onOpenUserProfile,
}) => {
  const [draft, setDraft] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [onlineTick, setOnlineTick] = useState(0);
  const endRef = useRef<HTMLDivElement | null>(null);

  const myUid = currentUser?.uid || '';

  // Re-evaluate central DB lastSeenAt heartbeat TTL every 15s while chat drawer is open
  useEffect(() => {
    if (!open) return;
    const id = window.setInterval(() => setOnlineTick((n) => n + 1), 15_000);
    return () => window.clearInterval(id);
  }, [open]);

  // Consistent realtime online map driven by central /users DB (`isOnline` + `lastSeenAt`)
  const freshOnlineMap = useMemo(() => {
    const now = Date.now();
    const presenceByUid = new Map<string, PresenceEntry>();
    onlineUsers.forEach((p) => presenceByUid.set(p.uid, p));

    const map = new Map<string, PresenceEntry>();
    const knownUids = new Set<string>();

    users.forEach((u) => {
      if (!u || !u.uid) return;
      knownUids.add(u.uid);
      if (!isUserDocOnline(u, now)) return;
      const p = presenceByUid.get(u.uid);
      const pal = getUniqueUserColor(u.uid, u.role);
      map.set(u.uid, {
        uid: u.uid,
        displayName: u.displayName || p?.displayName || 'Kontributor',
        role: u.role,
        dialect: u.dialect || p?.dialect || '',
        suitColor: pal.suit,
        x: p?.x ?? 240,
        y: p?.y ?? 147,
        dir: p?.dir ?? 'down',
        moving: Boolean(p?.moving),
        updatedAtMs: u.lastSeenAtMs || p?.updatedAtMs || now,
      });
    });

    // Fallback only for fresh /presence docs whose /users entry hasn't arrived yet
    onlineUsers.forEach((p) => {
      if (!knownUids.has(p.uid) && isPresenceOnline(p, now)) {
        map.set(p.uid, p);
      }
    });
    return map;
  }, [users, onlineUsers, onlineTick]);

  const onlineStaff = useMemo(
    () =>
      Array.from(freshOnlineMap.values())
        .filter((p) => p.uid !== myUid && (p.role === 'atmin' || p.role === 'admin'))
        .sort((a, b) => (a.role === b.role ? a.displayName.localeCompare(b.displayName) : a.role === 'atmin' ? -1 : 1)),
    [freshOnlineMap, myUid],
  );

  const onlinePeers = useMemo(
    () =>
      Array.from(freshOnlineMap.values())
        .filter((p) => p.uid !== myUid && p.role === 'user')
        .sort((a, b) => a.displayName.localeCompare(b.displayName)),
    [freshOnlineMap, myUid],
  );

  const activeThread = useMemo(
    () => (selectedThreadId ? threads.find((t) => t.threadId === selectedThreadId) || null : null),
    [selectedThreadId, threads],
  );

  const activePeer = useMemo(() => {
    if (activeThread && myUid) return getPeerFromThread(activeThread, myUid);
    if (pendingPeer) return pendingPeer;
    return null;
  }, [activeThread, pendingPeer, myUid]);

  const isActivePeerOnline = activePeer ? freshOnlineMap.has(activePeer.uid) : false;
  const isActiveThreadTemp = useMemo(() => {
    if (activeThread) return activeThread.isTemporary;
    if (activePeer && currentUser) {
      return currentUser.role === 'user' && activePeer.role === 'user';
    }
    return false;
  }, [activeThread, activePeer, currentUser]);

  // Strict send gate matching user specification
  const sendDisabledReason = useMemo(() => {
    if (!isSignedIn || !currentUser) return 'Masuk Google untuk mengirim pesan.';
    if (currentUser.isBlocked && !isReviewer) {
      return 'Akunmu dibatasi (mode inspect) sehingga tidak dapat mengirim pesan.';
    }
    if (!activePeer) return 'Pilih pengguna atau admin untuk memulai obrolan.';
    if (!isActivePeerOnline) {
      if (!isActiveThreadTemp && isReviewer) {
        return null; // Admins/atmins can reply to persistent support threads
      }
      if (activePeer.role === 'atmin' || activePeer.role === 'admin') {
        return `${getRoleLabel(activePeer.role)} sedang offline. Chat ke admin hanya bisa dikirim saat online.`;
      }
      return 'Pengguna ini sedang offline. Chat sementara otomatis hilang saat keduanya offline.';
    }
    return null;
  }, [isSignedIn, currentUser, activePeer, isActivePeerOnline, isActiveThreadTemp, isReviewer]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  useEffect(() => {
    if (open && activePeer) {
      endRef.current?.scrollIntoView({behavior: 'smooth'});
    }
  }, [open, activePeer?.uid, messages.length]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean || sendDisabledReason || sending) return;
    const ok = await onSendMessage(clean);
    if (ok) setDraft('');
  };

  const handleDeleteCurrentTemp = async () => {
    if (!activeThread || !activeThread.isTemporary || deleting) return;
    setDeleting(true);
    try {
      await onDeleteTempThread(activeThread.threadId);
    } finally {
      setDeleting(false);
    }
  };

  const inConversation = Boolean(activePeer);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/55"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col shadow-2xl"
        style={{
          backgroundColor: theme.panel,
          color: theme.text,
          borderLeft: `2px solid ${theme.border}`,
        }}
        aria-label="Obrolan Langsung"
      >
        {/* Drawer Header */}
        <header
          className="flex shrink-0 items-center justify-between gap-2 px-4 py-3"
          style={{backgroundColor: theme.surface, borderBottom: `1.5px solid ${theme.border}`}}
        >
          <div className="flex min-w-0 items-center gap-2">
            {inConversation && (
              <button
                type="button"
                onClick={() => onSelectThread(null)}
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded transition-opacity hover:opacity-80"
                style={{backgroundColor: theme.panel, color: theme.text, border: `1px solid ${theme.border}`}}
                aria-label="Kembali ke daftar chat"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <MessageSquare className="h-4 w-4 shrink-0" style={{color: theme.accent}} />
            <div className="min-w-0">
              {inConversation && activePeer ? (
                <>
                  <div className="flex items-center gap-1.5">
                    <span className="truncate text-sm font-bold">{activePeer.displayName}</span>
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{backgroundColor: isActivePeerOnline ? '#34d399' : '#64748b'}}
                      title={isActivePeerOnline ? 'Online' : 'Offline'}
                    />
                  </div>
                  <div className="text-[10px]" style={{color: theme.muted}}>
                    {getRoleLabel(activePeer.role)} · {isActivePeerOnline ? 'Online' : 'Offline'}
                    {isActiveThreadTemp ? ' · Sementara' : ''}
                  </div>
                </>
              ) : (
                <>
                  <div className="text-sm font-bold">Obrolan Stasiun</div>
                  <div className="text-[10px]" style={{color: theme.muted}}>
                    {onlineStaff.length} admin online · {onlinePeers.length} user online
                  </div>
                </>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {inConversation && activePeer && (
              <button
                type="button"
                onClick={() => onOpenUserProfile(activePeer.uid)}
                className="flex h-8 w-8 items-center justify-center rounded transition-opacity hover:opacity-80"
                style={{backgroundColor: theme.panel, color: theme.muted, border: `1px solid ${theme.border}`}}
                title="Lihat Profil"
                aria-label="Lihat profil lawan bicara"
              >
                <UserIcon className="h-4 w-4" />
              </button>
            )}
            {inConversation && activeThread?.isTemporary && (
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleDeleteCurrentTemp()}
                className="flex h-8 w-8 items-center justify-center rounded transition-opacity hover:opacity-80 disabled:opacity-50"
                style={{backgroundColor: theme.panel, color: '#f87171', border: `1px solid ${theme.border}`}}
                title="Hapus chat sementara ini"
                aria-label="Hapus chat sementara"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 items-center justify-center rounded transition-opacity hover:opacity-80"
              style={{backgroundColor: theme.panel, color: theme.muted, border: `1px solid ${theme.border}`}}
              aria-label="Tutup obrolan"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Body */}
        {!isSignedIn ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 p-6 text-center">
            <MessageSquare className="h-10 w-10 opacity-60" style={{color: theme.accent}} />
            <div className="space-y-1">
              <p className="text-sm font-bold">Masuk untuk Mengobrol</p>
              <p className="text-xs leading-relaxed" style={{color: theme.muted}}>
                Chat ke atmin/admin hanya terbuka saat mereka online. Chat antar pengguna online bersifat sementara dan otomatis hilang ketika keduanya offline.
              </p>
            </div>
            <button
              type="button"
              onClick={onRequestLogin}
              className="pixel-btn inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold"
              style={{backgroundColor: theme.accent, color: theme.accentInk}}
            >
              <LogIn className="h-3.5 w-3.5" />
              Masuk Google
            </button>
          </div>
        ) : inConversation && activePeer ? (
          <>
            {isActiveThreadTemp && (
              <div
                className="flex shrink-0 items-center gap-2 px-3 py-1.5 text-[11px]"
                style={{
                  backgroundColor: 'rgba(245, 158, 11, 0.12)',
                  color: '#fbbf24',
                  borderBottom: `1px solid ${theme.border}`,
                }}
              >
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span>Chat sementara antar user — otomatis terhapus saat keduanya offline.</span>
              </div>
            )}

            {/* Message Feed */}
            <div className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-3.5">
              {messagesLoading ? (
                <div className="py-8 text-center text-xs" style={{color: theme.muted}}>
                  Memuat pesan...
                </div>
              ) : messages.length === 0 ? (
                <div className="py-10 text-center text-xs" style={{color: theme.muted}}>
                  Belum ada pesan. Sapa {activePeer.displayName} sekarang!
                </div>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.senderId === myUid;
                  const roleColor =
                    msg.senderRole === 'atmin'
                      ? '#ef4444'
                      : msg.senderRole === 'admin'
                        ? theme.accent
                        : theme.muted;
                  return (
                    <div key={msg.messageId} className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}>
                      <div
                        className="max-w-[82%] space-y-0.5 rounded-lg px-3 py-2 text-xs shadow-sm"
                        style={
                          isMine
                            ? {
                                backgroundColor: theme.accent,
                                color: theme.accentInk,
                              }
                            : {
                                backgroundColor: theme.surface,
                                color: theme.text,
                                border: `1px solid ${theme.border}`,
                              }
                        }
                      >
                        {!isMine && (
                          <div className="flex items-center gap-1.5 text-[10px] font-semibold">
                            <span>{msg.senderName}</span>
                            {msg.senderRole !== 'user' && (
                              <span style={{color: roleColor}}>{getRoleLabel(msg.senderRole)}</span>
                            )}
                          </div>
                        )}
                        <p className="whitespace-pre-wrap break-words leading-relaxed">{msg.text}</p>
                        <div className="text-right font-mono text-[9px] opacity-70">
                          {formatTime(msg.createdAtMs)}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <div ref={endRef} />
            </div>

            {/* Composer */}
            <form
              onSubmit={(e) => void handleSubmit(e)}
              className="shrink-0 space-y-1.5 p-3"
              style={{backgroundColor: theme.surface, borderTop: `1.5px solid ${theme.border}`}}
            >
              {sendDisabledReason && (
                <div className="rounded px-2.5 py-1.5 text-[11px]" style={{backgroundColor: theme.panel, color: '#fbbf24'}}>
                  {sendDisabledReason}
                </div>
              )}
              <div className="flex items-end gap-2">
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value.slice(0, 500))}
                  disabled={Boolean(sendDisabledReason) || sending}
                  rows={2}
                  placeholder={sendDisabledReason ? 'Pengiriman nonaktif...' : 'Tulis pesan... (Enter untuk kirim)'}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      void handleSubmit(e);
                    }
                  }}
                  className="min-h-[42px] flex-1 resize-none rounded px-2.5 py-2 text-xs outline-none disabled:opacity-50"
                  style={{
                    backgroundColor: theme.panel,
                    color: theme.text,
                    border: `1px solid ${theme.border}`,
                  }}
                />
                <button
                  type="submit"
                  disabled={Boolean(sendDisabledReason) || sending || !draft.trim()}
                  className="pixel-btn inline-flex h-[42px] items-center justify-center gap-1 px-3 text-xs font-bold disabled:opacity-40"
                  style={{backgroundColor: theme.accent, color: theme.accentInk}}
                  aria-label="Kirim pesan"
                >
                  <Send className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex justify-between font-mono text-[9px]" style={{color: theme.muted}}>
                <span>{isActiveThreadTemp ? 'Sementara (hilang saat keduanya offline)' : 'Chat resmi ke admin/atmin'}</span>
                <span>{draft.length}/500</span>
              </div>
            </form>
          </>
        ) : (
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3.5">
            {/* Section 1: Online Atmin / Admin */}
            <section className="space-y-2">
              <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider" style={{color: theme.muted}}>
                <span className="inline-flex items-center gap-1.5">
                  <ShieldCheck className="h-3.5 w-3.5" style={{color: '#ef4444'}} />
                  Chat ke Atmin / Admin Online
                </span>
                <span className="font-mono">{onlineStaff.length}</span>
              </div>
              {onlineStaff.length === 0 ? (
                <div
                  className="rounded p-3 text-xs leading-relaxed"
                  style={{backgroundColor: theme.surface, color: theme.muted, border: `1px dashed ${theme.border}`}}
                >
                  Tidak ada atmin atau admin yang sedang online. Chat ke admin hanya muncul saat atmin/admin online.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {onlineStaff.map((staff) => {
                    const isAtminStaff = staff.role === 'atmin';
                    return (
                      <div
                        key={staff.uid}
                        className="flex w-full items-center justify-between gap-2 rounded p-2"
                        style={{
                          backgroundColor: theme.surface,
                          border: `1.5px solid #ef4444`,
                        }}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            onStartChatWithPeer({
                              uid: staff.uid,
                              displayName: staff.displayName,
                              role: staff.role,
                            })
                          }
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left transition-opacity hover:opacity-90"
                        >
                          <div
                            className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-full border-2"
                            style={{
                              backgroundColor: isAtminStaff ? '#09090b' : '#f8fafc',
                              borderColor: '#ef4444',
                            }}
                          >
                            {stationLogoUrl ? (
                              <img
                                src={stationLogoUrl}
                                alt=""
                                className="h-5 w-5 rounded-sm border border-red-500/80 object-contain"
                                style={{backgroundColor: isAtminStaff ? '#09090b' : '#ffffff'}}
                              />
                            ) : (
                              <span className="h-3 w-3 rounded-sm bg-red-500" />
                            )}
                            <span
                              className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border bg-emerald-400"
                              style={{borderColor: theme.surface}}
                            />
                          </div>
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold">{staff.displayName}</div>
                            <div className="text-[10px]" style={{color: isAtminStaff ? '#fca5a5' : '#ef4444'}}>
                              {getRoleLabel(staff.role)} · Online
                            </div>
                          </div>
                        </button>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenUserProfile(staff.uid)}
                            className="flex h-7 w-7 items-center justify-center rounded transition-opacity hover:opacity-85"
                            style={{backgroundColor: theme.panel, color: theme.muted, border: `1px solid ${theme.border}`}}
                            title={`Profil ${staff.displayName}`}
                            aria-label={`Lihat profil ${staff.displayName}`}
                          >
                            <UserIcon className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onStartChatWithPeer({
                                uid: staff.uid,
                                displayName: staff.displayName,
                                role: staff.role,
                              })
                            }
                            className="rounded px-2 py-1 font-mono text-[10px] font-bold"
                            style={{backgroundColor: theme.accent, color: theme.accentInk}}
                          >
                            Chat
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Section 2: Online Regular Users (Temporary Chat) */}
            <section className="space-y-2">
              <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider" style={{color: theme.muted}}>
                <span>Pengguna Online (Sementara)</span>
                <span className="font-mono">{onlinePeers.length}</span>
              </div>
              {onlinePeers.length === 0 ? (
                <div
                  className="rounded p-3 text-xs"
                  style={{backgroundColor: theme.surface, color: theme.muted, border: `1px dashed ${theme.border}`}}
                >
                  Belum ada pengguna lain yang sedang online di orbit.
                </div>
              ) : (
                <div className="space-y-1.5">
                  {onlinePeers.map((peer) => {
                    const palette = getUniqueUserColor(peer.uid, peer.role);
                    return (
                      <div
                        key={peer.uid}
                        className="flex w-full items-center justify-between gap-2 rounded p-2"
                        style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            onStartChatWithPeer({
                              uid: peer.uid,
                              displayName: peer.displayName,
                              role: peer.role,
                            })
                          }
                          className="flex min-w-0 flex-1 items-center gap-2.5 text-left transition-opacity hover:opacity-90"
                        >
                          <span
                            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[10px] font-bold text-white"
                            style={{backgroundColor: peer.suitColor || palette.suit}}
                          >
                            {peer.displayName.slice(0, 1).toUpperCase()}
                          </span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-xs font-semibold">{peer.displayName}</span>
                              <span className="h-2 w-2 shrink-0 rounded-full" style={{backgroundColor: '#34d399'}} />
                            </div>
                            <div className="truncate text-[10px]" style={{color: theme.muted}}>
                              {peer.dialect ? `Dialek ${peer.dialect} · ` : ''}Chat sementara
                            </div>
                          </div>
                        </button>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onOpenUserProfile(peer.uid)}
                            className="flex h-7 w-7 items-center justify-center rounded transition-opacity hover:opacity-85"
                            style={{backgroundColor: theme.panel, color: theme.muted, border: `1px solid ${theme.border}`}}
                            title={`Profil ${peer.displayName}`}
                            aria-label={`Lihat profil ${peer.displayName}`}
                          >
                            <UserIcon className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              onStartChatWithPeer({
                                uid: peer.uid,
                                displayName: peer.displayName,
                                role: peer.role,
                              })
                            }
                            className="rounded px-2 py-1 font-mono text-[10px] font-semibold"
                            style={{backgroundColor: theme.panel, color: theme.accent, border: `1px solid ${theme.border}`}}
                          >
                            Chat
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <p className="text-[10px] leading-relaxed" style={{color: theme.muted}}>
                Chat antar user bersifat sementara: jika salah satu atau keduanya offline, riwayat obrolan otomatis terhapus begitu keduanya tidak online.
              </p>
            </section>

            {/* Section 3: Active Threads */}
            {threads.length > 0 && (
              <section className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider" style={{color: theme.muted}}>
                  Riwayat Obrolan Aktif
                </div>
                <div className="space-y-1.5">
                  {threads.map((t) => {
                    const peer = getPeerFromThread(t, myUid);
                    const peerOnline = freshOnlineMap.has(peer.uid);
                    const lastRead = lastReadByThread[t.threadId] || 0;
                    const isUnread = t.lastSenderId && t.lastSenderId !== myUid && t.updatedAtMs > lastRead;
                    return (
                      <div
                        key={t.threadId}
                        className="flex w-full items-center justify-between gap-2 rounded p-2.5"
                        style={{
                          backgroundColor: theme.surface,
                          border: `1px solid ${isUnread ? theme.accent : theme.border}`,
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectThread(t.threadId)}
                          className="flex min-w-0 flex-1 items-center justify-between gap-2 text-left transition-opacity hover:opacity-90"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span
                                className="h-2 w-2 shrink-0 rounded-full"
                                style={{backgroundColor: peerOnline ? '#34d399' : '#64748b'}}
                              />
                              <span className="truncate text-xs font-bold">{peer.displayName}</span>
                              {peer.role !== 'user' && (
                                <span
                                  className="shrink-0 font-mono text-[9px] font-bold"
                                  style={{color: peer.role === 'atmin' ? '#ef4444' : theme.accent}}
                                >
                                  {getRoleLabel(peer.role)}
                                </span>
                              )}
                              {t.isTemporary && (
                                <span className="shrink-0 font-mono text-[9px]" style={{color: '#fbbf24'}}>
                                  · Sementara
                                </span>
                              )}
                            </div>
                            <div className="truncate text-[11px]" style={{color: theme.muted}}>
                              {t.lastMessage || 'Belum ada pesan'}
                            </div>
                          </div>
                          <div className="flex shrink-0 flex-col items-end gap-1">
                            <span className="font-mono text-[9px]" style={{color: theme.muted}}>
                              {formatTime(t.updatedAtMs)}
                            </span>
                            {isUnread && (
                              <span className="h-2.5 w-2.5 rounded-full" style={{backgroundColor: theme.accent}} />
                            )}
                          </div>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenUserProfile(peer.uid)}
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded transition-opacity hover:opacity-85"
                          style={{backgroundColor: theme.panel, color: theme.muted, border: `1px solid ${theme.border}`}}
                          title={`Profil ${peer.displayName}`}
                          aria-label={`Lihat profil ${peer.displayName}`}
                        >
                          <UserIcon className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}
          </div>
        )}
      </aside>
    </div>
  );
};
