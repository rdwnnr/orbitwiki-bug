import React, {useEffect, useMemo, useState} from 'react';
import {BookOpen, Check, ChevronDown, ChevronUp, Copy, Search, X} from 'lucide-react';
import type {GlossaryEntry, ThemeConfig} from '../types';

interface GlossaryModalProps {
  open: boolean;
  theme: ThemeConfig;
  entries: GlossaryEntry[];
  loading: boolean;
  approvedCount: number;
  onClose: () => void;
  onNotify: (msg: string) => void;
}

type SortMode = 'freq' | 'az';

export const GlossaryModal: React.FC<GlossaryModalProps> = ({
  open,
  theme,
  entries,
  loading,
  approvedCount,
  onClose,
  onNotify,
}) => {
  const [search, setSearch] = useState('');
  const [sortMode, setSortMode] = useState<SortMode>('freq');
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = entries.filter((item) => {
      if (!q) return true;
      return item.source.toLowerCase().includes(q) || item.bugis.toLowerCase().includes(q);
    });
    if (sortMode === 'az') {
      return [...list].sort(
        (a, b) => a.source.localeCompare(b.source) || b.count - a.count,
      );
    }
    return [...list].sort(
      (a, b) => b.count - a.count || a.source.localeCompare(b.source),
    );
  }, [entries, search, sortMode]);

  if (!open) return null;

  const headingFont = theme.fontMode === 'pixel_clean' ? 'font-pixel' : 'font-sans font-bold';

  const handleCopy = (item: GlossaryEntry, key: string) => {
    void navigator.clipboard?.writeText(item.bugis);
    setCopiedKey(key);
    onNotify(`Disalin: "${item.bugis}"`);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1500);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{backgroundColor: 'rgba(6, 10, 20, 0.74)', backdropFilter: 'blur(3px)'}}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Glosari Kosakata Bugis yang Diterima"
    >
      <div
        className="pixel-panel relative flex max-h-[86dvh] w-full max-w-lg flex-col overflow-hidden"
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
            <BookOpen className="h-4 w-4 shrink-0" style={{color: theme.accent}} />
            <div className="min-w-0">
              <h2 className={`${headingFont} truncate text-sm`} style={{color: theme.accent}}>
                Glosari Bugis
              </h2>
              <p className="truncate text-[10px]" style={{color: theme.muted}}>
                Dari {approvedCount.toLocaleString('id-ID')} terjemahan diterima · {entries.length} entri kata
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded transition-opacity hover:opacity-85"
            style={{backgroundColor: theme.surface, color: theme.text}}
            aria-label="Tutup glosari"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Search & Sort Controls */}
        <div
          className="flex shrink-0 flex-wrap items-center gap-2 px-4 py-2.5"
          style={{backgroundColor: theme.surface, borderBottom: `1px solid ${theme.border}`}}
        >
          <div className="relative min-w-[160px] flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 opacity-50" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari kata (mis. user, pappaké, log in, tamaq)..."
              className="w-full rounded py-1.5 pr-3 pl-8 text-xs outline-none"
              style={{
                backgroundColor: theme.panel,
                color: theme.text,
                border: `1px solid ${theme.border}`,
              }}
            />
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={() => setSortMode('freq')}
              className="rounded px-2.5 py-1.5 text-[11px] font-semibold transition-colors"
              style={{
                backgroundColor: sortMode === 'freq' ? theme.accent : theme.panel,
                color: sortMode === 'freq' ? theme.accentInk : theme.muted,
                border: `1px solid ${sortMode === 'freq' ? theme.accent : theme.border}`,
              }}
            >
              Sering Dipakai
            </button>
            <button
              type="button"
              onClick={() => setSortMode('az')}
              className="rounded px-2.5 py-1.5 text-[11px] font-semibold transition-colors"
              style={{
                backgroundColor: sortMode === 'az' ? theme.accent : theme.panel,
                color: sortMode === 'az' ? theme.accentInk : theme.muted,
                border: `1px solid ${sortMode === 'az' ? theme.accent : theme.border}`,
              }}
            >
              A–Z
            </button>
          </div>
        </div>

        {/* Entries List */}
        <div className="studio-scroll flex-1 space-y-1.5 overflow-y-auto px-4 py-3">
          {loading && entries.length === 0 ? (
            <div className="py-10 text-center text-xs" style={{color: theme.muted}}>
              Memuat glosari dari terjemahan yang diterima...
            </div>
          ) : filtered.length === 0 ? (
            <div className="py-10 text-center text-xs leading-relaxed" style={{color: theme.muted}}>
              {entries.length === 0
                ? 'Belum ada kosakata dari terjemahan yang disetujui admin. Kirim dan setujui terjemahan agar glosari otomatis terisi!'
                : 'Tidak ada kata yang cocok dengan pencarianmu.'}
            </div>
          ) : (
            filtered.map((item) => {
              const rowKey = `${item.source}::${item.bugis}`;
              const isExpanded = expandedKey === rowKey;
              const isCopied = copiedKey === rowKey;
              const hasExamples = Boolean(item.examples && item.examples.length > 0);
              return (
                <div
                  key={rowKey}
                  className="overflow-hidden rounded"
                  style={{
                    backgroundColor: theme.surface,
                    border: `1px solid ${isExpanded ? theme.accent : theme.border}`,
                  }}
                >
                  <div className="flex items-center gap-2 px-3 py-2">
                    <button
                      type="button"
                      disabled={!hasExamples}
                      onClick={() => setExpandedKey((prev) => (prev === rowKey ? null : rowKey))}
                      className="flex min-w-0 flex-1 items-center gap-1.5 text-left text-xs disabled:cursor-default"
                    >
                      <span className="truncate font-semibold" style={{color: theme.text}}>
                        {item.source}
                      </span>
                      <span className="shrink-0 font-bold" style={{color: theme.muted}}>
                        :
                      </span>
                      <span className="truncate font-bold" style={{color: theme.accent}}>
                        {item.bugis}
                      </span>
                    </button>
                    <span
                      className="shrink-0 rounded px-1.5 py-0.5 font-mono text-[10px] font-bold tabular-nums"
                      style={{
                        backgroundColor: theme.panel,
                        color: theme.muted,
                        border: `1px solid ${theme.border}`,
                      }}
                      title={`Digunakan ${item.count} kali`}
                    >
                      ×{item.count}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(item, rowKey)}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded transition-opacity hover:opacity-85"
                      style={{
                        backgroundColor: theme.panel,
                        color: isCopied ? '#34d399' : theme.muted,
                        border: `1px solid ${theme.border}`,
                      }}
                      title={`Salin "${item.bugis}"`}
                      aria-label={`Salin ${item.bugis}`}
                    >
                      {isCopied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                    {hasExamples && (
                      <button
                        type="button"
                        onClick={() => setExpandedKey((prev) => (prev === rowKey ? null : rowKey))}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded transition-opacity hover:opacity-85"
                        style={{
                          backgroundColor: theme.panel,
                          color: theme.muted,
                          border: `1px solid ${theme.border}`,
                        }}
                        title={isExpanded ? 'Sembunyikan contoh' : 'Lihat contoh kalimat'}
                        aria-label={isExpanded ? 'Sembunyikan contoh' : 'Lihat contoh kalimat'}
                      >
                        {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      </button>
                    )}
                  </div>

                  {isExpanded && item.examples && item.examples.length > 0 && (
                    <div
                      className="space-y-1.5 px-3 py-2 text-[11px]"
                      style={{backgroundColor: theme.panel, borderTop: `1px solid ${theme.border}`}}
                    >
                      <div className="font-semibold" style={{color: theme.muted}}>
                        Contoh terjemahan diterima:
                      </div>
                      {item.examples.map((ex, idx) => (
                        <div
                          key={`${rowKey}-ex-${idx}`}
                          className="rounded px-2.5 py-1.5 leading-relaxed"
                          style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
                        >
                          <div style={{color: theme.muted}}>{ex.sourceText}</div>
                          <div className="mt-0.5 font-semibold" style={{color: theme.accent}}>
                            → {ex.translatedText}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer note */}
        <div
          className="shrink-0 px-4 py-2 text-center text-[10px]"
          style={{color: theme.muted, borderTop: `1px solid ${theme.border}`}}
        >
          Klik ikon salin untuk menyalin padanan kata Bugis, atau klik baris untuk melihat contoh kalimat asli.
        </div>
      </div>
    </div>
  );
};
