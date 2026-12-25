import React, {useEffect, useMemo, useState} from 'react';
import {
  Ban,
  ClipboardList,
  LogIn,
  Pin,
  PinOff,
  Plus,
  Search,
  Send,
  Trash2,
  Trophy,
  User as UserIcon,
  X,
} from 'lucide-react';
import type {MadingCategory, MadingPost, ThemeConfig} from '../types';

interface MadingModalProps {
  open: boolean;
  theme: ThemeConfig;
  posts: MadingPost[];
  loading: boolean;
  currentUid?: string;
  isAtmin: boolean;
  isSignedIn: boolean;
  inspectOnly: boolean;
  onCreatePost: (payload: {title: string; body: string; category: MadingCategory}) => Promise<boolean>;
  onDeletePost: (postId: string) => Promise<void>;
  onTogglePin: (postId: string, nextPinned: boolean) => Promise<void>;
  onOpenUserProfile: (uid: string) => void;
  onOpenLeaderboard: () => void;
  onSignIn: () => void;
  onClose: () => void;
}

const CATEGORY_META: Record<MadingCategory, {label: string; color: string; bg: string}> = {
  topik: {label: 'Topik', color: '#fbbf24', bg: 'rgba(251,191,36,0.14)'},
  diskusi: {label: 'Diskusi', color: '#38bdf8', bg: 'rgba(56,189,248,0.14)'},
  saran: {label: 'Saran', color: '#34d399', bg: 'rgba(52,211,153,0.14)'},
  info: {label: 'Info', color: '#c084fc', bg: 'rgba(192,132,252,0.14)'},
};

const CATEGORY_OPTIONS: MadingCategory[] = ['topik', 'diskusi', 'saran', 'info'];

function formatRelativeTime(createdAtMs: number): string {
  if (!createdAtMs) return 'Baru saja';
  const diffSec = Math.max(0, Math.floor((Date.now() - createdAtMs) / 1000));
  if (diffSec < 60) return 'Baru saja';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour} jam lalu`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay} hari lalu`;
  return new Date(createdAtMs).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export const MadingModal: React.FC<MadingModalProps> = ({
  open,
  theme,
  posts,
  loading,
  currentUid,
  isAtmin,
  isSignedIn,
  inspectOnly,
  onCreatePost,
  onDeletePost,
  onTogglePin,
  onOpenUserProfile,
  onOpenLeaderboard,
  onSignIn,
  onClose,
}) => {
  const [composerOpen, setComposerOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [category, setCategory] = useState<MadingCategory>('topik');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [filterCategory, setFilterCategory] = useState<'all' | MadingCategory>('all');
  const [search, setSearch] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyPostId, setBusyPostId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const filteredPosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = posts.filter((post) => {
      if (filterCategory !== 'all' && post.category !== filterCategory) return false;
      if (!q) return true;
      return (
        post.title.toLowerCase().includes(q) ||
        post.body.toLowerCase().includes(q) ||
        post.authorName.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
      return b.createdAtMs - a.createdAtMs;
    });
  }, [posts, filterCategory, search]);

  if (!open) return null;

  const headingFont = theme.fontMode === 'pixel_clean' ? 'font-pixel' : 'font-sans font-bold';
  const canPost = isSignedIn && !inspectOnly;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    const cleanBody = body.trim();
    if (!cleanTitle) {
      setFormError('Judul topik wajib diisi.');
      return;
    }
    if (!cleanBody) {
      setFormError('Isi topik singkat wajib diisi.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    const ok = await onCreatePost({title: cleanTitle, body: cleanBody, category});
    setSubmitting(false);
    if (ok) {
      setTitle('');
      setBody('');
      setCategory('topik');
      setComposerOpen(false);
    }
  };

  const handleDelete = async (postId: string) => {
    setBusyPostId(postId);
    try {
      await onDeletePost(postId);
      setConfirmDeleteId(null);
    } finally {
      setBusyPostId(null);
    }
  };

  const handlePin = async (post: MadingPost) => {
    setBusyPostId(post.postId);
    try {
      await onTogglePin(post.postId, !post.pinned);
    } finally {
      setBusyPostId(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{backgroundColor: 'rgba(6, 10, 20, 0.74)', backdropFilter: 'blur(3px)'}}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Papan Mading Ruang Orbit"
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
          <div className="flex min-w-0 items-center gap-2">
            <ClipboardList className="h-4 w-4 shrink-0" style={{color: theme.accent}} />
            <div className="min-w-0">
              <h2 className={`${headingFont} truncate text-sm`} style={{color: theme.accent}}>
                Mading Orbit
              </h2>
              <p className="truncate text-[10px]" style={{color: theme.muted}}>
                {posts.length.toLocaleString('id-ID')} topik singkat dari penghuni stasiun
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="inline-flex h-8 items-center gap-1 rounded px-2.5 text-[11px] font-semibold transition-opacity hover:opacity-85"
              style={{
                backgroundColor: theme.surface,
                color: theme.text,
                border: `1px solid ${theme.border}`,
              }}
              title="Buka papan leaderboard di sebelah mading"
            >
              <Trophy className="h-3.5 w-3.5" style={{color: theme.accent}} />
              <span className="hidden sm:inline">Leaderboard</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded transition-opacity hover:opacity-85"
              style={{backgroundColor: theme.surface, color: theme.text}}
              aria-label="Tutup mading"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Action Strip: New Topic button / status notice */}
        <div
          className="shrink-0 px-4 py-2.5"
          style={{backgroundColor: theme.surface, borderBottom: `1px solid ${theme.border}`}}
        >
          {canPost ? (
            !composerOpen ? (
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px]" style={{color: theme.muted}}>
                  Punya pertanyaan, info, atau ide singkat untuk tim penerjemah?
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setComposerOpen(true);
                    setFormError(null);
                  }}
                  className="pixel-btn inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold"
                  style={{backgroundColor: theme.accent, color: theme.accentInk}}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Buat Topik
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1">
                    {CATEGORY_OPTIONS.map((cat) => {
                      const meta = CATEGORY_META[cat];
                      const active = category === cat;
                      return (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => setCategory(cat)}
                          className="rounded px-2.5 py-1 text-[11px] font-semibold transition-colors"
                          style={{
                            backgroundColor: active ? meta.bg : theme.panel,
                            color: active ? meta.color : theme.muted,
                            border: `1px solid ${active ? meta.color : theme.border}`,
                          }}
                        >
                          {meta.label}
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setComposerOpen(false);
                      setFormError(null);
                    }}
                    className="text-[11px] font-medium hover:underline"
                    style={{color: theme.muted}}
                  >
                    Batal
                  </button>
                </div>

                <div>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    maxLength={80}
                    placeholder="Judul topik singkat..."
                    className="w-full rounded px-3 py-1.5 text-xs outline-none"
                    style={{
                      backgroundColor: theme.panel,
                      color: theme.text,
                      border: `1px solid ${theme.border}`,
                    }}
                  />
                  <div className="mt-0.5 text-right font-mono text-[9px]" style={{color: theme.muted}}>
                    {title.length}/80
                  </div>
                </div>

                <div>
                  <textarea
                    value={body}
                    onChange={(e) => setBody(e.target.value)}
                    maxLength={500}
                    rows={3}
                    placeholder="Tulis isi topik singkatmu di sini..."
                    className="w-full resize-none rounded px-3 py-1.5 text-xs leading-relaxed outline-none"
                    style={{
                      backgroundColor: theme.panel,
                      color: theme.text,
                      border: `1px solid ${theme.border}`,
                    }}
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] text-rose-400">{formError || ''}</span>
                    <span className="font-mono text-[9px]" style={{color: theme.muted}}>
                      {body.length}/500
                    </span>
                  </div>
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="pixel-btn inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[11px] font-bold disabled:opacity-60"
                    style={{backgroundColor: theme.accent, color: theme.accentInk}}
                  >
                    <Send className="h-3.5 w-3.5" />
                    {submitting ? 'Mengirim...' : 'Tempel di Mading'}
                  </button>
                </div>
              </form>
            )
          ) : inspectOnly ? (
            <div className="flex items-center gap-2 text-[11px] text-rose-400">
              <Ban className="h-4 w-4 shrink-0" />
              <span>Mode inspeksi: akunmu sedang diblokir dan hanya dapat membaca mading.</span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px]" style={{color: theme.muted}}>
                Masuk dengan Google untuk menempel topik singkat di papan mading.
              </p>
              <button
                type="button"
                onClick={onSignIn}
                className="pixel-btn inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold"
                style={{backgroundColor: theme.accent, color: theme.accentInk}}
              >
                <LogIn className="h-3.5 w-3.5" />
                Masuk
              </button>
            </div>
          )}
        </div>

        {/* Search & Category Filter */}
        <div
          className="flex shrink-0 flex-wrap items-center gap-2 px-4 py-2"
          style={{borderBottom: `1px solid ${theme.border}`}}
        >
          <div className="relative min-w-[150px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 opacity-50" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari topik atau penulis..."
              className="w-full rounded py-1 pr-3 pl-8 text-[11px] outline-none"
              style={{
                backgroundColor: theme.surface,
                color: theme.text,
                border: `1px solid ${theme.border}`,
              }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-1">
            <button
              type="button"
              onClick={() => setFilterCategory('all')}
              className="rounded px-2 py-1 text-[10px] font-semibold"
              style={{
                backgroundColor: filterCategory === 'all' ? theme.accent : theme.surface,
                color: filterCategory === 'all' ? theme.accentInk : theme.muted,
                border: `1px solid ${filterCategory === 'all' ? theme.accent : theme.border}`,
              }}
            >
              Semua
            </button>
            {CATEGORY_OPTIONS.map((cat) => {
              const meta = CATEGORY_META[cat];
              const active = filterCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setFilterCategory(cat)}
                  className="rounded px-2 py-1 text-[10px] font-semibold"
                  style={{
                    backgroundColor: active ? meta.bg : theme.surface,
                    color: active ? meta.color : theme.muted,
                    border: `1px solid ${active ? meta.color : theme.border}`,
                  }}
                >
                  {meta.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Posts Feed */}
        <div className="studio-scroll flex-1 space-y-2.5 overflow-y-auto px-4 py-3">
          {loading && posts.length === 0 ? (
            <div className="py-10 text-center text-xs" style={{color: theme.muted}}>
              Memuat papan mading ruang Orbit...
            </div>
          ) : filteredPosts.length === 0 ? (
            <div className="py-10 text-center text-xs leading-relaxed" style={{color: theme.muted}}>
              {posts.length === 0
                ? 'Papan mading masih kosong. Jadilah yang pertama menempel topik singkat!'
                : 'Tidak ada topik yang cocok dengan filter atau pencarian.'}
            </div>
          ) : (
            filteredPosts.map((post) => {
              const catMeta = CATEGORY_META[post.category] || CATEGORY_META.topik;
              const isAuthor = Boolean(currentUid && post.authorId === currentUid);
              const canDelete = isAtmin || isAuthor;
              const isConfirming = confirmDeleteId === post.postId;
              const isBusy = busyPostId === post.postId;

              const authorColor =
                post.authorRole === 'atmin'
                  ? '#f87171'
                  : post.authorRole === 'admin'
                    ? theme.isLight
                      ? '#b91c1c'
                      : '#fca5a5'
                    : theme.text;

              return (
                <article
                  key={post.postId}
                  className="rounded p-3 transition-colors"
                  style={{
                    backgroundColor: theme.surface,
                    border: `1px solid ${post.pinned ? theme.accent : theme.border}`,
                    borderLeftWidth: post.pinned ? '3px' : '1px',
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                      {post.pinned && (
                        <Pin className="h-3 w-3 shrink-0" style={{color: theme.accent}} aria-label="Disematkan" />
                      )}
                      <span
                        className="rounded px-1.5 py-0.5 text-[9px] font-bold uppercase"
                        style={{backgroundColor: catMeta.bg, color: catMeta.color}}
                      >
                        {catMeta.label}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenUserProfile(post.authorId)}
                        className="inline-flex min-w-0 items-center gap-1 text-[11px] font-semibold hover:underline"
                        style={{color: authorColor}}
                        title="Lihat profil penulis"
                      >
                        <UserIcon className="h-3 w-3 shrink-0 opacity-75" />
                        <span className="truncate">{post.authorName}</span>
                        {post.authorRole === 'atmin' && (
                          <span className="rounded bg-neutral-950 px-1 text-[9px] font-bold text-rose-400">
                            ATMIN
                          </span>
                        )}
                        {post.authorRole === 'admin' && (
                          <span className="rounded border border-rose-500/40 bg-white px-1 text-[9px] font-bold text-rose-600">
                            ADMIN
                          </span>
                        )}
                      </button>
                    </div>
                    <span className="shrink-0 font-mono text-[9px]" style={{color: theme.muted}}>
                      {formatRelativeTime(post.createdAtMs)}
                    </span>
                  </div>

                  <h3 className="mt-1.5 text-xs font-bold leading-snug" style={{color: theme.text}}>
                    {post.title}
                  </h3>
                  <p
                    className="mt-1 whitespace-pre-wrap break-words text-[11px] leading-relaxed"
                    style={{color: theme.muted}}
                  >
                    {post.body}
                  </p>

                  {(isAtmin || canDelete) && (
                    <div
                      className="mt-2 flex items-center justify-end gap-1.5 pt-2"
                      style={{borderTop: `1px solid ${theme.border}`}}
                    >
                      {isConfirming ? (
                        <>
                          <span className="mr-1 text-[10px] text-rose-400">Hapus topik ini?</span>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDelete(post.postId)}
                            className="rounded bg-rose-600 px-2 py-0.5 text-[10px] font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                          >
                            {isBusy ? '...' : 'Ya, Hapus'}
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(null)}
                            className="rounded px-2 py-0.5 text-[10px] font-medium"
                            style={{backgroundColor: theme.panel, color: theme.muted}}
                          >
                            Batal
                          </button>
                        </>
                      ) : (
                        <>
                          {isAtmin && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handlePin(post)}
                              className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-medium transition-opacity hover:opacity-80 disabled:opacity-50"
                              style={{
                                backgroundColor: theme.panel,
                                color: post.pinned ? theme.accent : theme.muted,
                                border: `1px solid ${theme.border}`,
                              }}
                              title={post.pinned ? 'Lepas sematan' : 'Sematkan topik di atas'}
                            >
                              {post.pinned ? <PinOff className="h-3 w-3" /> : <Pin className="h-3 w-3" />}
                              <span>{post.pinned ? 'Lepas Pin' : 'Sematkan'}</span>
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(post.postId)}
                              className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] font-medium text-rose-400 transition-opacity hover:opacity-80 disabled:opacity-50"
                              style={{
                                backgroundColor: theme.panel,
                                border: `1px solid ${theme.border}`,
                              }}
                              title="Hapus topik"
                            >
                              <Trash2 className="h-3 w-3" />
                              <span>Hapus</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
