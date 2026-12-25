import React, {useMemo, useState} from 'react';
import {HelpCircle} from 'lucide-react';
import type {ThemeConfig} from '../types';

type TokenKind = 'template' | 'param' | 'tag' | 'link' | 'printf';

interface TextSegment {
  text: string;
  kind: TokenKind | null;
}

interface ProtectedTokenInfo {
  /** Key used for deduplication and missing check */
  checkValue: string;
  /** Exact text shown on the quick-insert chip */
  displayLabel: string;
  /** Text inserted into the draft when clicked */
  insertValue: string;
  kind: TokenKind;
  hasTranslatableInner?: boolean;
}

// Clear distinct warning colors for syntax parts that MUST NOT be translated or altered
const TOKEN_STYLE: Record<TokenKind, {bg: string; color: string; border: string; label: string}> = {
  template: {
    bg: 'rgba(244, 63, 94, 0.18)',
    color: '#fb7185',
    border: 'rgba(244, 63, 94, 0.55)',
    label: 'Kode template / pemisah (dilarang diubah)',
  },
  param: {
    bg: 'rgba(56, 189, 248, 0.18)',
    color: '#7dd3fc',
    border: 'rgba(56, 189, 248, 0.55)',
    label: 'Parameter angka/nilai (dilarang diubah)',
  },
  tag: {
    bg: 'rgba(232, 121, 249, 0.18)',
    color: '#f0abfc',
    border: 'rgba(232, 121, 249, 0.55)',
    label: 'Tag HTML/Wiki (dilarang diubah)',
  },
  link: {
    bg: 'rgba(167, 139, 250, 0.2)',
    color: '#c4b5fd',
    border: 'rgba(167, 139, 250, 0.55)',
    label: 'Tujuan tautan Wiki (dilarang diubah)',
  },
  printf: {
    bg: 'rgba(52, 211, 153, 0.18)',
    color: '#6ee7b7',
    border: 'rgba(52, 211, 153, 0.55)',
    label: 'Placeholder (dilarang diubah)',
  },
};

// Magic words whose arguments after `|` contain translatable prose (e.g. {{PLURAL:$1|nasi|nasi}})
const TRANSLATABLE_MAGIC_WORD_RE = /^(\{\{(?:PLURAL|GENDER|GRAMMAR):[^|}]*\|)/i;

// Simple inline tokens when scanning plain text or translatable branch contents
const SIMPLE_TOKEN_RE = /(<\/?[a-zA-Z][a-zA-Z0-9]*(?:\s+[^<>]*)?\/?>|\$\d+|%(?:\d+\$)?[sdifuxX])/g;

function classifySimpleToken(tok: string): TokenKind {
  if (tok.startsWith('<')) return 'tag';
  if (tok.startsWith('$')) return 'param';
  return 'printf';
}

function findMatchingDoubleBrace(text: string, start: number): number {
  let depth = 0;
  for (let i = start; i < text.length - 1; i++) {
    if (text[i] === '{' && text[i + 1] === '{') {
      depth++;
      i++;
    } else if (text[i] === '}' && text[i + 1] === '}') {
      depth--;
      if (depth === 0) return i;
      i++;
    }
  }
  return -1;
}

function findMatchingDoubleBracket(text: string, start: number): number {
  let depth = 0;
  for (let i = start; i < text.length - 1; i++) {
    if (text[i] === '[' && text[i + 1] === '[') {
      depth++;
      i++;
    } else if (text[i] === ']' && text[i + 1] === ']') {
      depth--;
      if (depth === 0) return i;
      i++;
    }
  }
  return -1;
}

/** Splits top-level pipe `|` arguments while respecting nested {{...}} and [[...]] */
function splitTopLevelPipes(inner: string): string[] {
  const parts: string[] = [];
  let braceDepth = 0;
  let bracketDepth = 0;
  let start = 0;
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i];
    const next = inner[i + 1];
    if (ch === '{' && next === '{') {
      braceDepth++;
      i++;
    } else if (ch === '}' && next === '}' && braceDepth > 0) {
      braceDepth--;
      i++;
    } else if (ch === '[' && next === '[') {
      bracketDepth++;
      i++;
    } else if (ch === ']' && next === ']' && bracketDepth > 0) {
      bracketDepth--;
      i++;
    } else if (ch === '|' && braceDepth === 0 && bracketDepth === 0) {
      parts.push(inner.slice(start, i));
      start = i + 1;
    }
  }
  parts.push(inner.slice(start));
  return parts;
}

function parsePlainOrSimple(text: string, out: TextSegment[]) {
  if (!text) return;
  let lastIndex = 0;
  SIMPLE_TOKEN_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = SIMPLE_TOKEN_RE.exec(text)) !== null) {
    if (match.index > lastIndex) {
      out.push({text: text.slice(lastIndex, match.index), kind: null});
    }
    const tok = match[0];
    out.push({text: tok, kind: classifySimpleToken(tok)});
    lastIndex = match.index + tok.length;
  }
  if (lastIndex < text.length) {
    out.push({text: text.slice(lastIndex), kind: null});
  }
}

function parseTemplate(fullToken: string, out: TextSegment[], tokens: ProtectedTokenInfo[]) {
  const magicMatch = fullToken.match(TRANSLATABLE_MAGIC_WORD_RE);
  if (magicMatch) {
    const prefix = magicMatch[1]; // e.g. "{{PLURAL:$1|"
    const rest = fullToken.slice(prefix.length, -2); // branches before "}}"
    const branches = splitTopLevelPipes(rest);

    // Protected opening wrapper e.g. {{PLURAL:$1|
    out.push({text: prefix, kind: 'template'});

    branches.forEach((branch, idx) => {
      if (idx > 0) {
        out.push({text: '|', kind: 'template'});
      }
      // Protect explicit numeric plural keys like "0=" or "1=" while leaving value text uncolored
      const eqMatch = branch.match(/^(\d+=)([\s\S]*)$/);
      if (eqMatch) {
        out.push({text: eqMatch[1], kind: 'param'});
        parseSegmentsInto(eqMatch[2], out, tokens);
      } else {
        parseSegmentsInto(branch, out, tokens);
      }
    });

    // Protected closing braces }}
    out.push({text: '}}', kind: 'template'});

    tokens.push({
      checkValue: prefix,
      displayLabel: `${prefix}…}}`,
      insertValue: fullToken,
      kind: 'template',
      hasTranslatableInner: true,
    });
    return;
  }

  // Non-translatable template/variable e.g. {{SITENAME}}, {{int:edit}}, {{formatnum:$1}}
  out.push({text: fullToken, kind: 'template'});
  tokens.push({
    checkValue: fullToken,
    displayLabel: fullToken,
    insertValue: fullToken,
    kind: 'template',
  });
}

function parseWikiLink(fullToken: string, out: TextSegment[], tokens: ProtectedTokenInfo[]) {
  const inner = fullToken.slice(2, -2);
  const pipeIdx = inner.indexOf('|');
  if (pipeIdx !== -1) {
    const targetPrefix = `[[${inner.slice(0, pipeIdx)}|`;
    const label = inner.slice(pipeIdx + 1);
    out.push({text: targetPrefix, kind: 'link'});
    parseSegmentsInto(label, out, tokens);
    out.push({text: ']]', kind: 'link'});

    tokens.push({
      checkValue: targetPrefix,
      displayLabel: `${targetPrefix}…]]`,
      insertValue: fullToken,
      kind: 'link',
      hasTranslatableInner: true,
    });
    return;
  }

  // Link without display label — entire [[Page]] target must remain untouched
  out.push({text: fullToken, kind: 'link'});
  tokens.push({
    checkValue: fullToken,
    displayLabel: fullToken,
    insertValue: fullToken,
    kind: 'link',
  });
}

function parseSegmentsInto(text: string, out: TextSegment[], tokens: ProtectedTokenInfo[]) {
  let i = 0;
  let plainStart = 0;

  const flushPlain = (end: number) => {
    if (end > plainStart) {
      parsePlainOrSimple(text.slice(plainStart, end), out);
    }
  };

  while (i < text.length) {
    if (text[i] === '{' && text[i + 1] === '{') {
      const endBrace = findMatchingDoubleBrace(text, i);
      if (endBrace !== -1) {
        flushPlain(i);
        parseTemplate(text.slice(i, endBrace + 2), out, tokens);
        i = endBrace + 2;
        plainStart = i;
        continue;
      }
    }
    if (text[i] === '[' && text[i + 1] === '[') {
      const endBracket = findMatchingDoubleBracket(text, i);
      if (endBracket !== -1) {
        flushPlain(i);
        parseWikiLink(text.slice(i, endBracket + 2), out, tokens);
        i = endBracket + 2;
        plainStart = i;
        continue;
      }
    }
    // External wiki link with translatable label: [https://example.org label]
    if (text[i] === '[' && /^\[https?:\/\/[^\s\]]+\s+[^\]]+\]/i.test(text.slice(i))) {
      const extMatch = text.slice(i).match(/^(\[https?:\/\/[^\s\]]+\s+)([^\]]+)(\])/i);
      if (extMatch) {
        flushPlain(i);
        out.push({text: extMatch[1], kind: 'link'});
        parseSegmentsInto(extMatch[2], out, tokens);
        out.push({text: extMatch[3], kind: 'link'});
        tokens.push({
          checkValue: extMatch[1].trim(),
          displayLabel: `${extMatch[1]}…${extMatch[3]}`,
          insertValue: extMatch[0],
          kind: 'link',
          hasTranslatableInner: true,
        });
        i += extMatch[0].length;
        plainStart = i;
        continue;
      }
    }
    i++;
  }

  flushPlain(text.length);
}

function collectSimpleTokens(segments: TextSegment[], tokens: ProtectedTokenInfo[]) {
  for (const seg of segments) {
    if (seg.kind === 'param' || seg.kind === 'tag' || seg.kind === 'printf') {
      if (seg.kind === 'param' && /^\d+=$/.test(seg.text)) continue;
      tokens.push({
        checkValue: seg.text,
        displayLabel: seg.text,
        insertValue: seg.text,
        kind: seg.kind,
      });
    }
  }
}

export function splitProtectedText(text: string): {
  segments: TextSegment[];
  tokens: ProtectedTokenInfo[];
  hasTranslatableInner: boolean;
} {
  const segments: TextSegment[] = [];
  const rawTokens: ProtectedTokenInfo[] = [];
  parseSegmentsInto(text, segments, rawTokens);
  collectSimpleTokens(segments, rawTokens);

  const seen = new Set<string>();
  const tokens: ProtectedTokenInfo[] = [];
  let hasTranslatableInner = false;
  for (const t of rawTokens) {
    if (t.hasTranslatableInner) hasTranslatableInner = true;
    const key = `${t.kind}:${t.checkValue}`;
    if (!seen.has(key)) {
      seen.add(key);
      tokens.push(t);
    }
  }
  return {segments, tokens, hasTranslatableInner};
}

interface HighlightedSourceTextProps {
  text: string;
  theme: ThemeConfig;
  draftText?: string;
  onInsertToken?: (token: string) => void;
  className?: string;
  /** Hide the ? help toggle (used on compact reference lines) */
  hideInfoToggle?: boolean;
}

export const HighlightedSourceText: React.FC<HighlightedSourceTextProps> = ({
  text,
  theme,
  draftText = '',
  onInsertToken,
  className = 'text-sm font-medium leading-relaxed',
  hideInfoToggle = false,
}) => {
  const [infoOpen, setInfoOpen] = useState(false);
  const {segments, tokens, hasTranslatableInner} = useMemo(() => splitProtectedText(text), [text]);

  const missingTokens = useMemo(() => {
    if (!draftText.trim() || tokens.length === 0) return [];
    return tokens.filter((t) => !draftText.includes(t.checkValue));
  }, [draftText, tokens]);

  const showToggle = !hideInfoToggle && tokens.length > 0;
  const hasMissing = missingTokens.length > 0;

  return (
    <div className="space-y-1.5">
      <div className="flex items-start justify-between gap-2">
        <div className={`min-w-0 flex-1 ${className}`} style={{color: theme.text, wordBreak: 'break-word'}}>
          {segments.map((seg, idx) => {
            if (!seg.kind) return <React.Fragment key={idx}>{seg.text}</React.Fragment>;
            const st = TOKEN_STYLE[seg.kind];
            return (
              <span
                key={idx}
                title={st.label}
                className="mx-0.5 inline-block rounded px-1 py-0.5 font-mono text-[0.88em] font-semibold"
                style={{
                  backgroundColor: st.bg,
                  color: st.color,
                  border: `1px solid ${st.border}`,
                }}
              >
                {seg.text}
              </span>
            );
          })}
        </div>

        {showToggle && (
          <button
            type="button"
            onClick={() => setInfoOpen((v) => !v)}
            aria-expanded={infoOpen}
            aria-label="Penjelasan kode wiki yang tidak boleh diubah"
            title={hasMissing ? `${missingTokens.length} kode belum terlihat — klik untuk penjelasan` : 'Klik untuk penjelasan kode wiki'}
            className="relative mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full transition-opacity hover:opacity-85"
            style={{
              backgroundColor: infoOpen ? 'rgba(244, 63, 94, 0.22)' : theme.panel,
              color: hasMissing ? '#fb7185' : infoOpen ? '#fda4af' : theme.muted,
              border: `1px solid ${hasMissing || infoOpen ? 'rgba(244, 63, 94, 0.55)' : theme.border}`,
            }}
          >
            <HelpCircle className="h-3.5 w-3.5" />
            {hasMissing && (
              <span
                className="absolute -top-0.5 -right-0.5 h-2 w-2 rounded-full bg-rose-500"
                aria-hidden="true"
              />
            )}
          </button>
        )}
      </div>

      {showToggle && infoOpen && (
        <div
          className="space-y-1.5 rounded px-2.5 py-2 text-[11px]"
          style={{
            backgroundColor: 'rgba(244, 63, 94, 0.08)',
            border: '1px solid rgba(244, 63, 94, 0.35)',
          }}
        >
          <p className="leading-relaxed" style={{color: '#fda4af'}}>
            <strong>Bagian berwarna dilarang diubah.</strong>{' '}
            {hasTranslatableInner
              ? 'Kata normal tanpa warna di dalam kode (mis. "nasi" pada {{PLURAL:$1|nasi|nasi}} atau label setelah "|") boleh diterjemahkan.'
              : 'Pertahankan kode berwarna persis seperti aslinya.'}
            {onInsertToken ? ' Klik kode di bawah untuk menyisipkan cepat.' : ''}
          </p>
          <div className="flex flex-wrap items-center gap-1">
            {tokens.map((t) => {
              const st = TOKEN_STYLE[t.kind];
              const isMissing = missingTokens.some((m) => m.checkValue === t.checkValue);
              return (
                <button
                  key={`${t.kind}:${t.checkValue}`}
                  type="button"
                  disabled={!onInsertToken}
                  onClick={() => onInsertToken?.(t.insertValue)}
                  title={`${st.label}${isMissing ? ' (belum ada di terjemahanmu)' : ''}`}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 font-mono text-[10px] font-semibold transition-opacity hover:opacity-90 disabled:cursor-default"
                  style={{
                    backgroundColor: st.bg,
                    color: st.color,
                    border: `1px solid ${isMissing ? '#ef4444' : st.border}`,
                  }}
                >
                  {t.displayLabel}
                  {isMissing && <span className="text-[#fca5a5]">!</span>}
                </button>
              );
            })}
          </div>
          {hasMissing && (
            <div className="text-[10px] font-medium" style={{color: '#fca5a5'}}>
              Periksa lagi: {missingTokens.length} kode bertanda (!) belum terlihat di kolom terjemahan.
            </div>
          )}
        </div>
      )}
    </div>
  );
};
