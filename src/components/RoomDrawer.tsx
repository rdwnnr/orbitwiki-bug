import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ExternalLink,
  Languages,
  Lock,
  RefreshCw,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import {getButtonLabel} from '../data/buttonLabels';
import {
  INDONESIAN_REFERENCE_LANGUAGES,
  LANGUAGES,
  LONTARA_CHIPS,
  PROJECTS,
  TARGET_LANG_OPTIONS,
  TRANSLATION_GROUP_OPTIONS,
} from '../data/presets';
import type {
  AnomalyPhase,
  CustomContent,
  LanguageOption,
  LanguageStats,
  RoomId,
  SubmissionChannel,
  SubmissionRecord,
  SubmissionSyncInfo,
  TargetLangCode,
  ThemeConfig,
  TranslationMessage,
  UiTitleKey,
} from '../types';
import {EditableText} from './EditableTextContext';
import {EditableTitle} from './EditableTitle';
import {HighlightedSourceText} from './HighlightedSourceText';
import {SumangeqGuide} from './SumangeqGuide';
import {ANOMALY_DAILY_BONUS_LIMIT, calculateSuggestedPoints} from '../utils/points';
import {buildTranslateWikiUrl} from '../utils/userUtils';

interface RoomDrawerProps {
  activeRoom: RoomId;
  theme: ThemeConfig;
  content: CustomContent;
  activeLang: LanguageOption;
  customLangCode: string;
  messages: TranslationMessage[];
  messagesLive: boolean;
  messagesLoading: boolean;
  selectedGroup: string;
  drafts: Record<string, string>;
  stats: LanguageStats;
  anomalyPhase: AnomalyPhase;
  anomalyCountdownSec: number;
  anomalyMessage: TranslationMessage | null;
  onClose: () => void;
  onChangeRoom: (room: RoomId) => void;
  onSelectLanguage: (code: string) => void;
  onChangeGroup: (groupId: string) => void;
  onChangeTargetLang?: (code: TargetLangCode) => void;
  savingGlobalFocus?: boolean;
  lontaraFontFamily?: string | null;
  onRefreshMessages: () => void;
  onSaveDraft: (
    message: TranslationMessage,
    text: string,
    fromAnomaly?: boolean,
    channel?: SubmissionChannel,
  ) => void;
  onCopyBeforeOfficial: (text: string) => void;
  onSummonAnomaly: () => void;
  onNextAnomalyMessage: () => void;
  onPauseToggle: () => void;
  anomalyPaused: boolean;
  anomalyBonusUsedToday?: number;
  isSignedIn: boolean;
  userTranslatewikiId?: string;
  mySubmissions?: SubmissionRecord[];
  syncStatusByMsg?: Record<string, SubmissionSyncInfo>;
  onOpenMyProfile?: () => void;
  onRetrySync?: (msg: TranslationMessage) => void;
  onRequestLogin: () => void;
  isAdmin: boolean;
  publicTexts?: Record<string, string>;
  onSaveTitle: (key: UiTitleKey, next: string) => void;
}

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export const RoomDrawer: React.FC<RoomDrawerProps> = ({
  activeRoom,
  theme,
  content,
  activeLang,
  customLangCode,
  messages,
  messagesLive,
  messagesLoading,
  selectedGroup,
  drafts,
  stats,
  anomalyPhase,
  anomalyCountdownSec,
  anomalyMessage,
  onClose,
  onChangeRoom,
  onSelectLanguage,
  onChangeGroup,
  onChangeTargetLang,
  savingGlobalFocus = false,
  lontaraFontFamily = null,
  onRefreshMessages,
  onSaveDraft,
  onCopyBeforeOfficial,
  onSummonAnomaly,
  onNextAnomalyMessage,
  onPauseToggle,
  anomalyPaused,
  anomalyBonusUsedToday = 0,
  isSignedIn,
  userTranslatewikiId = '',
  mySubmissions = [],
  syncStatusByMsg = {},
  onOpenMyProfile,
  onRetrySync,
  onRequestLogin,
  isAdmin,
  publicTexts = {},
  onSaveTitle,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'untranslated' | 'draft'>('untranslated');
  const [focusIndex, setFocusIndex] = useState(0);
  const [editorText, setEditorText] = useState('');
  const [anomalyInput, setAnomalyInput] = useState('');
  const [langInput, setLangInput] = useState(customLangCode);
  const [refLang, setRefLang] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('orbitwiki_ref_lang') || 'id';
      if (saved === 'none') return 'none';
      return INDONESIAN_REFERENCE_LANGUAGES.some((l) => l.code === saved) ? saved : 'id';
    } catch {
      return 'id';
    }
  });
  const [refText, setRefText] = useState<string>('');
  const [refStatus, setRefStatus] = useState<'idle' | 'loading' | 'found' | 'missing' | 'error'>('idle');
  const refCacheRef = useRef<Map<string, {status: 'found' | 'missing'; text: string}>>(new Map());

  const headingFont = theme.fontMode === 'pixel_clean' ? 'font-pixel' : 'font-sans font-bold';
  const isLontaraMode = activeLang.code === 'bug-bugi';
  const isBugis = activeLang.code === 'bug' || isLontaraMode;
  const activeGroupMeta =
    TRANSLATION_GROUP_OPTIONS.find((g) => g.id === selectedGroup) || TRANSLATION_GROUP_OPTIONS[0];
  const activeLangMeta =
    TARGET_LANG_OPTIONS.find((l) => l.code === (isLontaraMode ? 'bug-bugi' : 'bug')) ||
    TARGET_LANG_OPTIONS[0];
  const btn = (id: string) => getButtonLabel(publicTexts, id);

  const roomMeta = activeRoom === 'anomaly'
    ? {title: content.anomalyName, npc: 'Sinyal Acak · Glitch', greeting: content.anomalyGreeting}
    : {
        title: content.rooms[activeRoom].roomTitle,
        npc: content.rooms[activeRoom].npcName,
        greeting: content.rooms[activeRoom].greeting,
      };

  const filteredMessages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return messages.filter((m) => {
      const hasDraft = Boolean((drafts[m.id] || '').trim());
      if (statusFilter === 'untranslated' && hasDraft) return false;
      if (statusFilter === 'draft' && !hasDraft) return false;
      if (!q) return true;
      return (
        m.key.toLowerCase().includes(q) ||
        m.source.toLowerCase().includes(q) ||
        m.groupLabel.toLowerCase().includes(q)
      );
    });
  }, [messages, drafts, searchQuery, statusFilter]);

  const draftCountForLang = useMemo(
    () => messages.filter((m) => Boolean((drafts[m.id] || '').trim())).length,
    [messages, drafts],
  );

  const remainingEstimate = Math.max(0, stats.remaining - draftCountForLang);

  const hasTwId = Boolean(userTranslatewikiId.trim());

  const safeFocusIndex = filteredMessages.length > 0 ? Math.min(focusIndex, filteredMessages.length - 1) : 0;
  const focusedMsg = filteredMessages.length > 0 ? filteredMessages[safeFocusIndex] : null;

  // Keep focusIndex in range when filter/group changes
  useEffect(() => {
    setFocusIndex(0);
  }, [selectedGroup, statusFilter, searchQuery]);

  // Pre-fill editor when focused message changes
  useEffect(() => {
    if (!focusedMsg) {
      setEditorText('');
      return;
    }
    setEditorText(drafts[focusedMsg.id] || focusedMsg.translation || '');
  }, [focusedMsg?.id, drafts]);

  // Persist reference language choice
  useEffect(() => {
    try {
      localStorage.setItem('orbitwiki_ref_lang', refLang);
    } catch {
      // ignore storage errors
    }
  }, [refLang]);

  const activeRefMsg =
    activeRoom === 'mediawiki' ? focusedMsg : activeRoom === 'anomaly' ? anomalyMessage : null;
  const refLangOptions = useMemo(
    () => INDONESIAN_REFERENCE_LANGUAGES.filter((l) => l.code !== activeLang.code),
    [activeLang.code],
  );
  const effectiveRefLang =
    refLang === 'none' || refLangOptions.some((l) => l.code === refLang) ? refLang : 'id';

  // Load reference language translation live for the currently active message
  useEffect(() => {
    if (!activeRefMsg || !effectiveRefLang || effectiveRefLang === 'none') {
      setRefStatus('idle');
      setRefText('');
      return;
    }
    const cacheKey = `${activeRefMsg.groupId}:${activeRefMsg.key}:${effectiveRefLang}`;
    const cached = refCacheRef.current.get(cacheKey);
    if (cached) {
      setRefStatus(cached.status);
      setRefText(cached.text);
      return;
    }
    let cancelled = false;
    setRefStatus('loading');
    setRefText('');
    const params = new URLSearchParams({
      key: activeRefMsg.key,
      lang: effectiveRefLang,
      group: activeRefMsg.groupId,
    });
    // Extract base wiki title if translateUrl points to translatewiki.net/wiki/...
    const titleMatch = activeRefMsg.translateUrl.match(/\/wiki\/([^?#]+)/);
    if (titleMatch?.[1]) {
      try {
        params.set('title', decodeURIComponent(titleMatch[1]));
      } catch {
        // ignore malformed URI component
      }
    }
    fetch(`/api/tw/reference?${params.toString()}`)
      .then((res) => res.json())
      .then((data: {ok?: boolean; found?: boolean; translation?: string}) => {
        if (cancelled) return;
        if (data?.ok && data?.found && data.translation) {
          refCacheRef.current.set(cacheKey, {status: 'found', text: data.translation});
          setRefStatus('found');
          setRefText(data.translation);
        } else if (data?.ok) {
          refCacheRef.current.set(cacheKey, {status: 'missing', text: ''});
          setRefStatus('missing');
          setRefText('');
        } else {
          setRefStatus('error');
          setRefText('');
        }
      })
      .catch(() => {
        if (cancelled) return;
        setRefStatus('error');
        setRefText('');
      });
    return () => {
      cancelled = true;
    };
  }, [activeRefMsg?.id, activeRefMsg?.key, activeRefMsg?.groupId, activeRefMsg?.translateUrl, effectiveRefLang]);

  const renderRefComparator = () => {
    const refLangInfo = refLangOptions.find((l) => l.code === effectiveRefLang);
    return (
      <div
        className="space-y-1 border-t pt-2.5"
        style={{borderColor: theme.border}}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] font-medium" style={{color: theme.muted}}>
            <Languages className="h-3.5 w-3.5 shrink-0" style={{color: theme.accent}} />
            Pembanding:
          </span>
          <select
            value={effectiveRefLang}
            onChange={(e) => setRefLang(e.target.value)}
            className="max-w-full rounded px-2 py-0.5 text-[11px] font-semibold outline-none"
            style={{
              backgroundColor: theme.panel,
              color: theme.text,
              border: `1px solid ${theme.border}`,
            }}
            aria-label="Pilih bahasa pembanding Indonesia atau bahasa daerah"
          >
            <option value="none">Nonaktif</option>
            {refLangOptions.map((l) => (
              <option key={l.code} value={l.code}>
                {l.name} ({l.code})
              </option>
            ))}
          </select>
        </div>
        {effectiveRefLang !== 'none' && (
          <div className="text-xs leading-relaxed">
            {refStatus === 'loading' && (
              <span style={{color: theme.muted}}>Memuat {refLangInfo?.name || effectiveRefLang}...</span>
            )}
            {refStatus === 'found' && (
              <HighlightedSourceText
                text={refText}
                theme={theme}
                className="text-xs leading-relaxed opacity-90"
                hideInfoToggle
              />
            )}
            {refStatus === 'missing' && (
              <span style={{color: theme.muted}}>
                Belum ada terjemahan {refLangInfo?.name || effectiveRefLang}.
              </span>
            )}
            {refStatus === 'error' && (
              <span style={{color: theme.muted}}>
                Gagal memuat pembanding.
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  // ArrowLeft / ArrowRight shortcuts when not typing in an input/textarea
  useEffect(() => {
    if (activeRoom !== 'mediawiki' || filteredMessages.length <= 1) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || target?.isContentEditable) return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setFocusIndex((i) => (i <= 0 ? filteredMessages.length - 1 : i - 1));
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        setFocusIndex((i) => (i >= filteredMessages.length - 1 ? 0 : i + 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeRoom, filteredMessages.length]);

  const goPrevMessage = () => {
    if (filteredMessages.length <= 1) return;
    setFocusIndex((i) => (i <= 0 ? filteredMessages.length - 1 : i - 1));
  };

  const goNextMessage = () => {
    if (filteredMessages.length <= 1) return;
    setFocusIndex((i) => (i >= filteredMessages.length - 1 ? 0 : i + 1));
  };

  const findLatestSubmissionForMsg = (msg: TranslationMessage): SubmissionRecord | undefined =>
    mySubmissions.find((s) => s.messageKey === msg.key && s.langCode === activeLang.code);

  const handleSubmitFocused = (msg: TranslationMessage) => {
    if (!isSignedIn) {
      onRequestLogin();
      return;
    }
    const trimmed = editorText.trim();
    if (!trimmed) return;
    onSaveDraft(msg, trimmed, false);
  };

  const handleSubmitAnomaly = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isSignedIn) {
      onRequestLogin();
      return;
    }
    if (!anomalyMessage) return;
    const trimmed = anomalyInput.trim();
    if (!trimmed) return;
    onSaveDraft(anomalyMessage, trimmed, true);
    setAnomalyInput('');
  };

  const insertInlineToken = (tok: string) => {
    setEditorText((prev) => `${prev}${tok}`);
  };

  const insertAnomalyToken = (tok: string) => {
    setAnomalyInput((prev) => `${prev}${tok}`);
  };

  const headerBorderColor = activeRoom === 'anomaly' ? theme.anomalyMain : theme.border;

  return (
    <aside
      className="fixed inset-x-0 bottom-0 z-30 flex max-h-[76dvh] w-full flex-col overflow-hidden md:inset-x-auto md:right-3 md:top-14 md:bottom-3 md:max-h-none md:w-[410px] lg:w-[440px]"
      style={{
        backgroundColor: theme.panel,
        color: theme.text,
        border: `2px solid ${headerBorderColor}`,
        borderRadius: `${theme.uiRadius}px`,
        boxShadow: '0 10px 30px rgba(0,0,0,0.45)',
      }}
      aria-label={roomMeta.title}
    >
      {/* Mobile drag bar cue */}
      <div className="flex justify-center pt-2 md:hidden">
        <div className="h-1 w-10 rounded-full opacity-40" style={{backgroundColor: theme.muted}} />
      </div>

      {/* GBA Dialogue Header */}
      <div
        className="flex items-start justify-between gap-3 px-4 py-3"
        style={{borderBottom: `1px solid ${theme.border}`}}
      >
        <div className="flex min-w-0 items-center gap-2.5">
          {activeRoom === 'anomaly' && content.stationLogoUrl && (
            <img
              src={content.stationLogoUrl}
              alt=""
              className="h-9 w-9 shrink-0 rounded object-contain p-0.5"
              style={{backgroundColor: theme.surface, border: `1px solid ${theme.anomalyMain}`}}
            />
          )}
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-[11px]" style={{color: theme.muted}}>
              {activeRoom === 'anomaly' ? (
                <span>{roomMeta.npc}</span>
              ) : (
                <EditableText id={`npc_${activeRoom}`} fallback={roomMeta.npc} />
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono uppercase">{activeLang.code}</span>
            </div>
            <h2
              className={`${headingFont} mt-0.5 truncate text-base tracking-tight ${
                activeRoom === 'anomaly' ? 'anomaly-glitch-badge' : ''
              }`}
              style={{color: activeRoom === 'anomaly' ? theme.anomalyMain : theme.accent}}
            >
              <EditableTitle
                value={roomMeta.title}
                isAdmin={isAdmin}
                onSave={(next) => {
                  const key: UiTitleKey =
                    activeRoom === 'anomaly' ? 'anomalyName' : (`room_${activeRoom}` as UiTitleKey);
                  onSaveTitle(key, next);
                }}
              />
            </h2>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded transition-opacity hover:opacity-80 focus-visible:outline-2"
          style={{backgroundColor: theme.surface, color: theme.text}}
          aria-label="Tutup panel"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* NPC Greeting strip */}
      <div
        className="px-4 py-2.5 text-sm leading-relaxed"
        style={{backgroundColor: theme.surface, borderBottom: `1px solid ${theme.border}`, color: theme.text}}
      >
        <EditableText
          id={`greeting_${activeRoom}`}
          fallback={roomMeta.greeting}
          as="p"
          multiline
        />
      </div>

      {/* Scrollable Body */}
      <div className="studio-scroll flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {/* ==================== HOME / ANJUNGAN UTAMA ==================== */}
        {activeRoom === 'home' && (
          <>
            <div className="space-y-1">
              <div className="text-xs" style={{color: theme.muted}}>
                <EditableText id="home_active_lang_label" fallback="Bahasa utama aktif · Prioritas MediaWiki" />
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <div className="text-lg font-semibold">{activeLang.name}</div>
                <div className="font-mono text-sm tabular-nums" style={{color: theme.accent}}>
                  {stats.percent}% selesai
                </div>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-sm" style={{backgroundColor: theme.surface}}>
                <div
                  className="h-full transition-all duration-300"
                  style={{width: `${Math.min(100, Math.max(2, stats.percent))}%`, backgroundColor: theme.accent}}
                />
              </div>
              <div className="flex items-center gap-2 pt-1 text-xs tabular-nums" style={{color: theme.muted}}>
                <span>{stats.translated.toLocaleString('id-ID')} diterjemahkan</span>
                <span aria-hidden="true">·</span>
                <span>{remainingEstimate.toLocaleString('id-ID')} menunggu</span>
                <span aria-hidden="true">·</span>
                <span>{draftCountForLang} draf lokal</span>
              </div>
            </div>

            <div className="space-y-2 border-t pt-4" style={{borderColor: theme.border}}>
              <div className="text-xs font-medium" style={{color: theme.muted}}>
                <EditableText id="home_shortcuts_heading" fallback="Pintasan ruangan stasiun" />
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {(
                  [
                    {id: 'mediawiki' as const, title: 'Lab MediaWiki', desc: 'Terjemahkan pesan prioritas'},
                    {id: 'sumangeq' as const, title: 'Sumangeq Crew', desc: 'Panduan ejaan Latin Bugis'},
                    {id: 'languages' as const, title: 'Menara Bahasa', desc: 'Bugis (bug) & ganti bahasa'},
                    {id: 'stats' as const, title: 'Ruang Statistik', desc: 'Progres & grafik pixel'},
                    {id: 'guide' as const, title: 'Dek Panduan', desc: 'Cara kirim ke translatewiki'},
                  ]
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onChangeRoom(item.id)}
                    className="pixel-btn flex min-h-[48px] flex-col items-start px-3 py-2 text-left hover:opacity-90"
                    style={{backgroundColor: theme.surface, color: theme.text}}
                  >
                    <EditableText
                      id={`home_shortcut_${item.id}_title`}
                      fallback={item.title}
                      className="text-sm font-semibold"
                    />
                    <EditableText
                      id={`home_shortcut_${item.id}_desc`}
                      fallback={item.desc}
                      className="text-xs"
                      style={{color: theme.muted}}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 border-t pt-4" style={{borderColor: theme.border}}>
              <div className="flex items-center justify-between text-xs" style={{color: theme.muted}}>
                <span>{content.anomalyName} (siklus 5 menit)</span>
                <span className="font-mono tabular-nums" style={{color: theme.anomalyMain}}>
                  {anomalyPhase === 'asking' ? 'Menunggu jawaban' : formatClock(anomalyCountdownSec)}
                </span>
              </div>
              <button
                type="button"
                onClick={onSummonAnomaly}
                className="pixel-btn flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold"
                style={{backgroundColor: theme.accent, color: theme.accentInk}}
              >
                <Sparkles className="h-4 w-4" />
                {btn('btn_summon_anomaly')}
              </button>
            </div>
          </>
        )}

        {/* ==================== LAB MEDIAWIKI ==================== */}
        {activeRoom === 'mediawiki' && (
          <>
            {/* Global Priority Group & Script Control (Atmin interactive, Non-Atmin locked) */}
            {isAdmin ? (
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  {TRANSLATION_GROUP_OPTIONS.map((grp) => {
                    const active = selectedGroup === grp.id;
                    return (
                      <button
                        key={grp.id}
                        type="button"
                        disabled={savingGlobalFocus}
                        onClick={() => onChangeGroup(grp.id)}
                        className="whitespace-nowrap rounded px-2.5 py-1.5 text-xs font-medium transition-colors disabled:opacity-60"
                        style={{
                          backgroundColor: active ? theme.accent : theme.surface,
                          color: active ? theme.accentInk : theme.text,
                        }}
                        title={`Kunci global untuk semua pengguna: ${grp.label}`}
                      >
                        {grp.shortLabel}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={onRefreshMessages}
                    disabled={messagesLoading}
                    className="ml-auto flex items-center gap-1 rounded px-2.5 py-1.5 text-xs font-medium disabled:opacity-50"
                    style={{backgroundColor: theme.surface, color: theme.text}}
                    title="Tarik ulang pesan live dari translatewiki.net"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${messagesLoading ? 'animate-spin' : ''}`} />
                    {btn('btn_sync_messages')}
                  </button>
                </div>

                {onChangeTargetLang && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[10px] font-semibold" style={{color: theme.muted}}>
                      Target global:
                    </span>
                    {TARGET_LANG_OPTIONS.map((opt) => {
                      const active = activeLang.code === opt.code;
                      return (
                        <button
                          key={opt.code}
                          type="button"
                          disabled={savingGlobalFocus}
                          onClick={() => onChangeTargetLang(opt.code)}
                          className="inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-semibold transition-colors disabled:opacity-60"
                          style={{
                            backgroundColor: active ? theme.accent : theme.surface,
                            color: active ? theme.accentInk : theme.text,
                            border: `1px solid ${active ? theme.accent : theme.border}`,
                          }}
                        >
                          <span>{opt.shortLabel}</span>
                          {opt.code === 'bug-bugi' && (
                            <span
                              className="font-lontara text-[10px]"
                              style={lontaraFontFamily ? {fontFamily: `"${lontaraFontFamily}", sans-serif`} : undefined}
                            >
                              {opt.scriptSample}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            ) : (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div
                  className="inline-flex min-w-0 items-center gap-1.5 rounded px-2.5 py-1.5 text-xs"
                  style={{
                    backgroundColor: theme.surface,
                    color: theme.text,
                    border: `1px solid ${theme.border}`,
                  }}
                  title="Grup & aksara terjemahan dikunci secara global oleh Atmin"
                >
                  <Lock className="h-3.5 w-3.5 shrink-0" style={{color: theme.accent}} />
                  <span className="font-semibold">{activeGroupMeta.shortLabel}</span>
                  <span style={{color: theme.muted}}>·</span>
                  <span className="truncate font-semibold" style={{color: theme.accent}}>
                    {activeLangMeta.shortLabel}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onRefreshMessages}
                  disabled={messagesLoading}
                  className="flex shrink-0 items-center gap-1 rounded px-2.5 py-1.5 text-xs font-medium disabled:opacity-50"
                  style={{backgroundColor: theme.surface, color: theme.text}}
                  title="Tarik ulang pesan live dari translatewiki.net"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${messagesLoading ? 'animate-spin' : ''}`} />
                  {btn('btn_sync_messages')}
                </button>
              </div>
            )}

            <div className="flex items-center justify-between gap-2 text-xs" style={{color: theme.muted}}>
              <span>
                Sumber: {messagesLive ? 'Live translatewiki.net API' : 'Antrian kurasi MediaWiki'}
              </span>
              <div className="flex items-center gap-2">
                {isBugis && (
                  <button
                    type="button"
                    onClick={() => onChangeRoom('sumangeq')}
                    className="underline hover:opacity-100"
                    style={{color: theme.accent}}
                  >
                    Panduan Ejaan
                  </button>
                )}
                <span className="font-mono tabular-nums">{filteredMessages.length} pesan</span>
              </div>
            </div>

            {/* Search + Status Filter */}
            <div className="space-y-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 opacity-50" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Cari kunci atau teks MediaWiki..."
                  className="w-full rounded py-2 pr-3 pl-9 text-sm outline-none"
                  style={{
                    backgroundColor: theme.surface,
                    color: theme.text,
                    border: `1px solid ${theme.border}`,
                  }}
                />
              </div>
              <div className="flex items-center gap-1 rounded p-1" style={{backgroundColor: theme.surface}}>
                {(
                  [
                    {id: 'untranslated', label: 'Belum'},
                    {id: 'draft', label: 'Draf Lokal'},
                    {id: 'all', label: 'Semua'},
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setStatusFilter(tab.id)}
                    className="flex-1 whitespace-nowrap rounded px-2 py-1 text-xs font-medium"
                    style={{
                      backgroundColor: statusFilter === tab.id ? theme.panel : 'transparent',
                      color: statusFilter === tab.id ? theme.accent : theme.muted,
                    }}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Focused Single-Message Translation Card with <- / -> navigation */}
            {!focusedMsg ? (
              <div className="py-8 text-center text-sm" style={{color: theme.muted}}>
                Tidak ada pesan yang cocok pada filter ini.
              </div>
            ) : (
              (() => {
                const msg = focusedMsg;
                const saved = drafts[msg.id];
                const estWiki = calculateSuggestedPoints(msg.source, 'translatewiki', false);
                const sub = findLatestSubmissionForMsg(msg);
                const sync = syncStatusByMsg[msg.id];
                const syncLabel = (() => {
                  if (sync?.status === 'syncing') return {text: 'Mengirim ke admin...', color: '#38bdf8'};
                  if (sync?.status === 'failed') return {text: 'Gagal terkirim', color: '#f87171'};
                  if (sub?.status === 'approved') return {text: `Diterima (+${sub.awardedPoints})`, color: '#34d399'};
                  if (sub?.status === 'rejected') return {text: 'Ditolak · bisa diperbaiki', color: '#f87171'};
                  if (sub || sync?.status === 'synced') return {text: 'Terkirim · Menunggu', color: '#34d399'};
                  if (saved) return {text: isSignedIn ? 'Belum sinkron' : 'Lokal', color: theme.accent};
                  return {text: `+${estWiki.basePoints}–${estWiki.totalPoints} poin`, color: theme.muted};
                })();

                return (
                  <div className="space-y-3">
                    {/* <-  1 / N  -> Navigator */}
                    <div
                      className="flex items-center justify-between gap-2 rounded p-1.5"
                      style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
                    >
                      <button
                        type="button"
                        onClick={goPrevMessage}
                        disabled={filteredMessages.length <= 1}
                        className="pixel-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold disabled:opacity-40"
                        style={{backgroundColor: theme.panel, color: theme.text}}
                        aria-label="Pesan sebelumnya"
                      >
                        <ArrowLeft className="h-3.5 w-3.5" />
                        <span className="hidden sm:inline">{btn('btn_prev_msg')}</span>
                      </button>
                      <div className="text-center font-mono text-xs tabular-nums" style={{color: theme.accent}}>
                        {safeFocusIndex + 1} / {filteredMessages.length}
                      </div>
                      <button
                        type="button"
                        onClick={goNextMessage}
                        disabled={filteredMessages.length <= 1}
                        className="pixel-btn inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold disabled:opacity-40"
                        style={{backgroundColor: theme.panel, color: theme.text}}
                        aria-label="Pesan berikutnya"
                      >
                        <span className="hidden sm:inline">{btn('btn_next_msg')}</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    {/* Focused Card */}
                    <div
                      className="space-y-3 rounded p-3.5"
                      style={{backgroundColor: theme.surface, border: `1.5px solid ${theme.border}`}}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-mono" style={{color: theme.accent}}>
                          {msg.groupLabel} · {msg.key}
                        </span>
                        <span className="shrink-0 font-mono text-[10px] font-semibold" style={{color: syncLabel.color}}>
                          {syncLabel.text}
                        </span>
                      </div>

                      {/* Source text with colored protected syntax tokens & warning */}
                      <HighlightedSourceText
                        text={msg.source}
                        theme={theme}
                        draftText={editorText}
                        onInsertToken={isSignedIn ? (tok) => insertInlineToken(tok) : undefined}
                        className="text-[15px] font-semibold leading-relaxed"
                      />

                      <p className="text-[11px] leading-relaxed" style={{color: theme.muted}}>
                        {msg.documentation}
                      </p>

                      {sync?.status === 'failed' && (
                        <div
                          className="flex items-center justify-between gap-2 rounded px-2.5 py-1.5 text-[11px]"
                          style={{backgroundColor: 'rgba(248,113,113,0.12)', color: '#fca5a5', border: '1px solid #f87171'}}
                        >
                          <span className="min-w-0 truncate">{sync.error || 'Gagal mengirim ke admin.'}</span>
                          {onRetrySync && (
                            <button
                              type="button"
                              onClick={() => onRetrySync(msg)}
                              className="shrink-0 rounded bg-red-500/30 px-2 py-0.5 font-semibold text-white hover:opacity-90"
                            >
                              Kirim ulang
                            </button>
                          )}
                        </div>
                      )}

                      {/* Direct Focused Translation Input */}
                      <div className="space-y-2 pt-1">
                        {isLontaraMode ? (
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-semibold" style={{color: theme.accent}}>
                                Papan Aksara Lontara (bug-bugi):
                              </span>
                              <span className="text-[10px]" style={{color: theme.muted}}>
                                Ketuk untuk menyisipkan
                              </span>
                            </div>
                            <div className="flex flex-wrap gap-1">
                              {LONTARA_CHIPS.map((chip) => (
                                <button
                                  key={chip.char}
                                  type="button"
                                  onClick={() => insertInlineToken(chip.char)}
                                  className="inline-flex min-w-[30px] flex-col items-center rounded px-1.5 py-1 transition-opacity hover:opacity-85"
                                  style={{
                                    backgroundColor: theme.panel,
                                    color: theme.text,
                                    border: `1px solid ${theme.border}`,
                                  }}
                                  title={`${chip.label} (${chip.char})`}
                                >
                                  <span
                                    className="font-lontara text-sm leading-none"
                                    style={lontaraFontFamily ? {fontFamily: `"${lontaraFontFamily}", sans-serif`} : undefined}
                                  >
                                    {chip.char}
                                  </span>
                                  <span className="mt-0.5 text-[8px] font-mono" style={{color: theme.muted}}>
                                    {chip.label}
                                  </span>
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px]" style={{color: theme.muted}}>
                              Pintasan ejaan Bugis:
                            </span>
                            <div className="flex items-center gap-1">
                              {(['é', 'nng', 'nny'] as const).map((tok) => (
                                <button
                                  key={tok}
                                  type="button"
                                  onClick={() => insertInlineToken(tok)}
                                  className="rounded px-2 py-0.5 font-mono text-[11px] font-bold hover:opacity-85"
                                  style={{backgroundColor: theme.panel, color: theme.accent, border: `1px solid ${theme.border}`}}
                                >
                                  {tok}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}
                        <textarea
                          rows={3}
                          value={editorText}
                          onChange={(e) => setEditorText(e.target.value)}
                          placeholder={
                            isLontaraMode
                              ? 'Tulis terjemahan dalam Aksara Lontara (ᨅᨔ ᨕᨘᨁᨗ)...'
                              : `Tulis terjemahan ${activeLang.name}...`
                          }
                          className="w-full rounded p-2.5 text-sm font-lontara outline-none"
                          style={{
                            backgroundColor: theme.panel,
                            color: theme.text,
                            border: `1.5px solid ${theme.accent}`,
                            ...(isLontaraMode && lontaraFontFamily
                              ? {fontFamily: `"${lontaraFontFamily}", sans-serif`, fontSize: '16px'}
                              : {}),
                          }}
                        />
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            {isSignedIn ? (
                              <button
                                type="button"
                                onClick={() => handleSubmitFocused(msg)}
                                disabled={!editorText.trim()}
                                className="pixel-btn inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap px-3 py-2 text-xs font-bold disabled:opacity-50"
                                style={{backgroundColor: theme.accent, color: theme.accentInk}}
                              >
                                <Check className="h-3.5 w-3.5" />
                                {btn('btn_translate')}
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={onRequestLogin}
                                className="pixel-btn inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap px-3 py-2 text-xs font-bold"
                                style={{backgroundColor: theme.accent, color: theme.accentInk}}
                              >
                                {btn('btn_login_to_save')}
                              </button>
                            )}
                            {!isSignedIn || hasTwId ? (
                              <a
                                href={msg.translateUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => {
                                  const trimmed = editorText.trim();
                                  if (isSignedIn && trimmed) {
                                    onCopyBeforeOfficial(trimmed);
                                    onSaveDraft(msg, trimmed, false, 'translatewiki');
                                  }
                                }}
                                className="pixel-btn inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap px-3 py-2 text-xs font-semibold"
                                style={{backgroundColor: theme.panel, color: theme.text, borderColor: theme.accent}}
                              >
                                {btn('btn_send_wiki')}
                                <ExternalLink className="h-3.5 w-3.5" />
                              </a>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onOpenMyProfile?.()}
                                className="pixel-btn inline-flex flex-1 items-center justify-center gap-1.5 whitespace-nowrap px-3 py-2 text-xs font-semibold"
                                style={{backgroundColor: theme.panel, color: theme.accent, borderColor: theme.accent}}
                              >
                                {btn('btn_profile_tw_id')}
                              </button>
                            )}
                          </div>
                          <p className="text-[11px]" style={{color: theme.muted}}>
                            {hasTwId
                              ? 'Tekan ← / → untuk berpindah pesan. Masuk antrean tinjauan admin sebelum poin ditambahkan.'
                              : 'Tanpa ID translatewiki.net, terjemahan disimpan ke antrean admin sebagai draf saja.'}
                          </p>
                        </div>

                        {/* Compact reference comparator positioned below Bugis translation box */}
                        {renderRefComparator()}
                      </div>
                    </div>
                  </div>
                );
              })()
            )}

            {/* Other Open Source Projects below MediaWiki priority */}
            <div className="space-y-2 border-t pt-4" style={{borderColor: theme.border}}>
              <div className="text-xs font-medium" style={{color: theme.muted}}>
                Proyek terbuka lain di translatewiki.net
              </div>
              <div className="space-y-2">
                {PROJECTS.filter((p) => p.category === 'open_source').map((proj) => (
                  <a
                    key={proj.id}
                    href={proj.twUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-3 rounded px-3 py-2 text-sm transition-opacity hover:opacity-85"
                    style={{backgroundColor: theme.surface, color: theme.text}}
                  >
                    <div className="min-w-0">
                      <div className="font-medium">{proj.name}</div>
                      <div className="truncate text-xs" style={{color: theme.muted}}>{proj.description}</div>
                    </div>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-60" />
                  </a>
                ))}
              </div>
            </div>
          </>
        )}

        {/* ==================== MENARA BAHASA ==================== */}
        {activeRoom === 'languages' && (
          <>
            <div className="space-y-2">
              <div className="text-xs" style={{color: theme.muted}}>Bahasa target saat ini</div>
              <div className="rounded px-3 py-3" style={{backgroundColor: theme.surface}}>
                <div className="flex items-baseline justify-between gap-2">
                  <div className="text-base font-semibold">{activeLang.name}</div>
                  <span className="font-mono text-xs" style={{color: theme.accent}}>{activeLang.code}</span>
                </div>
                <div className="mt-0.5 text-sm font-lontara" style={{color: theme.muted}}>
                  {activeLang.nativeName}
                </div>
                {activeLang.scriptNote && (
                  <div className="mt-2 text-xs leading-relaxed" style={{color: theme.muted}}>
                    {activeLang.scriptNote}
                  </div>
                )}
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium" style={{color: theme.muted}}>
                Bahasa lain (dialihkan langsung ke translatewiki.net)
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {LANGUAGES.map((lang) => {
                  const isBugLang = lang.code === 'bug' || lang.code === 'bug-bugi';
                  if (isBugLang) {
                    const isCurrentActive = activeLang.code === lang.code;
                    return (
                      <button
                        key={lang.code}
                        type="button"
                        onClick={() => onSelectLanguage(lang.code)}
                        className="flex min-h-[44px] items-center justify-between gap-2 rounded px-3 py-2 text-left transition-opacity hover:opacity-90"
                        style={{
                          backgroundColor: isCurrentActive ? theme.accent : theme.surface,
                          color: isCurrentActive ? theme.accentInk : theme.text,
                          border: `1px solid ${isCurrentActive ? theme.accent : theme.border}`,
                        }}
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold">
                            {lang.name}{isCurrentActive ? ' · Aktif Global' : ''}
                          </div>
                          <div
                            className="truncate text-xs font-lontara"
                            style={{
                              color: isCurrentActive ? theme.accentInk : theme.muted,
                              opacity: isCurrentActive ? 0.9 : 1,
                              ...(lang.code === 'bug-bugi' && lontaraFontFamily
                                ? {fontFamily: `"${lontaraFontFamily}", sans-serif`}
                                : {}),
                            }}
                          >
                            {lang.nativeName}
                          </div>
                        </div>
                        <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs tabular-nums">
                          {!isAdmin && !isCurrentActive && <Lock className="h-3 w-3 opacity-60" />}
                          {lang.code}
                        </span>
                      </button>
                    );
                  }
                  return (
                    <a
                      key={lang.code}
                      href={buildTranslateWikiUrl(lang.code)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-[44px] items-center justify-between gap-2 rounded px-3 py-2 text-left transition-opacity hover:opacity-90"
                      style={{
                        backgroundColor: theme.surface,
                        color: theme.text,
                      }}
                    >
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold">{lang.name}</div>
                        <div className="truncate text-xs font-lontara" style={{color: theme.muted}}>
                          {lang.nativeName}
                        </div>
                      </div>
                      <span className="inline-flex shrink-0 items-center gap-1 font-mono text-xs" style={{color: theme.accent}}>
                        {lang.code}
                        <ExternalLink className="h-3 w-3" />
                      </span>
                    </a>
                  );
                })}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const cleaned = langInput.trim().toLowerCase();
                if (/^[a-z]{2,3}(-[a-z0-9]{2,8})*$/.test(cleaned)) {
                  if (cleaned === 'bug' || cleaned === 'bug-bugi') {
                    onSelectLanguage(cleaned);
                  } else {
                    window.open(buildTranslateWikiUrl(cleaned), '_blank', 'noopener,noreferrer');
                  }
                }
              }}
              className="space-y-2 border-t pt-4"
              style={{borderColor: theme.border}}
            >
              <label className="block text-xs font-medium" style={{color: theme.muted}}>
                Buka kode bahasa lain langsung di translatewiki.net
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={langInput}
                  onChange={(e) => setLangInput(e.target.value)}
                  placeholder="mis. mak, id, jv, gor, ja"
                  className="flex-1 rounded px-3 py-2 font-mono text-sm outline-none"
                  style={{
                    backgroundColor: theme.surface,
                    color: theme.text,
                    border: `1px solid ${theme.border}`,
                  }}
                />
                <button
                  type="submit"
                  className="pixel-btn inline-flex items-center gap-1 px-4 py-2 text-xs font-semibold"
                  style={{backgroundColor: theme.accent, color: theme.accentInk}}
                >
                  Buka
                  <ExternalLink className="h-3 w-3" />
                </button>
              </div>
            </form>
          </>
        )}

        {/* ==================== RUANG STATISTIK ==================== */}
        {activeRoom === 'stats' && (
          <>
            <div className="flex items-center justify-between text-xs" style={{color: theme.muted}}>
              <span>MediaWiki Core · {activeLang.name} ({activeLang.code})</span>
              <span>{stats.isLive ? 'Data Live' : 'Data Estimasi'}</span>
            </div>

            <div className="grid grid-cols-2 gap-3">
              {[
                {label: 'Total pesan', value: stats.total.toLocaleString('id-ID')},
                {label: 'Diterjemahkan', value: stats.translated.toLocaleString('id-ID')},
                {label: 'Menunggu', value: remainingEstimate.toLocaleString('id-ID')},
                {label: 'Draf lokal', value: String(draftCountForLang)},
              ].map((m) => (
                <div key={m.label} className="rounded px-3 py-2.5" style={{backgroundColor: theme.surface}}>
                  <div className="text-xs" style={{color: theme.muted}}>{m.label}</div>
                  <div className="mt-0.5 font-mono text-xl font-semibold tabular-nums" style={{color: theme.text}}>
                    {m.value}
                  </div>
                </div>
              ))}
            </div>

            <div className="space-y-3 border-t pt-4" style={{borderColor: theme.border}}>
              <div className="text-xs font-medium" style={{color: theme.muted}}>
                <EditableText id="stats_projects_heading" fallback="Progres proyek MediaWiki & ekosistem" /> ({activeLang.code})
              </div>
              {PROJECTS.slice(0, 6).map((p) => {
                const pct = p.translatedPercent[activeLang.code] ?? (activeLang.code === 'bug' ? 12 : 25);
                return (
                  <div key={p.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium">{p.name}</span>
                      <span className="font-mono tabular-nums" style={{color: theme.accent}}>
                        {pct}%
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-sm" style={{backgroundColor: theme.surface}}>
                      <div
                        className="h-full"
                        style={{
                          width: `${Math.min(100, pct)}%`,
                          backgroundColor: p.category === 'mediawiki' ? theme.accent : theme.anomalyMain,
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}

        {/* ==================== DEK PANDUAN ==================== */}
        {activeRoom === 'guide' && (
          <div className="space-y-4 text-sm leading-relaxed">
            {[
              {
                id: 'guide_step_1',
                step: '01. Pilih pesan MediaWiki yang belum diterjemahkan',
                desc: 'Mulai dari Lab MediaWiki atau tunggu pertanyaan Anomali setiap 5 menit untuk menuntaskan string prioritas satu per satu.',
              },
              {
                id: 'guide_step_2',
                step: '02. Pertahankan variabel & format wiki',
                desc: 'Jangan mengubah kode seperti $1, {{SITENAME}}, atau {{PLURAL:...}} agar antarmuka Wikipedia Bugis tidak rusak.',
              },
              {
                id: 'guide_step_3',
                step: '03. Kirim resmi ke translatewiki.net (atau simpan draf)',
                desc: 'Gunakan tombol utama "Kirim resmi ke translatewiki.net" untuk mengirim langsung dengan akunmu. Jika belum ingin membuat akun, simpan terjemahanmu sebagai draf lokal terlebih dahulu.',
              },
            ].map((item) => (
              <div key={item.id} className="space-y-1 border-b pb-3" style={{borderColor: theme.border}}>
                <div className="font-semibold" style={{color: theme.accent}}>
                  <EditableText id={`${item.id}_title`} fallback={item.step} />
                </div>
                <EditableText
                  id={`${item.id}_desc`}
                  fallback={item.desc}
                  as="p"
                  multiline
                  className="text-xs leading-relaxed"
                  style={{color: theme.muted}}
                />
              </div>
            ))}
            <a
              href={`https://translatewiki.net/wiki/Special:LanguageStats/${encodeURIComponent(activeLang.code)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="pixel-btn inline-flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold"
              style={{backgroundColor: theme.accent, color: theme.accentInk}}
            >
              Buka Statistik Resmi ({activeLang.code})
              <ExternalLink className="h-4 w-4" />
            </a>
          </div>
        )}

        {/* ==================== SUMANGEQ CREW / PEMANDU LATIN BUGIS ==================== */}
        {activeRoom === 'sumangeq' && (
          <SumangeqGuide theme={theme} onGoTranslate={() => onChangeRoom('mediawiki')} />
        )}

        {/* ==================== ANOMALI GLITCH (PERTANYAAN 5 MENIT) ==================== */}
        {activeRoom === 'anomaly' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-xs">
              <span style={{color: theme.anomalyMain}}>
                {anomalyPhase === 'calm'
                  ? 'Sinyal stabil sementara'
                  : anomalyPhase === 'asking'
                    ? 'Bertanya pesan belum diterjemahkan'
                    : 'Berkeliaran mencari pesan'}
              </span>
              <span className="font-mono tabular-nums" style={{color: theme.text}}>
                {formatClock(anomalyCountdownSec)}
              </span>
            </div>

            {anomalyMessage ? (
              <form onSubmit={handleSubmitAnomaly} className="space-y-3">
                <div
                  className="space-y-2 rounded p-3"
                  style={{
                    backgroundColor: theme.surface,
                    border: `1px solid ${theme.anomalyMain}`,
                  }}
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-mono" style={{color: theme.anomalyMain}}>
                    <span className="truncate">{anomalyMessage.groupLabel} · {anomalyMessage.key}</span>
                    <span className="shrink-0">
                      {anomalyMessage.isRevision ? 'REVISI' : activeLang.code}
                    </span>
                  </div>
                  {anomalyMessage.isRevision && (
                    <div
                      className="rounded px-2 py-1 text-[11px] font-medium"
                      style={{backgroundColor: `${theme.accent}22`, color: theme.accent}}
                    >
                      Mode Revisi: perbaiki terjemahan lama untuk poin bonus jika diterima!
                    </div>
                  )}
                  <HighlightedSourceText
                    text={anomalyMessage.source}
                    theme={theme}
                    draftText={anomalyInput}
                    onInsertToken={isSignedIn ? (tok) => insertAnomalyToken(tok) : undefined}
                    className="text-base font-semibold leading-snug"
                  />
                  {anomalyMessage.isRevision && anomalyMessage.translation && (
                    <div className="rounded px-2.5 py-1.5 text-xs font-lontara" style={{backgroundColor: theme.panel, color: theme.text}}>
                      <span className="font-sans text-[10px] opacity-70">Terjemahan saat ini: </span>
                      {anomalyMessage.translation}
                    </div>
                  )}
                  <p className="text-xs leading-relaxed" style={{color: theme.muted}}>
                    {anomalyMessage.documentation}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <label className="block text-xs font-medium" style={{color: theme.muted}}>
                      Terjemahan {activeLang.name} ({activeLang.code})
                    </label>
                    <div className="flex items-center gap-1">
                      {(['é', 'nng', 'nny'] as const).map((tok) => (
                        <button
                          key={tok}
                          type="button"
                          onClick={() => insertAnomalyToken(tok)}
                          className="rounded px-2 py-0.5 font-mono text-[11px] font-bold hover:opacity-85"
                          style={{backgroundColor: theme.surface, color: theme.accent, border: `1px solid ${theme.border}`}}
                        >
                          {tok}
                        </button>
                      ))}
                    </div>
                  </div>
                  <textarea
                    rows={3}
                    value={anomalyInput}
                    onChange={(e) => setAnomalyInput(e.target.value)}
                    placeholder={`Ketik padanan "${anomalyMessage.source.slice(0, 28)}..." dalam ${activeLang.name}`}
                    className="w-full rounded p-3 text-sm font-lontara outline-none"
                    style={{
                      backgroundColor: theme.surface,
                      color: theme.text,
                      border: `1px solid ${theme.border}`,
                    }}
                  />
                </div>

                <div className="space-y-2">
                  <div
                    className="flex flex-wrap items-center justify-between gap-2 rounded px-2.5 py-1.5 text-[11px]"
                    style={{
                      backgroundColor: theme.surface,
                      border: `1px solid ${anomalyBonusUsedToday < ANOMALY_DAILY_BONUS_LIMIT ? theme.anomalyMain : theme.border}`,
                      color: anomalyBonusUsedToday < ANOMALY_DAILY_BONUS_LIMIT ? theme.anomalyMain : theme.muted,
                    }}
                  >
                    <span>
                      {anomalyBonusUsedToday < ANOMALY_DAILY_BONUS_LIMIT
                        ? `Bonus Anomali hari ini: ${anomalyBonusUsedToday}/${ANOMALY_DAILY_BONUS_LIMIT}`
                        : `Kuota bonus Anomali hari ini habis (${ANOMALY_DAILY_BONUS_LIMIT}/${ANOMALY_DAILY_BONUS_LIMIT}) — poin normal tetap dihitung`}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono" style={{color: theme.anomalyMain}}>
                    {(() => {
                      const bonusOk = anomalyBonusUsedToday < ANOMALY_DAILY_BONUS_LIMIT;
                      const rev = anomalyMessage.isRevision ? 3 : 0;
                      const drafPts = calculateSuggestedPoints(anomalyMessage.source, 'draft', bonusOk).totalPoints + rev;
                      const wikiPts = calculateSuggestedPoints(anomalyMessage.source, 'translatewiki', bonusOk).totalPoints + rev;
                      return `Estimasi poin: +${drafPts} (draf) · +${wikiPts} (kirim wiki)${bonusOk ? '' : ' · tanpa bonus Anomali'}`;
                    })()}
                  </div>
                  {!isSignedIn || hasTwId ? (
                    <a
                      href={anomalyMessage.translateUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => {
                        const trimmed = anomalyInput.trim();
                        if (isSignedIn && trimmed) {
                          onCopyBeforeOfficial(trimmed);
                          onSaveDraft(anomalyMessage, trimmed, true, 'translatewiki');
                          setAnomalyInput('');
                        }
                      }}
                      className="pixel-btn flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold"
                      style={{backgroundColor: theme.accent, color: theme.accentInk}}
                    >
                      {btn('btn_anomaly_send')}
                      <ExternalLink className="h-4 w-4" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onOpenMyProfile?.()}
                      className="pixel-btn flex w-full items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold"
                      style={{backgroundColor: theme.surface, color: theme.accent, borderColor: theme.accent}}
                    >
                      {btn('btn_profile_tw_id')}
                    </button>
                  )}

                  <div className="flex flex-wrap items-center gap-2">
                    {isSignedIn ? (
                      <button
                        type="submit"
                        disabled={!anomalyInput.trim()}
                        className="pixel-btn flex flex-1 items-center justify-center gap-2 px-3 py-2 text-xs font-semibold disabled:opacity-50"
                        style={{backgroundColor: theme.surface, color: theme.text}}
                      >
                        <Check className="h-3.5 w-3.5" />
                        {btn('btn_anomaly_draft')}
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onRequestLogin}
                        className="pixel-btn flex flex-1 items-center justify-center gap-2 px-3 py-2 text-xs font-semibold"
                        style={{backgroundColor: theme.surface, color: theme.muted}}
                      >
                        {btn('btn_login_to_save')}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onNextAnomalyMessage}
                      className="pixel-btn flex items-center gap-1 px-3 py-2 text-xs font-medium"
                      style={{backgroundColor: theme.surface, color: theme.text}}
                    >
                      {btn('btn_anomaly_skip')}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="text-[11px]" style={{color: theme.muted}}>
                    <EditableText id="anomaly_review_note" fallback="Poin dihitung setelah ditinjau admin." />{' '}
                    {!isSignedIn && (
                      <button type="button" onClick={onRequestLogin} className="underline" style={{color: theme.accent}}>
                        Masuk Google dulu
                      </button>
                    )}
                  </p>
                  {renderRefComparator()}
                </div>

                <div className="flex items-center justify-between pt-1 text-xs" style={{color: theme.muted}}>
                  <button type="button" onClick={onPauseToggle} className="underline">
                    {anomalyPaused ? 'Lanjutkan timer 5m' : 'Jeda timer'}
                  </button>
                </div>
              </form>
            ) : (
              <EditableText
                id="anomaly_empty_state"
                fallback="Semua pesan pada antrian saat ini sudah memiliki draf lokal. Coba sinkronkan pesan baru dari Lab MediaWiki!"
                as="p"
                multiline
                className="py-6 text-center text-sm"
                style={{color: theme.muted}}
              />
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
