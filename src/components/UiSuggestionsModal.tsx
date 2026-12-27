import React, {useEffect, useMemo, useState} from 'react';
import {
  Ban,
  Check,
  Languages,
  LogIn,
  Plus,
  Search,
  Send,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {UI_TRANSLATION_CATALOG} from '../data/uiCatalog';
import type {
  ThemeConfig,
  UiSuggestionCategory,
  UiTranslationSuggestion,
} from '../types';

interface UiSuggestionsModalProps {
  open: boolean;
  theme: ThemeConfig;
  suggestions: UiTranslationSuggestion[];
  loading: boolean;
  currentUid?: string;
  isReviewer: boolean;
  isAtmin: boolean;
  isSignedIn: boolean;
  inspectOnly: boolean;
  lontaraFontFamily?: string | null;
  onCreateSuggestion: (payload: {
    itemKey: string;
    category: UiSuggestionCategory;
    sourceText: string;
    suggestedBugis: string;
    note: string;
  }) => Promise<boolean>;
  onReviewSuggestion: (
    suggestionId: string,
    decision: 'approved' | 'rejected',
    reviewNote: string,
  ) => Promise<void>;
  onDeleteSuggestion: (suggestionId: string) => Promise<void>;
  onSignIn: () => void;
  onClose: () => void;
}

const CAT_META: Record<UiSuggestionCategory, {label: string; color: string; bg: string}> = {
  menu: {label: 'Menu', color: '#fbbf24', bg: 'rgba(251,191,36,0.14)'},
  button: {label: 'Tombol', color: '#38bdf8', bg: 'rgba(56,189,248,0.14)'},
  technical: {label: 'Teknis', color: '#c084fc', bg: 'rgba(192,132,252,0.14)'},
  explanation: {label: 'Penjelasan', color: '#34d399', bg: 'rgba(52,211,153,0.14)'},
  other: {label: 'Lainnya', color: '#fb923c', bg: 'rgba(251,146,60,0.14)'},
};

type ActiveTab = 'catalog' | 'mine' | 'review';

export const UiSuggestionsModal: React.FC<UiSuggestionsModalProps> = ({
  open,
  theme,
  suggestions,
  loading,
  currentUid,
  isReviewer,
  isAtmin,
  isSignedIn,
  inspectOnly,
  lontaraFontFamily = null,
  onCreateSuggestion,
  onReviewSuggestion,
  onDeleteSuggestion,
  onSignIn,
  onClose,
}) => {
  const [tab, setTab] = useState<ActiveTab>('catalog');
  const [categoryFilter, setCategoryFilter] = useState<'all' | UiSuggestionCategory>('all');
  const [search, setSearch] = useState('');
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [bugisDraft, setBugisDraft] = useState('');
  const [noteDraft, setNoteDraft] = useState('');
  const [customOpen, setCustomOpen] = useState(false);
  const [customSource, setCustomSource] = useState('');
  const [customBugis, setCustomBugis] = useState('');
  const [customNote, setCustomNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const byKeyMap = useMemo(() => {
    const map = new Map<string, UiTranslationSuggestion[]>();
    for (const s of suggestions) {
      const list = map.get(s.itemKey) || [];
      list.push(s);
      map.set(s.itemKey, list);
    }
    return map;
  }, [suggestions]);

  const mySuggestions = useMemo(
    () => suggestions.filter((s) => currentUid && s.authorId === currentUid),
    [suggestions, currentUid],
  );

  const pendingSuggestions = useMemo(
    () => suggestions.filter((s) => s.status === 'pending'),
    [suggestions],
  );

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return UI_TRANSLATION_CATALOG.filter((item) => {
      if (categoryFilter !== 'all' && categoryFilter !== 'other' && item.category !== categoryFilter) {
        return false;
      }
      if (categoryFilter === 'other') return false;
      if (!q) return true;
      return (
        item.sourceText.toLowerCase().includes(q) ||
        item.context.toLowerCase().includes(q) ||
        item.key.toLowerCase().includes(q)
      );
    });
  }, [categoryFilter, search]);

  const filteredOtherSuggestions = useMemo(() => {
    if (categoryFilter !== 'all' && categoryFilter !== 'other') return [];
    const q = search.trim().toLowerCase();
    return suggestions.filter((s) => {
      if (s.category !== 'other') return false;
      if (!q) return true;
      return (
        s.sourceText.toLowerCase().includes(q) ||
        s.suggestedBugis.toLowerCase().includes(q) ||
        s.authorName.toLowerCase().includes(q)
      );
    });
  }, [suggestions, categoryFilter, search]);

  if (!open) return null;

  const headingFont = theme.fontMode === 'pixel_clean' ? 'font-pixel' : 'font-sans font-bold';
  const canSubmit = isSignedIn && !inspectOnly;

  const startInlineSuggest = (itemKey: string) => {
    setCustomOpen(false);
    setEditingKey(itemKey);
    setBugisDraft('');
    setNoteDraft('');
    setFormError(null);
  };

  const handleSubmitCatalogItem = async (
    itemKey: string,
    category: UiSuggestionCategory,
    sourceText: string,
  ) => {
    const clean = bugisDraft.trim();
    if (!clean) {
      setFormError('Usulan Bahasa Bugis wajib diisi.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    const ok = await onCreateSuggestion({
      itemKey,
      category,
      sourceText,
      suggestedBugis: clean,
      note: noteDraft.trim(),
    });
    setSubmitting(false);
    if (ok) {
      setEditingKey(null);
      setBugisDraft('');
      setNoteDraft('');
    }
  };

  const handleSubmitCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    const src = customSource.trim();
    const bug = customBugis.trim();
    if (!src) {
      setFormError('Teks sumber / menu yang ingin diusulkan wajib diisi.');
      return;
    }
    if (!bug) {
      setFormError('Usulan terjemahan Bahasa Bugis wajib diisi.');
      return;
    }
    setSubmitting(true);
    setFormError(null);
    const keySlug = `custom_${Date.now().toString(36)}`;
    const ok = await onCreateSuggestion({
      itemKey: keySlug,
      category: 'other',
      sourceText: src,
      suggestedBugis: bug,
      note: customNote.trim(),
    });
    setSubmitting(false);
    if (ok) {
      setCustomOpen(false);
      setCustomSource('');
      setCustomBugis('');
      setCustomNote('');
    }
  };

  const handleReview = async (id: string, decision: 'approved' | 'rejected') => {
    setBusyId(id);
    try {
      await onReviewSuggestion(id, decision, (reviewNotes[id] || '').trim());
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await onDeleteSuggestion(id);
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  };

  const renderStatusLabel = (status: UiTranslationSuggestion['status']) => {
    if (status === 'approved') return {label: 'Diterima', color: '#34d399', bg: 'rgba(52,211,153,0.14)'};
    if (status === 'rejected') return {label: 'Ditolak', color: '#f87171', bg: 'rgba(248,113,113,0.14)'};
    return {label: 'Menunggu', color: '#fbbf24', bg: 'rgba(251,191,36,0.14)'};
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{backgroundColor: 'rgba(6, 10, 20, 0.74)', backdropFilter: 'blur(3px)'}}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Saran Terjemahan Menu & Teks Teknis ke Bahasa Bugis"
    >
      <div
        className="pixel-panel relative flex max-h-[88dvh] w-full max-w-2xl flex-col overflow-hidden"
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
            <Languages className="h-4 w-4 shrink-0" style={{color: theme.accent}} />
            <div className="min-w-0">
              <h2 className={`${headingFont} truncate text-sm`} style={{color: theme.accent}}>
                Saran Bahasa Bugis (UI)
              </h2>
              <p className="truncate text-[10px]" style={{color: theme.muted}}>
                Usulkan terjemahan menu, tombol, istilah teknis, & penjelasan aplikasi
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded transition-opacity hover:opacity-85"
            style={{backgroundColor: theme.surface, color: theme.text}}
            aria-label="Tutup saran bahasa Bugis"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation Tabs */}
        <div
          className="flex shrink-0 items-center justify-between gap-2 px-4 py-2"
          style={{backgroundColor: theme.surface, borderBottom: `1px solid ${theme.border}`}}
        >
          <div className="flex flex-wrap items-center gap-1">
            {(
              [
                {id: 'catalog', label: 'Daftar & Ajukan'},
                {id: 'mine', label: `Usulanku (${mySuggestions.length})`},
                ...(isReviewer ? [{id: 'review', label: `Tinjauan (${pendingSuggestions.length})`}] : []),
              ] as Array<{id: ActiveTab; label: string}>
            ).map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className="rounded px-2.5 py-1 text-[11px] font-semibold transition-colors"
                  style={{
                    backgroundColor: active ? theme.accent : theme.panel,
                    color: active ? theme.accentInk : theme.muted,
                    border: `1px solid ${active ? theme.accent : theme.border}`,
                  }}
                >
                  {t.label}
                </button>
              );
            })}
          </div>
          {canSubmit && tab === 'catalog' && (
            <button
              type="button"
              onClick={() => {
                setEditingKey(null);
                setFormError(null);
                setCustomOpen((v) => !v);
              }}
              className="inline-flex shrink-0 items-center gap-1 rounded px-2.5 py-1 text-[11px] font-bold"
              style={{backgroundColor: theme.accent, color: theme.accentInk}}
            >
              <Plus className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Usul Teks Lain</span>
              <span className="sm:hidden">Lainnya</span>
            </button>
          )}
        </div>

        {/* Status notice for guests / blocked users */}
        {!canSubmit && tab === 'catalog' && (
          <div
            className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-4 py-2 text-[11px]"
            style={{backgroundColor: theme.panel, borderBottom: `1px solid ${theme.border}`}}
          >
            {inspectOnly ? (
              <div className="flex items-center gap-2 text-rose-400">
                <Ban className="h-3.5 w-3.5 shrink-0" />
                <span>Mode inspeksi: kamu hanya dapat melihat daftar & usulan terjemahan UI.</span>
              </div>
            ) : (
              <>
                <span style={{color: theme.muted}}>Masuk dengan Google untuk mengajukan terjemahan Bahasa Bugis.</span>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="pixel-btn inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold"
                  style={{backgroundColor: theme.accent, color: theme.accentInk}}
                >
                  <LogIn className="h-3 w-3" />
                  Masuk
                </button>
              </>
            )}
          </div>
        )}

        {/* Free-form suggestion composer */}
        {canSubmit && tab === 'catalog' && customOpen && (
          <form
            onSubmit={handleSubmitCustom}
            className="shrink-0 space-y-2 px-4 py-3"
            style={{backgroundColor: theme.panel, borderBottom: `1px solid ${theme.border}`}}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold" style={{color: theme.accent}}>
                Ajukan Teks / Menu Lainnya
              </span>
              <button
                type="button"
                onClick={() => setCustomOpen(false)}
                className="text-[10px] hover:underline"
                style={{color: theme.muted}}
              >
                Tutup
              </button>
            </div>
            <input
              type="text"
              value={customSource}
              onChange={(e) => setCustomSource(e.target.value)}
              maxLength={240}
              placeholder="Teks asli (menu, pesan, atau penjelasan yang belum ada di daftar)..."
              className="w-full rounded px-2.5 py-1.5 text-xs outline-none"
              style={{backgroundColor: theme.surface, color: theme.text, border: `1px solid ${theme.border}`}}
            />
            <input
              type="text"
              value={customBugis}
              onChange={(e) => setCustomBugis(e.target.value)}
              maxLength={240}
              placeholder="Usulan Bahasa Bugis (Latin atau Lontara)..."
              className="w-full rounded px-2.5 py-1.5 text-xs font-lontara outline-none"
              style={{
                backgroundColor: theme.surface,
                color: theme.text,
                border: `1px solid ${theme.accent}`,
                ...(lontaraFontFamily ? {fontFamily: `"${lontaraFontFamily}", sans-serif`} : {}),
              }}
            />
            <input
              type="text"
              value={customNote}
              onChange={(e) => setCustomNote(e.target.value)}
              maxLength={240}
              placeholder="Catatan dialek / konteks (opsional)..."
              className="w-full rounded px-2.5 py-1.5 text-[11px] outline-none"
              style={{backgroundColor: theme.surface, color: theme.text, border: `1px solid ${theme.border}`}}
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] text-rose-400">{formError || ''}</span>
              <button
                type="submit"
                disabled={submitting}
                className="pixel-btn inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-bold disabled:opacity-60"
                style={{backgroundColor: theme.accent, color: theme.accentInk}}
              >
                <Send className="h-3 w-3" />
                {submitting ? 'Mengirim...' : 'Kirim Usulan'}
              </button>
            </div>
          </form>
        )}

        {/* Filter strip for catalog */}
        {tab === 'catalog' && (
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
                placeholder="Cari menu, tombol, atau istilah teknis..."
                className="w-full rounded py-1 pr-3 pl-8 text-[11px] outline-none"
                style={{backgroundColor: theme.surface, color: theme.text, border: `1px solid ${theme.border}`}}
              />
            </div>
            <div className="flex flex-wrap items-center gap-1">
              <button
                type="button"
                onClick={() => setCategoryFilter('all')}
                className="rounded px-2 py-1 text-[10px] font-semibold"
                style={{
                  backgroundColor: categoryFilter === 'all' ? theme.accent : theme.surface,
                  color: categoryFilter === 'all' ? theme.accentInk : theme.muted,
                  border: `1px solid ${categoryFilter === 'all' ? theme.accent : theme.border}`,
                }}
              >
                Semua
              </button>
              {(['menu', 'button', 'technical', 'explanation', 'other'] as UiSuggestionCategory[]).map((cat) => {
                const meta = CAT_META[cat];
                const active = categoryFilter === cat;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategoryFilter(cat)}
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
        )}

        {/* Body */}
        <div className="studio-scroll flex-1 space-y-2 overflow-y-auto px-4 py-3">
          {loading && suggestions.length === 0 ? (
            <div className="py-10 text-center text-xs" style={{color: theme.muted}}>
              Memuat saran terjemahan antarmuka...
            </div>
          ) : tab === 'catalog' ? (
            <>
              {filteredCatalog.map((item) => {
                const meta = CAT_META[item.category];
                const itemSubs = byKeyMap.get(item.key) || [];
                const approved = itemSubs.find((s) => s.status === 'approved');
                const pendingCount = itemSubs.filter((s) => s.status === 'pending').length;
                const isEditing = editingKey === item.key;

                return (
                  <div
                    key={item.key}
                    className="rounded p-3"
                    style={{
                      backgroundColor: theme.surface,
                      border: `1px solid ${isEditing ? theme.accent : theme.border}`,
                    }}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className="rounded px-1.5 py-0.5 text-[9px] font-bold uppercase"
                            style={{backgroundColor: meta.bg, color: meta.color}}
                          >
                            {meta.label}
                          </span>
                          {pendingCount > 0 && (
                            <span className="font-mono text-[9px]" style={{color: '#fbbf24'}}>
                              {pendingCount} menunggu
                            </span>
                          )}
                        </div>
                        <div className="mt-1 text-xs font-bold leading-snug" style={{color: theme.text}}>
                          {item.sourceText}
                        </div>
                        <div className="text-[10px]" style={{color: theme.muted}}>
                          {item.context}
                        </div>
                        {approved && (
                          <div className="mt-1.5 flex flex-wrap items-center gap-1 text-[11px]">
                            <span className="text-[#34d399] font-semibold">Diterima:</span>
                            <span
                              className="font-lontara font-bold"
                              style={{
                                color: theme.accent,
                                ...(lontaraFontFamily ? {fontFamily: `"${lontaraFontFamily}", sans-serif`} : {}),
                              }}
                            >
                              {approved.suggestedBugis}
                            </span>
                          </div>
                        )}
                      </div>
                      {canSubmit && !isEditing && (
                        <button
                          type="button"
                          onClick={() => startInlineSuggest(item.key)}
                          className="shrink-0 rounded px-2.5 py-1 text-[10px] font-semibold transition-opacity hover:opacity-85"
                          style={{
                            backgroundColor: theme.panel,
                            color: theme.accent,
                            border: `1px solid ${theme.border}`,
                          }}
                        >
                          Usulkan Bugis
                        </button>
                      )}
                    </div>

                    {isEditing && (
                      <div className="mt-2.5 space-y-2 border-t pt-2.5" style={{borderColor: theme.border}}>
                        <input
                          type="text"
                          value={bugisDraft}
                          onChange={(e) => setBugisDraft(e.target.value)}
                          maxLength={240}
                          placeholder="Tulis usulan Bahasa Bugis (Latin atau Lontara)..."
                          className="w-full rounded px-2.5 py-1.5 text-xs font-lontara outline-none"
                          style={{
                            backgroundColor: theme.panel,
                            color: theme.text,
                            border: `1px solid ${theme.accent}`,
                            ...(lontaraFontFamily ? {fontFamily: `"${lontaraFontFamily}", sans-serif`} : {}),
                          }}
                        />
                        <input
                          type="text"
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          maxLength={240}
                          placeholder="Catatan singkat / dialek (opsional)..."
                          className="w-full rounded px-2.5 py-1.5 text-[11px] outline-none"
                          style={{backgroundColor: theme.panel, color: theme.text, border: `1px solid ${theme.border}`}}
                        />
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[10px] text-rose-400">{formError || ''}</span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setEditingKey(null)}
                              className="rounded px-2.5 py-1 text-[10px]"
                              style={{backgroundColor: theme.panel, color: theme.muted}}
                            >
                              Batal
                            </button>
                            <button
                              type="button"
                              disabled={submitting}
                              onClick={() =>
                                void handleSubmitCatalogItem(item.key, item.category, item.sourceText)
                              }
                              className="pixel-btn inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-bold disabled:opacity-60"
                              style={{backgroundColor: theme.accent, color: theme.accentInk}}
                            >
                              <Send className="h-3 w-3" />
                              {submitting ? 'Mengirim...' : 'Kirim'}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {filteredOtherSuggestions.map((s) => {
                const st = renderStatusLabel(s.status);
                return (
                  <div
                    key={s.suggestionId}
                    className="rounded p-3"
                    style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span
                        className="rounded px-1.5 py-0.5 text-[9px] font-bold uppercase"
                        style={{backgroundColor: CAT_META.other.bg, color: CAT_META.other.color}}
                      >
                        Usulan Bebas
                      </span>
                      <span
                        className="rounded px-1.5 py-0.5 text-[9px] font-bold"
                        style={{backgroundColor: st.bg, color: st.color}}
                      >
                        {st.label}
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-bold" style={{color: theme.text}}>
                      {s.sourceText}
                    </div>
                    <div
                      className="mt-0.5 font-lontara text-xs font-semibold"
                      style={{
                        color: theme.accent,
                        ...(lontaraFontFamily ? {fontFamily: `"${lontaraFontFamily}", sans-serif`} : {}),
                      }}
                    >
                      → {s.suggestedBugis}
                    </div>
                    {s.note && (
                      <div className="mt-1 text-[10px]" style={{color: theme.muted}}>
                        Catatan: {s.note}
                      </div>
                    )}
                    <div className="mt-1 text-[9px]" style={{color: theme.muted}}>
                      Oleh {s.authorName}
                    </div>
                  </div>
                );
              })}

              {filteredCatalog.length === 0 && filteredOtherSuggestions.length === 0 && (
                <div className="py-10 text-center text-xs" style={{color: theme.muted}}>
                  Tidak ada teks atau menu yang cocok dengan pencarianmu.
                </div>
              )}
            </>
          ) : tab === 'mine' ? (
            mySuggestions.length === 0 ? (
              <div className="py-10 text-center text-xs" style={{color: theme.muted}}>
                Kamu belum mengajukan usulan terjemahan UI Bahasa Bugis.
              </div>
            ) : (
              mySuggestions.map((s) => {
                const st = renderStatusLabel(s.status);
                const meta = CAT_META[s.category] || CAT_META.other;
                const canDel = isAtmin || s.status === 'pending';
                const isConfirm = confirmDeleteId === s.suggestionId;
                return (
                  <div
                    key={s.suggestionId}
                    className="rounded p-3"
                    style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className="rounded px-1.5 py-0.5 text-[9px] font-bold uppercase"
                          style={{backgroundColor: meta.bg, color: meta.color}}
                        >
                          {meta.label}
                        </span>
                        <span
                          className="rounded px-1.5 py-0.5 text-[9px] font-bold"
                          style={{backgroundColor: st.bg, color: st.color}}
                        >
                          {st.label}
                        </span>
                      </div>
                      {canDel && (
                        isConfirm ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={busyId === s.suggestionId}
                              onClick={() => void handleDelete(s.suggestionId)}
                              className="rounded bg-rose-600 px-2 py-0.5 text-[10px] font-semibold text-white"
                            >
                              Ya, Hapus
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded px-2 py-0.5 text-[10px]"
                              style={{backgroundColor: theme.panel, color: theme.muted}}
                            >
                              Batal
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(s.suggestionId)}
                            className="inline-flex items-center gap-1 rounded px-2 py-0.5 text-[10px] text-rose-400"
                            style={{backgroundColor: theme.panel, border: `1px solid ${theme.border}`}}
                          >
                            <Trash2 className="h-3 w-3" />
                            Hapus
                          </button>
                        )
                      )}
                    </div>
                    <div className="mt-1 text-xs font-bold" style={{color: theme.text}}>
                      {s.sourceText}
                    </div>
                    <div
                      className="mt-0.5 font-lontara text-xs font-semibold"
                      style={{
                        color: theme.accent,
                        ...(lontaraFontFamily ? {fontFamily: `"${lontaraFontFamily}", sans-serif`} : {}),
                      }}
                    >
                      → {s.suggestedBugis}
                    </div>
                    {s.note && (
                      <div className="mt-1 text-[10px]" style={{color: theme.muted}}>
                        Catatanmu: {s.note}
                      </div>
                    )}
                    {s.reviewNote && (
                      <div className="mt-1 text-[10px]" style={{color: st.color}}>
                        Tinjauan {s.reviewedBy || 'admin'}: {s.reviewNote}
                      </div>
                    )}
                  </div>
                );
              })
            )
          ) : pendingSuggestions.length === 0 ? (
            <div className="py-10 text-center text-xs" style={{color: theme.muted}}>
              Semua usulan bahasa UI sudah ditinjau.
            </div>
          ) : (
            pendingSuggestions.map((s) => {
              const meta = CAT_META[s.category] || CAT_META.other;
              const isBusy = busyId === s.suggestionId;
              return (
                <div
                  key={s.suggestionId}
                  className="space-y-2 rounded p-3"
                  style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span
                        className="rounded px-1.5 py-0.5 text-[9px] font-bold uppercase"
                        style={{backgroundColor: meta.bg, color: meta.color}}
                      >
                        {meta.label}
                      </span>
                      <span className="text-[11px] font-semibold" style={{color: theme.text}}>
                        {s.authorName}
                      </span>
                    </div>
                    {isAtmin && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDelete(s.suggestionId)}
                        className="text-[10px] text-rose-400 hover:underline"
                      >
                        Hapus
                      </button>
                    )}
                  </div>
                  <div>
                    <div className="text-xs font-bold" style={{color: theme.text}}>
                      {s.sourceText}
                    </div>
                    <div
                      className="mt-0.5 font-lontara text-sm font-bold"
                      style={{
                        color: theme.accent,
                        ...(lontaraFontFamily ? {fontFamily: `"${lontaraFontFamily}", sans-serif`} : {}),
                      }}
                    >
                      → {s.suggestedBugis}
                    </div>
                    {s.note && (
                      <div className="mt-1 text-[10px]" style={{color: theme.muted}}>
                        Catatan pengusul: {s.note}
                      </div>
                    )}
                  </div>
                  <input
                    type="text"
                    value={reviewNotes[s.suggestionId] || ''}
                    onChange={(e) =>
                      setReviewNotes((prev) => ({...prev, [s.suggestionId]: e.target.value}))
                    }
                    maxLength={240}
                    placeholder="Catatan tinjauan (opsional)..."
                    className="w-full rounded px-2.5 py-1 text-[11px] outline-none"
                    style={{backgroundColor: theme.panel, color: theme.text, border: `1px solid ${theme.border}`}}
                  />
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleReview(s.suggestionId, 'rejected')}
                      className="inline-flex items-center gap-1 rounded bg-rose-600/90 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-rose-500 disabled:opacity-50"
                    >
                      <XCircle className="h-3 w-3" />
                      Tolak
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleReview(s.suggestionId, 'approved')}
                      className="inline-flex items-center gap-1 rounded bg-emerald-600/90 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                    >
                      <Check className="h-3 w-3" />
                      Terima
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};
