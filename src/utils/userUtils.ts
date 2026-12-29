import type {GlossaryEntry, SubmissionRecord, UserRole} from '../types';

export const BUGIS_DIALECTS = [
  'Bone',
  'Wajo',
  'Soppeng',
  'Sidrap',
  'Pinrang',
  'Sinjai',
  'Barru',
  'Parepare',
  'Bulukumba',
  'Luwu',
  'Maros',
  'Pangkep',
  'Umum / Standar',
] as const;

export const REFERRAL_TARGET_TRANSLATIONS = 22;
export const REFERRAL_BONUS_POINTS = 11;

const UNIQUE_USER_SUIT_PALETTE: Array<{suit: string; visor: string; trim: string}> = [
  {suit: '#38bdf8', visor: '#e0f2fe', trim: '#0284c7'},
  {suit: '#a78bfa', visor: '#ede9fe', trim: '#7c3aed'},
  {suit: '#34d399', visor: '#d1fae5', trim: '#059669'},
  {suit: '#fbbf24', visor: '#fef3c7', trim: '#d97706'},
  {suit: '#f472b6', visor: '#fce7f3', trim: '#db2777'},
  {suit: '#fb923c', visor: '#ffedd5', trim: '#ea580c'},
  {suit: '#2dd4bf', visor: '#ccfbf1', trim: '#0f766e'},
  {suit: '#818cf8', visor: '#e0e7ff', trim: '#4f46e5'},
  {suit: '#a3e635', visor: '#ecfccb', trim: '#65a30d'},
  {suit: '#22d3ee', visor: '#cffafe', trim: '#0891b2'},
  {suit: '#e879f9', visor: '#fae8ff', trim: '#c026d3'},
  {suit: '#facc15', visor: '#fef9c3', trim: '#ca8a04'},
  {suit: '#60a5fa', visor: '#dbeafe', trim: '#2563eb'},
  {suit: '#4ade80', visor: '#dcfce7', trim: '#16a34a'},
  {suit: '#fb7185', visor: '#ffe4e6', trim: '#e11d48'},
  {suit: '#c084fc', visor: '#f3e8ff', trim: '#9333ea'},
  {suit: '#5eead4', visor: '#f0fdfa', trim: '#0d9488'},
  {suit: '#fdba74', visor: '#fff7ed', trim: '#c2410c'},
  {suit: '#93c5fd', visor: '#eff6ff', trim: '#1d4ed8'},
  {suit: '#86efac', visor: '#f0fdf4', trim: '#15803d'},
  {suit: '#f9a8d4', visor: '#fdf2f8', trim: '#be185d'},
  {suit: '#fde047', visor: '#fefce8', trim: '#a16207'},
  {suit: '#d8b4fe', visor: '#faf5ff', trim: '#7e22ce'},
  {suit: '#67e8f9', visor: '#ecfeff', trim: '#0e7490'},
];

function hashString(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getStaticReferralCode(uid: string): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let h = hashString(`orbitwiki_ref_${uid}`);
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += alphabet[h % alphabet.length];
    h = Math.floor(h / alphabet.length) || hashString(`${uid}_${i}`);
  }
  return `OW-${code}`;
}

export function getUniqueUserColor(
  uid: string,
  role: UserRole = 'user',
): {suit: string; visor: string; trim: string; isStaffShirt: boolean; isAdminCoat: boolean} {
  if (role === 'atmin') {
    // Atmin wears black shirt with red uploaded logo
    return {
      suit: '#141418',
      visor: '#fbbf24',
      trim: '#dc2626',
      isStaffShirt: true,
      isAdminCoat: false,
    };
  }
  if (role === 'admin') {
    // Admin wears white coat with red uploaded logo on back
    return {
      suit: '#f8fafc',
      visor: '#ef4444',
      trim: '#dc2626',
      isStaffShirt: false,
      isAdminCoat: true,
    };
  }
  const idx = hashString(`orbitwiki_col_${uid}`) % UNIQUE_USER_SUIT_PALETTE.length;
  return {
    ...UNIQUE_USER_SUIT_PALETTE[idx],
    isStaffShirt: false,
    isAdminCoat: false,
  };
}

export function normalizeRole(raw: unknown): UserRole {
  if (raw === 'atmin' || raw === 'admin') return raw;
  return 'user';
}

export function isSuperAdminRole(role?: UserRole | string | null): boolean {
  return role === 'atmin';
}

export function isModeratorRole(role?: UserRole | string | null): boolean {
  return role === 'atmin' || role === 'admin';
}

export function getRoleLabel(role: UserRole): string {
  if (role === 'atmin') return 'Atmin';
  if (role === 'admin') return 'Admin';
  return 'User';
}

export function normalizeTranslationText(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'this', 'that', 'from', 'are',
  'has', 'have', 'was', 'were', 'will', 'can', 'to', 'of',
  'in', 'on', 'at', 'by', 'as', 'or', 'an', 'is', 'be', 'it',
  'if', 'dan', 'yang', 'di', 'ke', 'dari', 'ini', 'itu',
]);

function stripWikiMarkup(raw: string): string {
  return raw
    // Keep inner display text from [[Target|Display]] or [[Simple]]
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, '$1')
    // Keep last visible branch of {{PLURAL:$1|one|other}} or strip templates
    .replace(/\{\{PLURAL:[^|}]+\|([^}]+)\}\}/gi, (_m, branches: string) => {
      const parts = branches.split('|').filter(Boolean);
      return parts[0] || '';
    })
    .replace(/\{\{[^}]+\}\}/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\$\d+|%[sd]/g, ' ')
    .replace(/["""'()[\]{}.,;:!?…]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanGlossaryToken(token: string): string {
  return token
    .replace(/^[^a-zA-ZéÉèÈàÀáÁìÌíÍòÒóÓùÙúÚqQ0-9]+|[^a-zA-ZéÉèÈàÀáÁìÌíÍòÒóÓùÙúÚqQ0-9'-]+$/g, '')
    .toLowerCase();
}

/**
 * Extract recurring accepted source -> Bugis translation pairs and
 * short common word/phrase glossary entries (e.g. "user : pappaké", "log in : tamaq").
 */
export function computeGlossaryStats(
  submissions: SubmissionRecord[],
  maxItems = 80,
): GlossaryEntry[] {
  const approved = submissions.filter((s) => s.status === 'approved' && (!s.langCode || s.langCode === 'bug'));
  const pairCounts = new Map<
    string,
    {
      source: string;
      bugis: string;
      count: number;
      examples: Array<{sourceText: string; translatedText: string; messageKey: string}>;
      seenMsgKeys: Set<string>;
    }
  >();

  const addPair = (srcTerm: string, bugTerm: string, sub: SubmissionRecord) => {
    const sClean = srcTerm.trim().toLowerCase();
    const bClean = bugTerm.trim().toLowerCase();
    if (!sClean || !bClean || sClean.length < 2 || bClean.length < 2) return;
    if (sClean.length > 48 || bClean.length > 60) return;
    if (/^\d+$/.test(sClean) || /^\d+$/.test(bClean)) return;
    const key = `${sClean}=>${bClean}`;
    const existing = pairCounts.get(key);
    if (existing) {
      existing.count++;
      if (existing.examples.length < 3 && !existing.seenMsgKeys.has(sub.submissionId)) {
        existing.seenMsgKeys.add(sub.submissionId);
        existing.examples.push({
          sourceText: sub.sourceText,
          translatedText: sub.translatedText,
          messageKey: sub.messageKey,
        });
      }
    } else {
      pairCounts.set(key, {
        source: sClean,
        bugis: bClean,
        count: 1,
        seenMsgKeys: new Set([sub.submissionId]),
        examples: [
          {
            sourceText: sub.sourceText,
            translatedText: sub.translatedText,
            messageKey: sub.messageKey,
          },
        ],
      });
    }
  };

  for (const s of approved) {
    const cleanSource = stripWikiMarkup(s.sourceText);
    const cleanBugis = stripWikiMarkup(s.translatedText);
    if (!cleanSource || !cleanBugis) continue;

    const srcWords = cleanSource.split(/\s+/).map(cleanGlossaryToken).filter(Boolean);
    const bugWords = cleanBugis.split(/\s+/).map(cleanGlossaryToken).filter(Boolean);
    if (!srcWords.length || !bugWords.length) continue;

    // 1. Short phrase / single-word exact pairing (e.g. "log in" -> "tamaq", "user" -> "pappaké")
    if (srcWords.length <= 3 && bugWords.length <= 3) {
      addPair(srcWords.join(' '), bugWords.join(' '), s);
    }

    // 2. Word-by-word pairing for equal-length short sentences (<= 10 words)
    if (srcWords.length >= 2 && srcWords.length === bugWords.length && srcWords.length <= 10) {
      for (let i = 0; i < srcWords.length; i++) {
        const sw = srcWords[i];
        const bw = bugWords[i];
        if (sw.length < 3 || bw.length < 2 || STOP_WORDS.has(sw)) continue;
        addPair(sw, bw, s);
      }
    }
  }

  return Array.from(pairCounts.values())
    .sort((a, b) => b.count - a.count || a.source.localeCompare(b.source))
    .slice(0, maxItems)
    .map(({source, bugis, count, examples}) => ({source, bugis, count, examples}));
}

export function buildTranslateWikiUrl(langCode: string, groupId = 'mediawiki'): string {
  const safeLang = encodeURIComponent(langCode.trim().toLowerCase() || 'bug');
  const safeGroup = encodeURIComponent(groupId.trim().toLowerCase() || 'mediawiki');
  return `https://translatewiki.net/wiki/Special:Translate?group=${safeGroup}&language=${safeLang}&filter=!translated`;
}

export function formatFriendlyFirestoreError(err: unknown): string {
  const code =
    err && typeof err === 'object' && 'code' in err ? String((err as {code?: unknown}).code || '') : '';
  const msg = err instanceof Error ? err.message : String(err);
  if (/unauthenticated/i.test(code) || /unauthenticated/i.test(msg)) {
    return 'Sesi login tidak aktif. Silakan masuk Google kembali.';
  }
  if (/permission-denied/i.test(code) || /permission|insufficient/i.test(msg)) {
    return 'Izin akses ditolak oleh server. Pastikan akun memiliki hak akses lalu muat ulang halaman.';
  }
  if (/offline|network|unavailable/i.test(code) || /offline|network|unavailable/i.test(msg)) {
    return 'Koneksi terputus. Coba tekan Kirim ulang saat online.';
  }
  return 'Gagal mengirim ke server. Silakan coba lagi.';
}

/** 2-minute TTL paired with a 30s login heartbeat for central /users.isOnline */
export const ONLINE_TTL_MS = 2 * 60 * 1000;

/** 45-second TTL paired with a 15s presence heartbeat + instant logout/pagehide offline delete */
export const PRESENCE_TTL_MS = 45 * 1000;

export function isPresenceOnline(entry: {updatedAtMs: number} | undefined, nowMs = Date.now()): boolean {
  if (!entry) return false;
  if (!entry.updatedAtMs) return true;
  return nowMs - entry.updatedAtMs <= PRESENCE_TTL_MS;
}

/** Central database online check based on /users/{uid} fields (`isOnline` + `lastSeenAt` heartbeat) */
export function isUserDocOnline(
  user: {isOnline?: boolean; lastSeenAtMs?: number} | undefined | null,
  nowMs = Date.now(),
): boolean {
  if (!user || user.isOnline !== true) return false;
  if (!user.lastSeenAtMs) return true;
  return nowMs - user.lastSeenAtMs <= ONLINE_TTL_MS;
}
