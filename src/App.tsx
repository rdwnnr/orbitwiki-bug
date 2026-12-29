import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  Award,
  Ban,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  ClipboardList,
  Gift,
  HelpCircle,
  Info,
  Languages,
  LogIn,
  LogOut,
  MessageSquare,
  Music,
  Palette,
  ShieldCheck,
  Trophy,
  User as UserIcon,
  Users,
  VolumeX,
} from 'lucide-react';
import {onAuthStateChanged, signInWithPopup, signOut, type User as FirebaseUser} from 'firebase/auth';
import {
  Timestamp,
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {AboutModal} from './components/AboutModal';
import {AdminReportDashboard} from './components/AdminReportDashboard';
import {ChatDrawer, buildChatThreadId, getSortedParticipants} from './components/ChatDrawer';
import {CustomizerPanel} from './components/CustomizerPanel';
import {EditableText, EditableTextProvider} from './components/EditableTextContext';
import {EditableTitle} from './components/EditableTitle';
import {GlossaryModal} from './components/GlossaryModal';
import {LeaderboardModal} from './components/LeaderboardModal';
import {MadingModal} from './components/MadingModal';
import {NewUserTutorialModal} from './components/NewUserTutorialModal';
import {PromoRewardModal} from './components/PromoRewardModal';
import {RewardsAdminDrawer, type RewardsTab} from './components/RewardsAdminDrawer';
import {RoomDrawer} from './components/RoomDrawer';
import {StationCanvas, type VirtualInput} from './components/StationCanvas';
import {UiSuggestionsModal} from './components/UiSuggestionsModal';
import {UsersProfileModal} from './components/UsersProfileModal';
import {
  DEFAULT_CONTENT,
  DEFAULT_THEME,
  LANGUAGES,
  PALETTE_PRESETS,
  TARGET_LANG_OPTIONS,
  TRANSLATION_GROUP_OPTIONS,
  getFallbackMessages,
  normalizeTargetLangCode,
  normalizeTranslationGroup,
} from './data/presets';
import {getButtonLabel} from './data/buttonLabels';
import {
  ADMIN_EMAIL,
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from './firebase';
import type {
  AnomalyPhase,
  CampaignPeriod,
  ChatMessage,
  ChatThread,
  CustomContent,
  CustomizerTab,
  Direction,
  EventReport,
  LanguageOption,
  LanguageStats,
  LocalDraftMeta,
  LontaraFontConfig,
  MadingCategory,
  MadingPost,
  PlayerPose,
  PresenceEntry,
  RoomId,
  StudioSnapshot,
  SubmissionChannel,
  SubmissionRecord,
  SubmissionSyncInfo,
  TargetLangCode,
  ThemeConfig,
  TranslationGroupId,
  TranslationMessage,
  UiSuggestionCategory,
  UiSuggestionStatus,
  UiTitleKey,
  UiTitles,
  UiTranslationSuggestion,
  UserProfile,
  UserRole,
} from './types';
import {playSfx} from './utils/audio';
import {buildCssSnippet, buildStandaloneHtml, downloadTextFile} from './utils/export';
import {
  applyCustomLontaraFont,
  applyCustomLontaraMacaFont,
  isValidLontaraFontConfig,
} from './utils/font';
import {startDreamcoreMusic, stopDreamcoreMusic} from './utils/music';
import {
  ANOMALY_DAILY_BONUS_LIMIT,
  DEFAULT_PRIZE_VALUE_IDR,
  DEFAULT_TARGET_POINTS,
  calculateSuggestedPoints,
  formatIdr,
  getLocalDayStartMs,
  sanitizeId,
} from './utils/points';
import {
  hydrateThemeFromRemote,
  serializeGlobalTheme,
  toGlobalThemePayload,
} from './utils/theme';
import {
  ONLINE_TTL_MS,
  REFERRAL_BONUS_POINTS,
  REFERRAL_TARGET_TRANSLATIONS,
  buildTranslateWikiUrl,
  computeGlossaryStats,
  formatFriendlyFirestoreError,
  getStaticReferralCode,
  getUniqueUserColor,
  isPresenceOnline,
  isUserDocOnline,
  normalizeRole,
  normalizeTranslationText,
} from './utils/userUtils';

const STORAGE_KEY_STUDIO = 'orbitwiki_bugis_studio_v1';
const STORAGE_KEY_LANG = 'orbitwiki_bugis_lang_v1';
const STORAGE_KEY_DRAFTS = 'orbitwiki_bugis_drafts_v1';
const STORAGE_KEY_DRAFT_META = 'orbitwiki_bugis_draft_meta_v1';
const SESSION_KEY_PROMO = 'orbitwiki_promo_seen_v1';
const REVISION_BONUS_POINTS = 3;

const ALLOWED_UI_TITLE_KEYS: UiTitleKey[] = [
  'navTranslate',
  'navRewards',
  'navLanguages',
  'navAdmin',
  'promoBadge',
  'rewardsDrawerTitle',
  'ctaStart',
  'promoCta',
  'anomalyName',
  'room_home',
  'room_mediawiki',
  'room_languages',
  'room_stats',
  'room_guide',
  'room_sumangeq',
];

function sanitizeUiTitles(raw: unknown): UiTitles {
  const out: UiTitles = {};
  if (!raw || typeof raw !== 'object') return out;
  const src = raw as Record<string, unknown>;
  for (const key of ALLOWED_UI_TITLE_KEYS) {
    const val = src[key];
    if (typeof val === 'string') {
      const trimmed = val.trim().slice(0, 60);
      if (trimmed) out[key] = trimmed;
    }
  }
  return out;
}

const FALLBACK_CAMPAIGN: CampaignPeriod = {
  id: 'periode-aktif',
  title: 'Periode Perdana',
  prizeName: 'Kaus OrbitWiki Bugis',
  prizeValueIdr: DEFAULT_PRIZE_VALUE_IDR,
  targetPoints: DEFAULT_TARGET_POINTS,
  periodStart: '',
  periodEnd: '',
  description:
    'Kumpulkan 2.211 poin dari terjemahan MediaWiki yang disetujui admin untuk mendapatkan 1 kaus senilai Rp150.000.',
  imageUrl: '',
  isActive: true,
};

function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function loadInitialStudio(): StudioSnapshot {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_STUDIO);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<StudioSnapshot>;
      if (parsed.theme && parsed.content) {
        const savedRooms = parsed.content.rooms || ({} as Partial<CustomContent['rooms']>);
        return {
          theme: {...DEFAULT_THEME, ...parsed.theme},
          content: {
            ...DEFAULT_CONTENT,
            ...parsed.content,
            rooms: {
              home: {...DEFAULT_CONTENT.rooms.home, ...(savedRooms.home || {})},
              mediawiki: {...DEFAULT_CONTENT.rooms.mediawiki, ...(savedRooms.mediawiki || {})},
              languages: {...DEFAULT_CONTENT.rooms.languages, ...(savedRooms.languages || {})},
              stats: {...DEFAULT_CONTENT.rooms.stats, ...(savedRooms.stats || {})},
              guide: {...DEFAULT_CONTENT.rooms.guide, ...(savedRooms.guide || {})},
              sumangeq: {...DEFAULT_CONTENT.rooms.sumangeq, ...(savedRooms.sumangeq || {})},
            },
          },
          customCss: typeof parsed.customCss === 'string' ? parsed.customCss : '',
        };
      }
    }
  } catch {
    // ignore storage errors
  }
  return {theme: DEFAULT_THEME, content: DEFAULT_CONTENT, customCss: ''};
}

function loadInitialLang(): string {
  // Aplikasi ini eksklusif untuk Bahasa Bugis (bug); bahasa lain diarahkan langsung ke translatewiki.net
  return 'bug';
}

function loadInitialDrafts(): Record<string, Record<string, string>> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DRAFTS);
    if (raw) return JSON.parse(raw) as Record<string, Record<string, string>>;
  } catch {
    // ignore
  }
  return {};
}

function loadInitialDraftMeta(): Record<string, Record<string, LocalDraftMeta>> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_DRAFT_META);
    if (raw) return JSON.parse(raw) as Record<string, Record<string, LocalDraftMeta>>;
  } catch {
    // ignore
  }
  return {};
}

function tsToMs(val: unknown): number {
  if (val && typeof (val as {toMillis?: () => number}).toMillis === 'function') {
    return (val as {toMillis: () => number}).toMillis();
  }
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  return 0;
}

function mapUserDoc(uidFallback: string, d: Record<string, unknown>): UserProfile {
  const uid = String(d.uid || uidFallback);
  return {
    uid,
    displayName: String(d.displayName || 'Kontributor'),
    photoUrl: String(d.photoUrl || ''),
    role: normalizeRole(d.role),
    approvedPoints: Number(d.approvedPoints) || 0,
    approvedCount: Number(d.approvedCount) || 0,
    dialect: typeof d.dialect === 'string' ? d.dialect : '',
    translatewikiId: typeof d.translatewikiId === 'string' ? d.translatewikiId : '',
    referralCode:
      typeof d.referralCode === 'string' && d.referralCode.trim()
        ? d.referralCode.trim().toUpperCase()
        : getStaticReferralCode(uid),
    referredByCode: typeof d.referredByCode === 'string' ? d.referredByCode : '',
    referredByUid: typeof d.referredByUid === 'string' ? d.referredByUid : '',
    referralRewarded: Boolean(d.referralRewarded),
    isOnline: Boolean(d.isOnline),
    lastSeenAtMs: tsToMs(d.lastSeenAt),
    isBlocked: Boolean(d.isBlocked),
  };
}

export default function App() {
  const initialStudio = useMemo(() => loadInitialStudio(), []);
  const [theme, setTheme] = useState<ThemeConfig>(initialStudio.theme);
  const [content, setContent] = useState<CustomContent>(initialStudio.content);
  const [customCss, setCustomCss] = useState<string>(initialStudio.customCss);

  // Undo / Redo stacks
  const [historyPast, setHistoryPast] = useState<StudioSnapshot[]>([]);
  const [historyFuture, setHistoryFuture] = useState<StudioSnapshot[]>([]);

  // Language & translation state (globally locked by atmin: bug/bug-bugi + MediaWiki group)
  const [langCode, setLangCode] = useState<TargetLangCode>(() => normalizeTargetLangCode(loadInitialLang()));
  const [selectedGroup, setSelectedGroup] = useState<TranslationGroupId>('mediawiki');
  const [savingGlobalFocus, setSavingGlobalFocus] = useState(false);
  const [messages, setMessages] = useState<TranslationMessage[]>(() =>
    getFallbackMessages(normalizeTargetLangCode(loadInitialLang()), 'mediawiki'),
  );
  const [messagesLive, setMessagesLive] = useState(false);
  const [messagesLoading, setMessagesLoading] = useState(false);
  const [draftsByLang, setDraftsByLang] = useState<Record<string, Record<string, string>>>(loadInitialDrafts);
  const [draftMetaByLang, setDraftMetaByLang] = useState<Record<string, Record<string, LocalDraftMeta>>>(
    loadInitialDraftMeta,
  );
  const [syncStatusByMsg, setSyncStatusByMsg] = useState<Record<string, SubmissionSyncInfo>>({});
  const [stats, setStats] = useState<LanguageStats>(() => {
    const info = LANGUAGES.find((l) => l.code === 'bug')!;
    return {
      total: info.sampleTotal,
      translated: info.sampleTranslated,
      fuzzy: 48,
      proofread: 312,
      remaining: info.sampleTotal - info.sampleTranslated,
      percent: info.sampleCompletion,
      isLive: false,
    };
  });

  // Firebase Auth, Rewards, Submissions & Admin state
  const [authReady, setAuthReady] = useState(false);
  const [authLoading, setAuthLoading] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [campaigns, setCampaigns] = useState<CampaignPeriod[]>([FALLBACK_CAMPAIGN]);
  const [leaderboard, setLeaderboard] = useState<UserProfile[]>([]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>([]);
  const [onlineUsers, setOnlineUsers] = useState<PresenceEntry[]>([]);
  const [eventReports, setEventReports] = useState<EventReport[]>([]);
  const [mySubmissions, setMySubmissions] = useState<SubmissionRecord[]>([]);
  const [allSubmissions, setAllSubmissions] = useState<SubmissionRecord[]>([]);

  // UI & game interaction state
  const [activeRoom, setActiveRoom] = useState<RoomId | null>(null);
  const [nearEntity, setNearEntity] = useState<RoomId | null>(null);
  const [customizerOpen, setCustomizerOpen] = useState(false);
  const [customizerTab, setCustomizerTab] = useState<CustomizerTab>('theme');
  const [rewardsOpen, setRewardsOpen] = useState(false);
  const [rewardsTab, setRewardsTab] = useState<RewardsTab>('prize');
  const [adminReportOpen, setAdminReportOpen] = useState(false);
  const [adminSubsLoading, setAdminSubsLoading] = useState(false);
  const [adminSubsError, setAdminSubsError] = useState<string | null>(null);
  const presenceWarnedRef = useRef(false);
  const [usersModalOpen, setUsersModalOpen] = useState(false);
  const [selectedProfileUid, setSelectedProfileUid] = useState<string | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [chatThreads, setChatThreads] = useState<ChatThread[]>([]);
  const [chatSelectedThreadId, setChatSelectedThreadId] = useState<string | null>(null);
  const [chatPendingPeer, setChatPendingPeer] = useState<{uid: string; displayName: string; role: UserRole} | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatMessagesLoading, setChatMessagesLoading] = useState(false);
  const [chatSending, setChatSending] = useState(false);
  const [chatLastReadByThread, setChatLastReadByThread] = useState<Record<string, number>>(() => {
    try {
      const raw = localStorage.getItem('orbitwiki_chat_last_read');
      return raw ? (JSON.parse(raw) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });
  const presenceLoadedRef = useRef(false);
  const chatThreadsRef = useRef<ChatThread[]>([]);
  const onlineUsersRef = useRef<PresenceEntry[]>([]);
  const allUsersRef = useRef<UserProfile[]>([]);
  const purgedTempThreadsRef = useRef<Set<string>>(new Set());
  const idTokenRef = useRef<string>('');
  const isLeavingRef = useRef<boolean>(false);
  const exitBeaconSentRef = useRef<boolean>(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);
  const tutorialAutoShownUidRef = useRef<string | null>(null);
  const [teleportTarget, setTeleportTarget] = useState<{room: RoomId; nonce: number} | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [promoOpen, setPromoOpen] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(SESSION_KEY_PROMO) !== '1';
    } catch {
      return true;
    }
  });
  const [musicPlaying, setMusicPlaying] = useState(false);

  // Stop generative music cleanly on unmount
  useEffect(() => {
    return () => {
      stopDreamcoreMusic();
    };
  }, []);

  // Anomaly glitch character state (asks every 5 minutes by default)
  const [anomalyPhase, setAnomalyPhase] = useState<AnomalyPhase>('searching');
  const [anomalyCountdownSec, setAnomalyCountdownSec] = useState<number>(initialStudio.theme.anomalyIntervalSec);
  const [anomalyPaused, setAnomalyPaused] = useState(false);
  const [anomalyMessageId, setAnomalyMessageId] = useState<string | null>(null);
  const [anomalyRevisionOverride, setAnomalyRevisionOverride] = useState<TranslationMessage | null>(null);
  const [showAnomalyBanner, setShowAnomalyBanner] = useState(false);

  const [savingGlobalTheme, setSavingGlobalTheme] = useState(false);
  const [publishedThemeJson, setPublishedThemeJson] = useState<string>(() =>
    serializeGlobalTheme(DEFAULT_THEME),
  );
  const [publishedStationName, setPublishedStationName] = useState<string>(DEFAULT_CONTENT.stationName);
  const [uiTitles, setUiTitles] = useState<UiTitles>({});
  const [publicTexts, setPublicTexts] = useState<Record<string, string>>({});
  const [lontaraFont, setLontaraFont] = useState<LontaraFontConfig | null>(null);
  const [lontaraFontFamily, setLontaraFontFamily] = useState<string | null>(null);
  const [lontaraMacaFont, setLontaraMacaFont] = useState<LontaraFontConfig | null>(null);
  const [lontaraMacaFontFamily, setLontaraMacaFontFamily] = useState<string | null>(null);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const [totalUsersCount, setTotalUsersCount] = useState<number | null>(null);
  const [showStaffInLeaderboard, setShowStaffInLeaderboard] = useState<boolean>(true);
  const [glossaryOpen, setGlossaryOpen] = useState(false);
  const [glossarySubs, setGlossarySubs] = useState<SubmissionRecord[]>([]);
  const [glossaryLoading, setGlossaryLoading] = useState(true);
  const [madingOpen, setMadingOpen] = useState(false);
  const [madingPosts, setMadingPosts] = useState<MadingPost[]>([]);
  const [madingLoading, setMadingLoading] = useState(true);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [uiSuggestionsOpen, setUiSuggestionsOpen] = useState(false);
  const [uiSuggestions, setUiSuggestions] = useState<UiTranslationSuggestion[]>([]);
  const [uiSuggestionsLoading, setUiSuggestionsLoading] = useState(true);
  const [nearBoard, setNearBoard] = useState<'mading' | 'leaderboard' | null>(null);
  const [hudOnlineTick, setHudOnlineTick] = useState(0);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(e.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAccountMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKey);
    };
  }, [accountMenuOpen]);

  const virtualInputRef = useRef<VirtualInput>({up: false, down: false, left: false, right: false});
  const toastTimerRef = useRef<number | null>(null);
  const soundEnabledRef = useRef<boolean>(initialStudio.theme.soundEnabled);
  const lastPublishedThemeRef = useRef<ThemeConfig | null>(null);
  const uiTitlesRef = useRef<UiTitles>({});
  const lontaraFontRef = useRef<LontaraFontConfig | null>(null);
  const lontaraMacaFontRef = useRef<LontaraFontConfig | null>(null);
  const lastPresenceSentRef = useRef<{sig: string; metaSig: string; at: number}>({
    sig: '',
    metaSig: '',
    at: 0,
  });
  const customizerOpenRef = useRef<boolean>(false);
  const isAtminRef = useRef<boolean>(false);
  const hasUnsavedGlobalRef = useRef<boolean>(false);
  const autoSyncedUidRef = useRef<string | null>(null);
  const mySubsLoadedForUidRef = useRef<string | null>(null);
  const playerPosRef = useRef<{x: number; y: number; z: number; dir: Direction; pose: PlayerPose}>({
    x: 240,
    y: 147,
    z: 147,
    dir: 'down',
    pose: 'idle',
  });
  const presenceRemoteSigRef = useRef<string>('');

  // 3-tier role hierarchy:
  // atmin (super admin: full settings, theme, font, text edit, campaigns, event reset, role switch)
  // admin (moderator: regular user + view reports & approve/reject translations)
  // user (regular contributor)
  const isAtmin = useMemo(() => {
    if (!firebaseUser) return false;
    const isBootAtmin =
      Boolean(firebaseUser.emailVerified) &&
      firebaseUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();
    return isBootAtmin || userProfile?.role === 'atmin';
  }, [firebaseUser, userProfile]);

  const isReviewer = useMemo(() => {
    if (!firebaseUser) return false;
    return isAtmin || userProfile?.role === 'admin';
  }, [firebaseUser, isAtmin, userProfile]);

  const isBlockedUser = useMemo(() => {
    if (!firebaseUser || isAtmin) return false;
    return Boolean(userProfile?.isBlocked);
  }, [firebaseUser, isAtmin, userProfile?.isBlocked]);

  const showStaffInLeaderboardRef = useRef<boolean>(true);
  useEffect(() => {
    showStaffInLeaderboardRef.current = showStaffInLeaderboard;
  }, [showStaffInLeaderboard]);

  const selectedGroupRef = useRef<TranslationGroupId>('mediawiki');
  useEffect(() => {
    selectedGroupRef.current = selectedGroup;
  }, [selectedGroup]);

  const langCodeRef = useRef<TargetLangCode>('bug');
  useEffect(() => {
    langCodeRef.current = langCode;
  }, [langCode]);

  const stationSettingsHydratedRef = useRef(false);

  // Periodically refresh online staff HUD TTL check every 15s
  useEffect(() => {
    const id = window.setInterval(() => setHudOnlineTick((n) => n + 1), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const onlineStaffList = useMemo(() => {
    const now = Date.now();
    const source = allUsers.length > 0 ? allUsers : leaderboard;
    return source
      .filter((u) => (u.role === 'atmin' || u.role === 'admin') && isUserDocOnline(u, now))
      .sort((a, b) => (a.role === b.role ? a.displayName.localeCompare(b.displayName) : a.role === 'atmin' ? -1 : 1));
  }, [allUsers, leaderboard, hudOnlineTick]);

  const displayedLeaderboard = useMemo(() => {
    const source = allUsers.length > 0 ? allUsers : leaderboard;
    const filtered = showStaffInLeaderboard
      ? source
      : source.filter((u) => u.role !== 'atmin' && u.role !== 'admin');
    return [...filtered]
      .sort((a, b) => b.approvedPoints - a.approvedPoints || a.displayName.localeCompare(b.displayName))
      .slice(0, 20);
  }, [allUsers, leaderboard, showStaffInLeaderboard]);

  const glossaryEntries = useMemo(
    () => computeGlossaryStats(glossarySubs, 150),
    [glossarySubs],
  );

  // Immediately exit restricted drawers/modals if account becomes blocked
  useEffect(() => {
    if (!isBlockedUser) return;
    setActiveRoom(null);
    setRewardsOpen(false);
    setCustomizerOpen(false);
    setAdminReportOpen(false);
    setChatOpen(false);
    setTutorialOpen(false);
    setPromoOpen(false);
    setShowAnomalyBanner(false);
  }, [isBlockedUser]);

  // Apply admin-edited NPC names (publicTexts['npc_<room>']) seamlessly across Canvas, RoomDrawer, and Prompts
  const displayContent = useMemo<CustomContent>(() => {
    const nextRooms = {...content.rooms};
    (['home', 'mediawiki', 'languages', 'stats', 'guide', 'sumangeq'] as const).forEach((rid) => {
      const override = publicTexts[`npc_${rid}`];
      if (override && override.trim()) {
        nextRooms[rid] = {...nextRooms[rid], npcName: override.trim()};
      }
    });
    return {
      ...content,
      rooms: nextRooms,
    };
  }, [content, publicTexts]);

  const anomalyBonusUsedToday = useMemo(() => {
    if (!firebaseUser) return 0;
    const dayStart = getLocalDayStartMs();
    return mySubmissions.filter(
      (s) => s.fromAnomaly && s.status !== 'rejected' && s.createdAtMs >= dayStart,
    ).length;
  }, [firebaseUser, mySubmissions]);

  // Auto-open new user tutorial once after Google login if not completed yet (wait for promo modal to close first)
  useEffect(() => {
    if (!authReady || !firebaseUser || !userProfile || promoOpen || isBlockedUser) return;
    if (tutorialAutoShownUidRef.current === firebaseUser.uid) return;
    const storageKey = `orbitwiki_tutorial_done_${firebaseUser.uid}`;
    let seen = false;
    try {
      seen = localStorage.getItem(storageKey) === '1';
    } catch {
      seen = false;
    }
    if (!seen || !userProfile.dialect?.trim()) {
      tutorialAutoShownUidRef.current = firebaseUser.uid;
      if (!seen) {
        setTutorialOpen(true);
      }
    }
  }, [authReady, firebaseUser, userProfile, promoOpen, isBlockedUser]);

  const markTutorialDone = useCallback(() => {
    if (firebaseUser) {
      try {
        localStorage.setItem(`orbitwiki_tutorial_done_${firebaseUser.uid}`, '1');
      } catch {
        // ignore storage errors
      }
    }
  }, [firebaseUser]);

  const currentThemeJson = useMemo(() => serializeGlobalTheme(theme), [theme]);
  const hasUnsavedGlobal =
    currentThemeJson !== publishedThemeJson ||
    (content.stationName.trim() || 'OrbitWiki') !== (publishedStationName.trim() || 'OrbitWiki');

  useEffect(() => {
    soundEnabledRef.current = theme.soundEnabled;
  }, [theme.soundEnabled]);

  useEffect(() => {
    customizerOpenRef.current = customizerOpen;
    isAtminRef.current = isAtmin;
    hasUnsavedGlobalRef.current = hasUnsavedGlobal;
  }, [customizerOpen, isAtmin, hasUnsavedGlobal]);

  // Close super-admin-only theme editor immediately if user is no longer atmin
  useEffect(() => {
    if (!isAtmin && customizerOpen) {
      setCustomizerOpen(false);
      if (lastPublishedThemeRef.current) {
        setTheme({...lastPublishedThemeRef.current, soundEnabled: soundEnabledRef.current});
      }
    }
  }, [isAtmin, customizerOpen]);

  const activeCampaign: CampaignPeriod = useMemo(() => {
    const active = campaigns.find((c) => c.isActive);
    return active || campaigns[0] || FALLBACK_CAMPAIGN;
  }, [campaigns]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  const activeLang: LanguageOption = useMemo(() => {
    const found = LANGUAGES.find((l) => l.code === langCode);
    if (found) return found;
    return {
      code: langCode,
      name: `Bahasa (${langCode})`,
      nativeName: langCode.toUpperCase(),
      region: 'Kustom',
      sampleCompletion: 0,
      sampleTranslated: 0,
      sampleTotal: 3200,
    };
  }, [langCode]);

  const currentDrafts = useMemo(() => draftsByLang[langCode] || {}, [draftsByLang, langCode]);

  // Apply root CSS tokens & dark/light class
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', !theme.isLight);
    root.style.setProperty('--station-bg', theme.bg);
    root.style.setProperty('--station-panel', theme.panel);
    root.style.setProperty('--station-surface', theme.surface);
    root.style.setProperty('--station-border', theme.border);
    root.style.setProperty('--station-text', theme.text);
    root.style.setProperty('--station-muted', theme.muted);
    root.style.setProperty('--station-accent', theme.accent);
    root.style.setProperty('--station-accent-ink', theme.accentInk);
    root.style.setProperty('--station-anomaly', theme.anomalyMain);
    root.style.setProperty('--station-anomaly-alt', theme.anomalyAlt);
    root.style.setProperty('--ui-radius', `${theme.uiRadius}px`);
  }, [theme]);

  // Persist studio config, active language, and drafts locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_STUDIO, JSON.stringify({theme, content, customCss}));
    } catch {
      // ignore quota
    }
  }, [theme, content, customCss]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_LANG, langCode);
    } catch {
      // ignore
    }
  }, [langCode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_DRAFTS, JSON.stringify(draftsByLang));
    } catch {
      // ignore
    }
  }, [draftsByLang]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_DRAFT_META, JSON.stringify(draftMetaByLang));
    } catch {
      // ignore
    }
  }, [draftMetaByLang]);

  // Sync Firebase Auth state & ensure user profile + private PII doc exist
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      setAuthReady(true);
      if (!fbUser) {
        isLeavingRef.current = false;
        exitBeaconSentRef.current = false;
        idTokenRef.current = '';
        presenceWarnedRef.current = false;
        lastPresenceSentRef.current = {sig: '', metaSig: '', at: 0};
        setUserProfile(null);
        setMySubmissions([]);
        setAllSubmissions([]);
        setSyncStatusByMsg({});
        autoSyncedUidRef.current = null;
        mySubsLoadedForUidRef.current = null;
        return;
      }
      isLeavingRef.current = false;
      exitBeaconSentRef.current = false;
      void fbUser
        .getIdToken()
        .then((tok) => {
          idTokenRef.current = tok;
        })
        .catch(() => {});
      const uid = fbUser.uid;
      const isBootAtmin =
        Boolean(fbUser.emailVerified) &&
        fbUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();
      const displayName = (fbUser.displayName || fbUser.email?.split('@')[0] || 'Kontributor').slice(0, 80);
      const photoUrl = (fbUser.photoURL || '').slice(0, 500);
      const email = (fbUser.email || '').slice(0, 160);
      const defaultRefCode = getStaticReferralCode(uid);

      try {
        const userRef = doc(db, 'users', uid);
        const snap = await getDoc(userRef);
        if (!snap.exists()) {
          await setDoc(userRef, {
            uid,
            displayName,
            photoUrl,
            role: isBootAtmin ? 'atmin' : 'user',
            approvedPoints: 0,
            approvedCount: 0,
            dialect: '',
            translatewikiId: '',
            referralCode: defaultRefCode,
            referredByCode: '',
            referredByUid: '',
            referralRewarded: false,
            isOnline: true,
            lastSeenAt: serverTimestamp(),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          const data = snap.data();
          const shouldPromote = isBootAtmin && data.role !== 'atmin';
          const needsRefCode = typeof data.referralCode !== 'string' || !data.referralCode.trim();
          const patch: Record<string, unknown> = {
            isOnline: true,
            lastSeenAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          if (shouldPromote) {
            patch.role = 'atmin';
            patch.displayName = displayName;
            patch.photoUrl = photoUrl;
          }
          if (needsRefCode) {
            patch.referralCode = defaultRefCode;
          }
          await updateDoc(userRef, patch);
        }
      } catch (error) {
        console.warn('Gagal menyinkronkan profil pengguna:', error);
      }

      if (email) {
        try {
          const privRef = doc(db, 'users', uid, 'private', 'info');
          const privSnap = await getDoc(privRef);
          if (!privSnap.exists()) {
            await setDoc(privRef, {
              uid,
              email,
              createdAt: serverTimestamp(),
              updatedAt: serverTimestamp(),
            });
          }
        } catch (error) {
          console.warn('Gagal menyinkronkan info privat:', error);
        }
      }
    });
    return unsub;
  }, []);

  // Live listener for current user's public profile (reflects role/points/dialect/wikiId in real time)
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const uid = firebaseUser.uid;
    const unsub = onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (snap.exists()) {
          setUserProfile(mapUserDoc(uid, snap.data() as Record<string, unknown>));
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${uid}`);
      },
    );
    return unsub;
  }, [authReady, firebaseUser]);

  // Live global station settings listener (logo, name & theme colors for all visitors)
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'settings', 'station'),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        const remoteLogo = typeof d.stationLogoUrl === 'string' ? d.stationLogoUrl : '';
        const remoteName = typeof d.stationName === 'string' && d.stationName.trim() ? d.stationName.trim() : '';

        if (remoteName) {
          setPublishedStationName(remoteName);
        }

        const remoteTitles = sanitizeUiTitles(d.uiTitles);
        uiTitlesRef.current = remoteTitles;
        setUiTitles(remoteTitles);

        const remoteShowStaff = d.showStaffInLeaderboard !== false;
        showStaffInLeaderboardRef.current = remoteShowStaff;
        setShowStaffInLeaderboard(remoteShowStaff);

        const remoteGroup = normalizeTranslationGroup(d.activeTranslationGroup);
        const remoteLang = normalizeTargetLangCode(d.activeLangCode);
        const prevGroup = selectedGroupRef.current;
        const prevLang = langCodeRef.current;
        const groupChanged = remoteGroup !== prevGroup;
        const langChanged = remoteLang !== prevLang;

        if (groupChanged) {
          selectedGroupRef.current = remoteGroup;
          setSelectedGroup(remoteGroup);
        }
        if (langChanged) {
          langCodeRef.current = remoteLang;
          setLangCode(remoteLang);
        }
        if (stationSettingsHydratedRef.current && (groupChanged || langChanged)) {
          const grpLabel =
            TRANSLATION_GROUP_OPTIONS.find((g) => g.id === remoteGroup)?.label || remoteGroup;
          const langLabel =
            TARGET_LANG_OPTIONS.find((l) => l.code === remoteLang)?.label || remoteLang;
          showToast(`Fokus global diubah atmin: ${grpLabel} · ${langLabel}.`);
        }
        stationSettingsHydratedRef.current = true;

        setContent((prev) => {
          const nextRooms = {...prev.rooms};
          (['home', 'mediawiki', 'languages', 'stats', 'guide', 'sumangeq'] as const).forEach((rid) => {
            const override = remoteTitles[`room_${rid}`];
            if (override) {
              nextRooms[rid] = {...nextRooms[rid], roomTitle: override};
            }
          });
          return {
            ...prev,
            stationLogoUrl: remoteLogo || undefined,
            stationName:
              remoteName && !(isAtminRef.current && customizerOpenRef.current && hasUnsavedGlobalRef.current)
                ? remoteName
                : prev.stationName,
            anomalyName: remoteTitles.anomalyName || prev.anomalyName,
            rooms: nextRooms,
          };
        });

        if (d.theme) {
          const remoteTheme = hydrateThemeFromRemote(d.theme, soundEnabledRef.current);
          if (remoteTheme) {
            const remoteJson = serializeGlobalTheme(remoteTheme);
            lastPublishedThemeRef.current = remoteTheme;
            setPublishedThemeJson(remoteJson);
            if (!(isAtminRef.current && customizerOpenRef.current && hasUnsavedGlobalRef.current)) {
              setTheme(remoteTheme);
            }
          }
        }

        const remoteFont = isValidLontaraFontConfig(d.lontaraFont) ? d.lontaraFont : null;
        const prevFont = lontaraFontRef.current;
        const fontChanged =
          (remoteFont?.dataUrl || '') !== (prevFont?.dataUrl || '') ||
          (remoteFont?.name || '') !== (prevFont?.name || '');
        if (fontChanged) {
          lontaraFontRef.current = remoteFont;
          setLontaraFont(remoteFont);
          void applyCustomLontaraFont(remoteFont)
            .then((fam) => setLontaraFontFamily(fam))
            .catch((err) => {
              console.warn('Gagal memuat font Lontara kustom:', err);
            });
        }
      },
      (error) => {
        // Ignore transient offline reads; log real permission/config issues
        console.warn('Global station settings listener:', error);
      },
    );
    return unsub;
  }, []);

  // Live listener for dedicated Font Lontara Maca document (/settings/lontaraMaca)
  useEffect(() => {
    const unsub = onSnapshot(
      doc(db, 'settings', 'lontaraMaca'),
      (snap) => {
        const d = snap.exists() ? snap.data() : null;
        const remoteMaca =
          d && isValidLontaraFontConfig({name: d.name, format: d.format, dataUrl: d.dataUrl})
            ? {name: d.name, format: d.format, dataUrl: d.dataUrl}
            : null;
        const prevMaca = lontaraMacaFontRef.current;
        const macaChanged =
          (remoteMaca?.dataUrl || '') !== (prevMaca?.dataUrl || '') ||
          (remoteMaca?.name || '') !== (prevMaca?.name || '');
        if (macaChanged) {
          lontaraMacaFontRef.current = remoteMaca;
          setLontaraMacaFont(remoteMaca);
          void applyCustomLontaraMacaFont(remoteMaca)
            .then((fam) => setLontaraMacaFontFamily(fam))
            .catch((err) => {
              console.warn('Gagal memuat font Lontara Maca:', err);
            });
        }
      },
      (error) => {
        console.warn('Global Lontara Maca listener:', error);
      },
    );
    return unsub;
  }, []);

  // Live listener for admin-edited public titles and body paragraphs (/texts)
  useEffect(() => {
    const q = query(collection(db, 'texts'), where('isPublic', '==', true), limit(150));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const next: Record<string, string> = {};
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          if (typeof d.text === 'string' && d.text.trim()) {
            next[docSnap.id] = d.text;
          }
        });
        setPublicTexts(next);
      },
      (error) => {
        console.warn('Global public texts listener:', error);
      },
    );
    return unsub;
  }, []);

  // Live listener for online players (/presence) — filter & sort by updatedAt so Firestore rules allow list
  useEffect(() => {
    const q = query(
      collection(db, 'presence'),
      where('updatedAt', '>', Timestamp.fromMillis(0)),
      orderBy('updatedAt', 'desc'),
      limit(50),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows: PresenceEntry[] = snap.docs.map((docSnap) => {
          const d = docSnap.data({serverTimestamps: 'estimate'});
          const role = normalizeRole(d.role);
          const uid = String(d.uid || docSnap.id);
          const palette = getUniqueUserColor(uid, role);
          const dirRaw = d.dir;
          const dir: Direction =
            dirRaw === 'up' || dirRaw === 'down' || dirRaw === 'left' || dirRaw === 'right' ? dirRaw : 'down';
          const yVal = Number(d.y);
          const safeY = Number.isFinite(yVal) ? yVal : 147;
          const zRaw = Number(d.z);
          const safeZ = Number.isFinite(zRaw) ? zRaw : safeY;
          const moving = Boolean(d.moving);
          const poseRaw = d.pose;
          const pose: PlayerPose =
            poseRaw === 'interact' || poseRaw === 'walk' || poseRaw === 'idle'
              ? poseRaw
              : moving
                ? 'walk'
                : 'idle';
          return {
            uid,
            displayName: String(d.displayName || 'Kontributor'),
            role,
            suitColor: typeof d.suitColor === 'string' && d.suitColor.startsWith('#') ? d.suitColor : palette.suit,
            dialect: typeof d.dialect === 'string' ? d.dialect : '',
            x: Number.isFinite(Number(d.x)) ? Number(d.x) : 240,
            y: safeY,
            z: safeZ,
            dir,
            moving,
            pose,
            updatedAtMs: tsToMs(d.updatedAt),
          };
        });
        presenceLoadedRef.current = true;
        // Always update ref immediately so StationCanvas renders latest remote coordinates at 60fps
        onlineUsersRef.current = rows;
        // Avoid triggering full App re-renders when only our own high-frequency (x,z) coordinate echoed
        const selfUid = auth.currentUser?.uid || '';
        const structuralSig = rows
          .map((r) =>
            r.uid === selfUid
              ? `${r.uid}:${r.displayName}:${r.role}:${r.dialect}`
              : `${r.uid}:${r.displayName}:${r.role}:${r.dialect}:${r.x}:${r.z ?? r.y}:${r.dir}:${r.pose ?? ''}`,
          )
          .join('|');
        if (structuralSig !== presenceRemoteSigRef.current) {
          presenceRemoteSigRef.current = structuralSig;
          setOnlineUsers(rows);
        }
      },
      (error) => {
        console.warn('Presence listener error:', error);
      },
    );
    const pruneId = window.setInterval(() => {
      const now = Date.now();
      const filtered = onlineUsersRef.current.filter((p) => isPresenceOnline(p, now));
      if (filtered.length !== onlineUsersRef.current.length) {
        onlineUsersRef.current = filtered;
        setOnlineUsers(filtered);
      }
    }, 5_000);
    return () => {
      unsub();
      window.clearInterval(pruneId);
    };
  }, []);

  // Broadcast own presence immediately on sign-in, throttled ~85ms while moving, and removed cleanly on logout/close
  const writeOwnPresence = useCallback(
    (
      pos: {x: number; y: number; z?: number; dir: Direction; moving: boolean; pose?: PlayerPose},
      force = false,
      overrideUser?: FirebaseUser,
    ) => {
      if (isLeavingRef.current) return;
      const targetUser = overrideUser || firebaseUser;
      if (!targetUser) return;
      const uid = targetUser.uid;
      const isOverrideAtmin =
        Boolean(targetUser.emailVerified) &&
        targetUser.email?.toLowerCase() === ADMIN_EMAIL.toLowerCase();
      const role: UserRole = isAtmin || isOverrideAtmin ? 'atmin' : userProfile?.role === 'admin' ? 'admin' : 'user';
      const palette = getUniqueUserColor(uid, role);
      const displayName =
        (userProfile?.displayName || targetUser.displayName || targetUser.email?.split('@')[0] || 'Kontributor').slice(
          0,
          60,
        ) || 'Kontributor';
      const dialect = (userProfile?.dialect || '').slice(0, 40);
      const safeX = Math.max(0, Math.min(600, Math.round(pos.x * 10) / 10));
      const safeY = Math.max(0, Math.min(400, Math.round(pos.y * 10) / 10));
      const safeZ = Math.max(
        0,
        Math.min(400, Math.round((typeof pos.z === 'number' && Number.isFinite(pos.z) ? pos.z : safeY) * 10) / 10),
      );
      const pose: PlayerPose = pos.pose || (pos.moving ? 'walk' : 'idle');
      const moving = Boolean(pos.moving);
      const metaSig = `${displayName}|${role}|${dialect}|${pos.dir}|${moving ? 1 : 0}|${pose}`;
      const sig = `${metaSig}|${safeX}|${safeZ}`;
      const now = Date.now();
      const elapsed = now - lastPresenceSentRef.current.at;

      if (!force) {
        // Dedupe unchanged state until next keepalive window
        if (sig === lastPresenceSentRef.current.sig && elapsed < 14_000) return;
        // Enforce ~75ms server write throttle when only coordinates changed
        if (metaSig === lastPresenceSentRef.current.metaSig && elapsed < 75) return;
      }
      const hadSelf = onlineUsersRef.current.some((p) => p.uid === uid);
      const metaChanged = metaSig !== lastPresenceSentRef.current.metaSig;
      lastPresenceSentRef.current = {sig, metaSig, at: now};

      // Optimistically update local presence ref immediately; only trigger React state when needed
      const optimisticEntry: PresenceEntry = {
        uid,
        displayName,
        role,
        suitColor: palette.suit,
        dialect,
        x: safeX,
        y: safeY,
        z: safeZ,
        dir: pos.dir,
        moving,
        pose,
        updatedAtMs: now,
      };
      const next = [optimisticEntry, ...onlineUsersRef.current.filter((p) => p.uid !== uid)];
      onlineUsersRef.current = next;
      if (force || !hadSelf || metaChanged) {
        setOnlineUsers(next);
      }

      void setDoc(doc(db, 'presence', uid), {
        uid,
        displayName,
        role,
        suitColor: palette.suit,
        dialect,
        x: safeX,
        y: safeY,
        z: safeZ,
        dir: pos.dir,
        moving,
        pose,
        updatedAt: serverTimestamp(),
      }).catch((err) => {
        console.warn('Gagal update presence:', err);
        if (!presenceWarnedRef.current) {
          presenceWarnedRef.current = true;
          showToast(`Status online gagal disinkronkan: ${formatFriendlyFirestoreError(err)}`);
        }
      });
    },
    [firebaseUser, isAtmin, userProfile?.displayName, userProfile?.role, userProfile?.dialect, showToast],
  );

  useEffect(() => {
    chatThreadsRef.current = chatThreads;
  }, [chatThreads]);

  useEffect(() => {
    onlineUsersRef.current = onlineUsers;
  }, [onlineUsers]);

  useEffect(() => {
    allUsersRef.current = allUsers;
  }, [allUsers]);

  const deleteTempChatThread = useCallback(async (threadId: string) => {
    if (!firebaseUser) return;
    if (purgedTempThreadsRef.current.has(threadId)) return;
    purgedTempThreadsRef.current.add(threadId);
    try {
      const msgSnap = await getDocs(query(collection(db, 'chats', threadId, 'messages'), limit(100)));
      const batch = writeBatch(db);
      msgSnap.docs.forEach((d) => batch.delete(d.ref));
      batch.delete(doc(db, 'chats', threadId));
      await batch.commit();
      setChatSelectedThreadId((cur) => (cur === threadId ? null : cur));
    } catch (err) {
      console.warn('Gagal hapus chat sementara:', err);
      purgedTempThreadsRef.current.delete(threadId);
    }
  }, [firebaseUser]);

  // Live listener for own chat threads (/chats)
  useEffect(() => {
    if (!authReady || !firebaseUser) {
      setChatThreads([]);
      setChatSelectedThreadId(null);
      setChatPendingPeer(null);
      setChatMessages([]);
      return;
    }
    const q = query(
      collection(db, 'chats'),
      where('participants', 'array-contains', firebaseUser.uid),
      limit(40),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows: ChatThread[] = snap.docs
          .map((docSnap) => {
            const d = docSnap.data();
            const pArr = Array.isArray(d.participants) ? d.participants.map(String) : [];
            const pA = String(d.participantA || pArr[0] || '');
            const pB = String(d.participantB || pArr[1] || '');
            return {
              threadId: String(d.threadId || docSnap.id),
              participants: [pA, pB] as [string, string],
              participantA: pA,
              participantB: pB,
              participantAName: String(d.participantAName || 'Kontributor'),
              participantBName: String(d.participantBName || 'Kontributor'),
              participantARole: normalizeRole(d.participantARole),
              participantBRole: normalizeRole(d.participantBRole),
              isTemporary: Boolean(d.isTemporary),
              lastMessage: String(d.lastMessage || ''),
              lastSenderId: String(d.lastSenderId || ''),
              createdAtMs: tsToMs(d.createdAt),
              updatedAtMs: tsToMs(d.updatedAt),
            };
          })
          .sort((a, b) => b.updatedAtMs - a.updatedAtMs);
        setChatThreads(rows);
      },
      (err) => {
        console.warn('Chat threads listener error:', err);
      },
    );
    return () => unsub();
  }, [authReady, firebaseUser]);

  // Auto-purge stale temporary user↔user threads when the peer is offline and both went offline across sessions
  useEffect(() => {
    if (!authReady || !firebaseUser || !presenceLoadedRef.current || chatThreads.length === 0) return;
    const now = Date.now();
    const freshOnline = new Set<string>();
    onlineUsers.forEach((p) => {
      if (isPresenceOnline(p, now)) freshOnline.add(p.uid);
    });
    chatThreads.forEach((t) => {
      if (!t.isTemporary) return;
      const peerUid = t.participantA === firebaseUser.uid ? t.participantB : t.participantA;
      if (!freshOnline.has(peerUid) && t.updatedAtMs > 0 && now - t.updatedAtMs > ONLINE_TTL_MS) {
        void deleteTempChatThread(t.threadId);
      }
    });
  }, [authReady, firebaseUser, chatThreads, onlineUsers, deleteTempChatThread]);

  // Live listener for messages inside the active chat thread
  useEffect(() => {
    if (!chatOpen || !firebaseUser || !chatSelectedThreadId) {
      setChatMessages([]);
      setChatMessagesLoading(false);
      return;
    }
    setChatMessagesLoading(true);
    const q = query(
      collection(db, 'chats', chatSelectedThreadId, 'messages'),
      orderBy('createdAt', 'desc'),
      limit(40),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows: ChatMessage[] = snap.docs
          .map((dSnap) => {
            const d = dSnap.data();
            return {
              messageId: String(d.messageId || dSnap.id),
              senderId: String(d.senderId || ''),
              senderName: String(d.senderName || 'Kontributor'),
              senderRole: normalizeRole(d.senderRole),
              text: String(d.text || ''),
              isTemporary: Boolean(d.isTemporary),
              createdAtMs: tsToMs(d.createdAt),
            };
          })
          .reverse();
        setChatMessages(rows);
        setChatMessagesLoading(false);
        const nowMs = Date.now();
        setChatLastReadByThread((prev) => {
          const next = {...prev, [chatSelectedThreadId]: nowMs};
          try {
            localStorage.setItem('orbitwiki_chat_last_read', JSON.stringify(next));
          } catch {
            // ignore storage errors
          }
          return next;
        });
      },
      (err) => {
        console.warn('Chat messages listener error:', err);
        setChatMessagesLoading(false);
      },
    );
    return () => unsub();
  }, [chatOpen, firebaseUser, chatSelectedThreadId]);

  const unreadChatCount = useMemo(() => {
    if (!firebaseUser) return 0;
    return chatThreads.filter((t) => {
      if (!t.lastSenderId || t.lastSenderId === firebaseUser.uid) return false;
      const lastRead = chatLastReadByThread[t.threadId] || 0;
      return t.updatedAtMs > lastRead;
    }).length;
  }, [chatThreads, chatLastReadByThread, firebaseUser]);

  const handleStartChatWithPeer = useCallback(
    (peer: {uid: string; displayName: string; role: UserRole}) => {
      if (!firebaseUser) {
        showToast('Masuk Google terlebih dahulu untuk mulai chat.');
        return;
      }
      if (isBlockedUser) {
        showToast('Akun dalam mode inspect (dibatasi Atmin). Chat dinonaktifkan.');
        return;
      }
      if (peer.uid === firebaseUser.uid) return;
      const existingThreadId = buildChatThreadId(firebaseUser.uid, peer.uid);
      const exists = chatThreadsRef.current.some((t) => t.threadId === existingThreadId);
      setUsersModalOpen(false);
      setSelectedProfileUid(null);
      setActiveRoom(null);
      setRewardsOpen(false);
      setCustomizerOpen(false);
      setChatOpen(true);
      if (exists) {
        setChatPendingPeer(null);
        setChatSelectedThreadId(existingThreadId);
      } else {
        setChatSelectedThreadId(null);
        setChatPendingPeer(peer);
      }
      playSfx('open', theme.soundEnabled);
    },
    [firebaseUser, isBlockedUser, theme.soundEnabled, showToast],
  );

  const handleSendChatMessage = useCallback(
    async (rawText: string): Promise<boolean> => {
      if (!firebaseUser || !userProfile) {
        showToast('Masuk Google untuk mengirim pesan.');
        return false;
      }
      if (isBlockedUser) {
        showToast('Akun dalam mode inspect (dibatasi Atmin). Tidak dapat mengirim pesan.');
        return false;
      }
      const clean = rawText.trim().slice(0, 500);
      if (!clean) return false;

      const activeThread = chatSelectedThreadId
        ? chatThreadsRef.current.find((t) => t.threadId === chatSelectedThreadId) || null
        : null;
      const peer = activeThread
        ? {
            uid: activeThread.participantA === firebaseUser.uid ? activeThread.participantB : activeThread.participantA,
            displayName:
              activeThread.participantA === firebaseUser.uid
                ? activeThread.participantBName
                : activeThread.participantAName,
            role:
              activeThread.participantA === firebaseUser.uid
                ? activeThread.participantBRole
                : activeThread.participantARole,
          }
        : chatPendingPeer;
      if (!peer) return false;

      const myRole: UserRole = isAtmin ? 'atmin' : userProfile.role === 'admin' ? 'admin' : 'user';
      const myName = (userProfile.displayName || firebaseUser.displayName || 'Kontributor').slice(0, 80) || 'Kontributor';
      const sorted = getSortedParticipants(firebaseUser.uid, myName, myRole, peer.uid, peer.displayName, peer.role);

      // Client-side online check synced with central /users DB (`isOnline` + `lastSeenAt`)
      const now = Date.now();
      const peerUserDoc = allUsersRef.current.find((u) => u.uid === peer.uid);
      const peerPresence = onlineUsersRef.current.find((p) => p.uid === peer.uid);
      const peerOnline = peerUserDoc ? isUserDocOnline(peerUserDoc, now) : isPresenceOnline(peerPresence, now);
      if (!peerOnline && (sorted.isTemporary || !isReviewer)) {
        showToast(
          peer.role === 'atmin' || peer.role === 'admin'
            ? 'Atmin/Admin sedang offline. Chat hanya dapat dikirim saat online.'
            : 'Pengguna ini sedang offline.',
        );
        return false;
      }

      setChatSending(true);
      try {
        const threadRef = doc(db, 'chats', sorted.threadId);
        const alreadyExists = chatThreadsRef.current.some((t) => t.threadId === sorted.threadId);
        if (!alreadyExists) {
          await setDoc(threadRef, {
            threadId: sorted.threadId,
            participants: sorted.participants,
            participantA: sorted.participantA,
            participantB: sorted.participantB,
            participantAName: sorted.participantAName,
            participantBName: sorted.participantBName,
            participantARole: sorted.participantARole,
            participantBRole: sorted.participantBRole,
            isTemporary: sorted.isTemporary,
            lastMessage: clean.slice(0, 200),
            lastSenderId: firebaseUser.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        } else {
          await updateDoc(threadRef, {
            lastMessage: clean.slice(0, 200),
            lastSenderId: firebaseUser.uid,
            participantAName: sorted.participantAName,
            participantBName: sorted.participantBName,
            updatedAt: serverTimestamp(),
          });
        }

        const msgId = sanitizeId(`m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
        await setDoc(doc(db, 'chats', sorted.threadId, 'messages', msgId), {
          messageId: msgId,
          senderId: firebaseUser.uid,
          senderName: myName,
          senderRole: myRole,
          text: clean,
          isTemporary: sorted.isTemporary,
          createdAt: serverTimestamp(),
        });

        purgedTempThreadsRef.current.delete(sorted.threadId);
        setChatPendingPeer(null);
        setChatSelectedThreadId(sorted.threadId);
        playSfx('save', theme.soundEnabled);
        return true;
      } catch (err) {
        console.warn('Gagal kirim chat:', err);
        showToast(formatFriendlyFirestoreError(err));
        return false;
      } finally {
        setChatSending(false);
      }
    },
    [firebaseUser, userProfile, chatSelectedThreadId, chatPendingPeer, isAtmin, isReviewer, theme.soundEnabled],
  );

  const sendOfflineBeacon = useCallback((uid: string) => {
    const idToken = idTokenRef.current;
    if (!uid || !idToken) return;
    const payload = JSON.stringify({uid, idToken});
    let sent = false;
    try {
      if (typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
        const blob = new Blob([payload], {type: 'application/json'});
        sent = navigator.sendBeacon('/api/presence/offline', blob);
      }
    } catch {
      sent = false;
    }
    if (!sent && typeof fetch === 'function') {
      void fetch('/api/presence/offline', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: payload,
        keepalive: true,
      }).catch(() => {});
    }
  }, []);

  const writeUserOnlineFlag = useCallback((uid: string, online: boolean) => {
    if (!uid) return;
    if (online && isLeavingRef.current) return;
    const now = Date.now();
    // Optimistically reflect status immediately in central users directory state
    setAllUsers((prev) =>
      prev.map((u) => (u.uid === uid ? {...u, isOnline: online, lastSeenAtMs: now} : u)),
    );
    setUserProfile((prev) =>
      prev && prev.uid === uid ? {...prev, isOnline: online, lastSeenAtMs: now} : prev,
    );
    void updateDoc(doc(db, 'users', uid), {
      isOnline: online,
      lastSeenAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    }).catch(() => {
      // Harmless on very first login before profile doc creation finishes
    });
  }, []);

  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    isLeavingRef.current = false;
    exitBeaconSentRef.current = false;
    const uid = firebaseUser.uid;
    const refreshIdToken = () => {
      void firebaseUser
        .getIdToken()
        .then((tok) => {
          idTokenRef.current = tok;
        })
        .catch(() => {});
    };
    refreshIdToken();
    writeOwnPresence({...playerPosRef.current, moving: false}, true);
    writeUserOnlineFlag(uid, true);

    // Keep /presence alive every 15s (matching 45s TTL) and /users.isOnline every 30s while logged in
    let heartbeatTick = 0;
    const heartbeatId = window.setInterval(() => {
      heartbeatTick += 1;
      refreshIdToken();
      writeOwnPresence({...playerPosRef.current, moving: false}, true);
      if (heartbeatTick % 2 === 0) {
        writeUserOnlineFlag(uid, true);
      }
    }, 15_000);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        isLeavingRef.current = false;
        exitBeaconSentRef.current = false;
        refreshIdToken();
        writeOwnPresence({...playerPosRef.current, moving: false}, true);
        writeUserOnlineFlag(uid, true);
      }
    };

    const onPageShow = () => {
      isLeavingRef.current = false;
      exitBeaconSentRef.current = false;
      refreshIdToken();
      writeOwnPresence({...playerPosRef.current, moving: false}, true);
      writeUserOnlineFlag(uid, true);
    };

    const onPageExit = () => {
      if (exitBeaconSentRef.current) return;
      exitBeaconSentRef.current = true;
      isLeavingRef.current = true;
      sendOfflineBeacon(uid);
      void deleteDoc(doc(db, 'presence', uid)).catch(() => {});
      void updateDoc(doc(db, 'users', uid), {
        isOnline: false,
        lastSeenAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
      // Best-effort purge of temporary user↔user threads where the peer is already offline
      const now = Date.now();
      const onlineSet = new Set<string>();
      onlineUsersRef.current.forEach((p) => {
        if (p.uid !== uid && isPresenceOnline(p, now)) {
          onlineSet.add(p.uid);
        }
      });
      chatThreadsRef.current.forEach((t) => {
        if (!t.isTemporary) return;
        const peerUid = t.participantA === uid ? t.participantB : t.participantA;
        if (!onlineSet.has(peerUid)) {
          void deleteTempChatThread(t.threadId);
        }
      });
    };

    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pageshow', onPageShow);
    window.addEventListener('pagehide', onPageExit);
    window.addEventListener('beforeunload', onPageExit);
    return () => {
      window.clearInterval(heartbeatId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pageshow', onPageShow);
      window.removeEventListener('pagehide', onPageExit);
      window.removeEventListener('beforeunload', onPageExit);
    };
  }, [authReady, firebaseUser, writeOwnPresence, writeUserOnlineFlag, deleteTempChatThread, sendOfflineBeacon]);

  const handlePlayerMove = useCallback(
    (pos: {x: number; y: number; z: number; dir: Direction; moving: boolean; pose: PlayerPose}) => {
      playerPosRef.current = {x: pos.x, y: pos.y, z: pos.z, dir: pos.dir, pose: pos.pose};
      writeOwnPresence(pos);
    },
    [writeOwnPresence],
  );

  // Live listener for archived event reports (/eventReports)
  useEffect(() => {
    const q = query(collection(db, 'eventReports'), where('isPublic', '==', true), limit(20));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: EventReport[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: String(d.id || docSnap.id),
            title: String(d.title || 'Laporan Event'),
            endedAtMs: tsToMs(d.endedAt),
            totalSubmissions: Number(d.totalSubmissions) || 0,
            totalApproved: Number(d.totalApproved) || 0,
            totalRejected: Number(d.totalRejected) || 0,
            topUsers: Array.isArray(d.topUsers) ? (d.topUsers as EventReport['topUsers']) : [],
            glossary: Array.isArray(d.glossary) ? (d.glossary as EventReport['glossary']) : [],
            isPublic: Boolean(d.isPublic),
          };
        });
        list.sort((a, b) => b.endedAtMs - a.endedAtMs);
        setEventReports(list);
      },
      (error) => {
        console.warn('Event reports listener:', error);
      },
    );
    return unsub;
  }, []);

  // Load active reward campaigns, leaderboard & users directory on boot
  useEffect(() => {
    let active = true;
    async function loadPublicConfig() {
      try {
        const q = query(collection(db, 'campaigns'), where('isActive', 'in', [true, false]), limit(10));
        const snap = await getDocs(q);
        if (active && !snap.empty) {
          const list: CampaignPeriod[] = snap.docs.map((docSnap) => {
            const d = docSnap.data();
            return {
              id: String(d.id || docSnap.id),
              title: String(d.title || 'Periode'),
              prizeName: String(d.prizeName || 'Kaus OrbitWiki Bugis'),
              prizeValueIdr: Number(d.prizeValueIdr) || DEFAULT_PRIZE_VALUE_IDR,
              targetPoints: Number(d.targetPoints) || DEFAULT_TARGET_POINTS,
              periodStart: String(d.periodStart || ''),
              periodEnd: String(d.periodEnd || ''),
              description: String(d.description || ''),
              imageUrl: String(d.imageUrl || ''),
              isActive: Boolean(d.isActive),
            };
          });
          setCampaigns(list);
        }
      } catch {
        // keep fallback campaign if none configured yet
      }

      try {
        const usersQuery = query(collection(db, 'users'), where('approvedPoints', '>=', 0));
        const countSnap = await getCountFromServer(usersQuery);
        if (active) {
          setTotalUsersCount(countSnap.data().count);
        }
      } catch {
        // count updated from live listener below
      }
    }
    void loadPublicConfig();
    return () => {
      active = false;
    };
  }, []);

  // Realtime central directory listener (/users) — feeds Daftar Pengguna, leaderboard, and global NPCs
  useEffect(() => {
    const usersQuery = query(
      collection(db, 'users'),
      where('approvedPoints', '>=', 0),
      limit(200),
    );
    const unsub = onSnapshot(
      usersQuery,
      (snap) => {
        const now = Date.now();
        const directory = snap.docs.map((docSnap) =>
          mapUserDoc(docSnap.id, docSnap.data({serverTimestamps: 'estimate'}) as Record<string, unknown>),
        );
        const byScore = [...directory].sort(
          (a, b) => b.approvedPoints - a.approvedPoints || a.displayName.localeCompare(b.displayName),
        );
        const byOnlineThenScore = [...directory].sort((a, b) => {
          const ao = isUserDocOnline(a, now) ? 1 : 0;
          const bo = isUserDocOnline(b, now) ? 1 : 0;
          if (bo !== ao) return bo - ao;
          return b.approvedPoints - a.approvedPoints || a.displayName.localeCompare(b.displayName);
        });
        setAllUsers(byOnlineThenScore);
        setLeaderboard(byScore.slice(0, 15));
        setTotalUsersCount((prev) => (prev !== null && prev > snap.size ? prev : snap.size));
      },
      (err) => {
        console.warn('Central users listener error:', err);
      },
    );
    return () => unsub();
  }, []);

  const refreshLeaderboard = useCallback(async () => {
    setLeaderboardLoading(true);
    try {
      const usersQuery = query(collection(db, 'users'), where('approvedPoints', '>=', 0));
      const [lbSnap, countSnap, dirSnap] = await Promise.all([
        getDocs(query(usersQuery, orderBy('approvedPoints', 'desc'), limit(15))),
        getCountFromServer(usersQuery),
        getDocs(query(usersQuery, limit(200))),
      ]);
      setTotalUsersCount(countSnap.data().count);
      setLeaderboard(
        lbSnap.docs.map((docSnap) => mapUserDoc(docSnap.id, docSnap.data() as Record<string, unknown>)),
      );
      const directory = dirSnap.docs.map((docSnap) =>
        mapUserDoc(docSnap.id, docSnap.data() as Record<string, unknown>),
      );
      directory.sort((a, b) => b.approvedPoints - a.approvedPoints || a.displayName.localeCompare(b.displayName));
      setAllUsers(directory);
    } catch {
      // keep previous leaderboard data if offline
    } finally {
      setLeaderboardLoading(false);
    }
  }, []);

  const mapSubmissionDoc = (docSnap: {id: string; data: () => Record<string, unknown>}): SubmissionRecord => {
    const d = docSnap.data();
    return {
      submissionId: String(d.submissionId || docSnap.id),
      userId: String(d.userId || ''),
      displayName: String(d.displayName || 'Kontributor'),
      campaignId: String(d.campaignId || 'periode-aktif'),
      langCode: String(d.langCode || 'bug'),
      groupId: String(d.groupId || 'mediawiki'),
      messageKey: String(d.messageKey || ''),
      sourceText: String(d.sourceText || ''),
      translatedText: String(d.translatedText || ''),
      translateUrl: String(d.translateUrl || 'https://translatewiki.net'),
      channel: d.channel === 'translatewiki' ? 'translatewiki' : 'draft',
      fromAnomaly: Boolean(d.fromAnomaly),
      isRevision: Boolean(d.isRevision),
      suggestedPoints: Number(d.suggestedPoints) || 3,
      awardedPoints: Number(d.awardedPoints) || 0,
      status:
        d.status === 'approved' || d.status === 'rejected' ? d.status : 'pending',
      reviewNote: String(d.reviewNote || ''),
      reviewedBy: String(d.reviewedBy || ''),
      createdAtMs: tsToMs(d.createdAt),
      updatedAtMs: tsToMs(d.updatedAt),
    };
  };

  // Load current user's own submissions (live sync)
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    const uid = firebaseUser.uid;
    const q = query(
      collection(db, 'submissions'),
      where('userId', '==', uid),
      limit(120),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows = snap.docs.map((docSnap) => mapSubmissionDoc(docSnap));
        rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setMySubmissions(rows);
        mySubsLoadedForUidRef.current = uid;
      },
      (error) => {
        console.warn('Gagal memuat kiriman saya:', error);
      },
    );
    return unsub;
  }, [authReady, firebaseUser]);

  // Reviewer/Moderator/Atmin live moderation queue (all users' drafts + translatewiki clicks, newest first)
  useEffect(() => {
    if (!authReady || !firebaseUser || !isReviewer) {
      setAdminSubsError(null);
      return;
    }
    const q = query(collection(db, 'submissions'), limit(500));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const rows = snap.docs.map((docSnap) => mapSubmissionDoc(docSnap));
        rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setAllSubmissions(rows);
        setAdminSubsError(null);
      },
      (error) => {
        console.warn('Gagal memuat antrean tinjauan:', error);
        setAdminSubsError(formatFriendlyFirestoreError(error));
      },
    );
    return unsub;
  }, [authReady, firebaseUser, isReviewer]);

  // Public live approved translations listener for Glossary (word/phrase frequency pairs)
  useEffect(() => {
    const approvedQuery = query(
      collection(db, 'submissions'),
      where('status', '==', 'approved'),
      limit(500),
    );
    const unsub = onSnapshot(
      approvedQuery,
      (snap) => {
        const rows = snap.docs.map((docSnap) => mapSubmissionDoc(docSnap));
        rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
        setGlossarySubs(rows);
        setGlossaryLoading(false);
      },
      (error) => {
        console.warn('Glossary approved submissions listener:', error);
        setGlossaryLoading(false);
      },
    );
    return unsub;
  }, []);

  // Public live Orbit Mading bulletin board listener
  useEffect(() => {
    const madingQuery = query(
      collection(db, 'madingPosts'),
      orderBy('createdAt', 'desc'),
      limit(60),
    );
    const unsub = onSnapshot(
      madingQuery,
      (snap) => {
        const rows: MadingPost[] = snap.docs.map((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          const ts = d.createdAt;
          const createdAtMs =
            ts instanceof Timestamp
              ? ts.toMillis()
              : typeof ts === 'number'
                ? ts
                : Date.now();
          const roleVal = d.authorRole === 'atmin' || d.authorRole === 'admin' ? d.authorRole : 'user';
          const catVal: MadingCategory =
            d.category === 'info' || d.category === 'diskusi' || d.category === 'saran'
              ? d.category
              : 'topik';
          return {
            postId: typeof d.postId === 'string' ? d.postId : docSnap.id,
            authorId: typeof d.authorId === 'string' ? d.authorId : '',
            authorName: typeof d.authorName === 'string' ? d.authorName : 'Pengguna',
            authorRole: roleVal,
            title: typeof d.title === 'string' ? d.title : '',
            body: typeof d.body === 'string' ? d.body : '',
            category: catVal,
            pinned: Boolean(d.pinned),
            createdAtMs,
          };
        });
        rows.sort((a, b) => {
          if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
          return b.createdAtMs - a.createdAtMs;
        });
        setMadingPosts(rows);
        setMadingLoading(false);
      },
      (error) => {
        console.warn('Mading posts listener:', error);
        setMadingLoading(false);
      },
    );
    return unsub;
  }, []);

  const handleCreateMadingPost = useCallback(
    async (payload: {title: string; body: string; category: MadingCategory}): Promise<boolean> => {
      if (!firebaseUser) {
        showToast('Silakan masuk dengan Google untuk menempel topik di mading.');
        return false;
      }
      if (isBlockedUser) {
        showToast('Akunmu sedang diblokir dan tidak dapat membuat topik mading.');
        return false;
      }
      const postId = `md_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const authorRole: UserRole = isAtmin
        ? 'atmin'
        : userProfile?.role === 'admin'
          ? 'admin'
          : 'user';
      const authorName = (
        userProfile?.displayName ||
        firebaseUser.displayName ||
        'Kontributor'
      )
        .trim()
        .slice(0, 80);
      try {
        await setDoc(doc(db, 'madingPosts', postId), {
          postId,
          authorId: firebaseUser.uid,
          authorName: authorName || 'Kontributor',
          authorRole,
          title: payload.title.trim().slice(0, 80),
          body: payload.body.trim().slice(0, 500),
          category: payload.category,
          pinned: false,
          createdAt: serverTimestamp(),
        });
        playSfx('save', theme.soundEnabled);
        showToast('Topik berhasil ditempel di Papan Mading!');
        return true;
      } catch (err) {
        console.error('Create mading post error:', err);
        showToast(`Gagal menempel topik: ${formatFriendlyFirestoreError(err)}`);
        return false;
      }
    },
    [firebaseUser, isAtmin, isBlockedUser, showToast, theme.soundEnabled, userProfile],
  );

  const handleDeleteMadingPost = useCallback(
    async (postId: string) => {
      if (!firebaseUser) return;
      try {
        await deleteDoc(doc(db, 'madingPosts', postId));
        playSfx('close', theme.soundEnabled);
        showToast('Topik mading dihapus.');
      } catch (err) {
        console.error('Delete mading post error:', err);
        showToast(`Gagal menghapus topik: ${formatFriendlyFirestoreError(err)}`);
      }
    },
    [firebaseUser, showToast, theme.soundEnabled],
  );

  const handleTogglePinMadingPost = useCallback(
    async (postId: string, nextPinned: boolean) => {
      if (!firebaseUser || !isAtmin) return;
      try {
        await updateDoc(doc(db, 'madingPosts', postId), {pinned: nextPinned});
        playSfx('open', theme.soundEnabled);
        showToast(nextPinned ? 'Topik disematkan di atas mading.' : 'Sematan topik dilepas.');
      } catch (err) {
        console.error('Pin mading post error:', err);
        showToast(`Gagal mengubah sematan: ${formatFriendlyFirestoreError(err)}`);
      }
    },
    [firebaseUser, isAtmin, showToast, theme.soundEnabled],
  );

  // Public live community Bugis UI translation suggestions listener
  useEffect(() => {
    const suggestionsQuery = query(
      collection(db, 'uiSuggestions'),
      orderBy('createdAt', 'desc'),
      limit(150),
    );
    const unsub = onSnapshot(
      suggestionsQuery,
      (snap) => {
        const rows: UiTranslationSuggestion[] = snap.docs.map((docSnap) => {
          const d = docSnap.data() as Record<string, unknown>;
          const createdTs = d.createdAt;
          const updatedTs = d.updatedAt;
          const createdAtMs =
            createdTs instanceof Timestamp
              ? createdTs.toMillis()
              : typeof createdTs === 'number'
                ? createdTs
                : Date.now();
          const updatedAtMs =
            updatedTs instanceof Timestamp
              ? updatedTs.toMillis()
              : typeof updatedTs === 'number'
                ? updatedTs
                : createdAtMs;
          const catVal: UiSuggestionCategory =
            d.category === 'menu' ||
            d.category === 'button' ||
            d.category === 'technical' ||
            d.category === 'explanation' ||
            d.category === 'other'
              ? d.category
              : 'other';
          const statusVal: UiSuggestionStatus =
            d.status === 'approved' || d.status === 'rejected' ? d.status : 'pending';
          const roleVal: UserRole =
            d.authorRole === 'atmin' || d.authorRole === 'admin' ? d.authorRole : 'user';
          return {
            suggestionId: typeof d.suggestionId === 'string' ? d.suggestionId : docSnap.id,
            itemKey: typeof d.itemKey === 'string' ? d.itemKey : 'custom',
            category: catVal,
            sourceText: typeof d.sourceText === 'string' ? d.sourceText : '',
            suggestedBugis: typeof d.suggestedBugis === 'string' ? d.suggestedBugis : '',
            note: typeof d.note === 'string' ? d.note : '',
            authorId: typeof d.authorId === 'string' ? d.authorId : '',
            authorName: typeof d.authorName === 'string' ? d.authorName : 'Pengguna',
            authorRole: roleVal,
            status: statusVal,
            reviewNote: typeof d.reviewNote === 'string' ? d.reviewNote : '',
            reviewedBy: typeof d.reviewedBy === 'string' ? d.reviewedBy : '',
            createdAtMs,
            updatedAtMs,
          };
        });
        setUiSuggestions(rows);
        setUiSuggestionsLoading(false);
      },
      (error) => {
        console.warn('UI suggestions listener:', error);
        setUiSuggestionsLoading(false);
      },
    );
    return unsub;
  }, []);

  const handleCreateUiSuggestion = useCallback(
    async (payload: {
      itemKey: string;
      category: UiSuggestionCategory;
      sourceText: string;
      suggestedBugis: string;
      note: string;
    }): Promise<boolean> => {
      if (!firebaseUser) {
        showToast('Silakan masuk dengan Google untuk mengirim saran bahasa Bugis.');
        return false;
      }
      if (isBlockedUser) {
        showToast('Akunmu sedang dibatasi dan tidak dapat mengajukan saran.');
        return false;
      }
      const suggestionId = `uis_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const authorRole: UserRole = isAtmin
        ? 'atmin'
        : userProfile?.role === 'admin'
          ? 'admin'
          : 'user';
      const authorName = (
        userProfile?.displayName ||
        firebaseUser.displayName ||
        'Kontributor'
      )
        .trim()
        .slice(0, 80);
      try {
        await setDoc(doc(db, 'uiSuggestions', suggestionId), {
          suggestionId,
          itemKey: payload.itemKey.trim().slice(0, 100) || 'custom',
          category: payload.category,
          sourceText: payload.sourceText.trim().slice(0, 240),
          suggestedBugis: payload.suggestedBugis.trim().slice(0, 240),
          note: payload.note.trim().slice(0, 240),
          authorId: firebaseUser.uid,
          authorName: authorName || 'Kontributor',
          authorRole,
          status: 'pending',
          reviewNote: '',
          reviewedBy: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        playSfx('save', theme.soundEnabled);
        showToast('Saran terjemahan bahasa Bugis berhasil dikirim!');
        return true;
      } catch (err) {
        console.error('Create UI suggestion error:', err);
        showToast(`Gagal mengirim saran: ${formatFriendlyFirestoreError(err)}`);
        return false;
      }
    },
    [firebaseUser, isAtmin, isBlockedUser, showToast, theme.soundEnabled, userProfile],
  );

  const handleReviewUiSuggestion = useCallback(
    async (
      suggestionId: string,
      decision: 'approved' | 'rejected',
      reviewNote: string,
    ) => {
      if (!firebaseUser || !isReviewer) return;
      const reviewerName = (
        userProfile?.displayName ||
        firebaseUser.displayName ||
        (isAtmin ? 'Atmin' : 'Admin')
      )
        .trim()
        .slice(0, 80);
      try {
        await updateDoc(doc(db, 'uiSuggestions', suggestionId), {
          status: decision,
          reviewNote: reviewNote.trim().slice(0, 240),
          reviewedBy: reviewerName,
          updatedAt: serverTimestamp(),
        });
        playSfx('save', theme.soundEnabled);
        showToast(decision === 'approved' ? 'Saran terjemahan disetujui.' : 'Saran terjemahan ditolak.');
      } catch (err) {
        console.error('Review UI suggestion error:', err);
        showToast(`Gagal menyimpan tinjauan: ${formatFriendlyFirestoreError(err)}`);
      }
    },
    [firebaseUser, isAtmin, isReviewer, showToast, theme.soundEnabled, userProfile],
  );

  const handleDeleteUiSuggestion = useCallback(
    async (suggestionId: string) => {
      if (!firebaseUser) return;
      try {
        await deleteDoc(doc(db, 'uiSuggestions', suggestionId));
        playSfx('close', theme.soundEnabled);
        showToast('Saran terjemahan dihapus.');
      } catch (err) {
        console.error('Delete UI suggestion error:', err);
        showToast(`Gagal menghapus saran: ${formatFriendlyFirestoreError(err)}`);
      }
    },
    [firebaseUser, showToast, theme.soundEnabled],
  );

  const refreshAllSubmissions = useCallback(async () => {
    if (!firebaseUser || !isReviewer) return;
    setAdminSubsLoading(true);
    setAdminSubsError(null);
    try {
      const q = query(collection(db, 'submissions'), limit(500));
      const snap = await getDocs(q);
      const rows = snap.docs.map((docSnap) => mapSubmissionDoc(docSnap));
      rows.sort((a, b) => b.createdAtMs - a.createdAtMs);
      setAllSubmissions(rows);
    } catch (error) {
      const msg = formatFriendlyFirestoreError(error);
      setAdminSubsError(msg);
      showToast(`Gagal memuat antrean admin: ${msg}`);
    } finally {
      setAdminSubsLoading(false);
    }
  }, [firebaseUser, isReviewer, showToast]);

  // Fetch live untranslated MediaWiki messages & stats from translatewiki.net via backend proxy
  const fetchLanguageData = useCallback(
    async (targetLang: string, groupId: string, silent = false) => {
      setMessagesLoading(true);
      try {
        const [msgRes, statsRes] = await Promise.all([
          fetch(
            `/api/tw/messages?lang=${encodeURIComponent(targetLang)}&group=${encodeURIComponent(groupId)}&filter=!translated&limit=24`,
          ),
          fetch(`/api/tw/stats?lang=${encodeURIComponent(targetLang)}&group=${encodeURIComponent(groupId)}`),
        ]);

        if (msgRes.ok) {
          const msgJson = (await msgRes.json()) as {
            ok: boolean;
            live: boolean;
            messages?: TranslationMessage[];
          };
          if (msgJson.ok && Array.isArray(msgJson.messages) && msgJson.messages.length > 0) {
            setMessages(msgJson.messages);
            setMessagesLive(true);
            if (!silent) showToast(`Sinkron live ${msgJson.messages.length} pesan ${groupId} (${targetLang}).`);
          } else {
            setMessages(getFallbackMessages(targetLang, groupId));
            setMessagesLive(false);
          }
        } else {
          setMessages(getFallbackMessages(targetLang, groupId));
          setMessagesLive(false);
        }

        if (statsRes.ok) {
          const stJson = (await statsRes.json()) as {
            ok: boolean;
            live: boolean;
            stats?: Omit<LanguageStats, 'isLive'>;
          };
          if (stJson.ok && stJson.stats) {
            setStats({...stJson.stats, isLive: true});
          } else {
            const info = LANGUAGES.find((l) => l.code === targetLang);
            const total = info?.sampleTotal ?? 3200;
            const translated = info?.sampleTranslated ?? 0;
            setStats({
              total,
              translated,
              fuzzy: 0,
              proofread: 0,
              remaining: Math.max(0, total - translated),
              percent: info?.sampleCompletion ?? 0,
              isLive: false,
            });
          }
        }
      } catch {
        setMessages(getFallbackMessages(targetLang, groupId));
        setMessagesLive(false);
      } finally {
        setMessagesLoading(false);
      }
    },
    [showToast],
  );

  useEffect(() => {
    void fetchLanguageData(langCode, selectedGroup, true);
  }, [langCode, selectedGroup, fetchLanguageData]);

  // Select untranslated OR already-translated (revision) MediaWiki message for Anomaly
  const pickUntranslatedMessage = useCallback(
    (excludeId?: string | null): TranslationMessage | null => {
      // Build revision candidates from messages that already have a translation or approved submissions
      const approvedMap = new Map<string, SubmissionRecord>();
      const sourceSubs = allSubmissions.length > 0 ? allSubmissions : mySubmissions;
      for (const s of sourceSubs) {
        if (s.status === 'approved' && s.langCode === langCode && s.translatedText.trim()) {
          if (!approvedMap.has(s.messageKey)) approvedMap.set(s.messageKey, s);
        }
      }

      const revisionPool: TranslationMessage[] = [];
      for (const m of messages) {
        if (m.id === excludeId) continue;
        const approvedSub = approvedMap.get(m.key);
        const existingTx = (m.translation || approvedSub?.translatedText || '').trim();
        if (existingTx) {
          revisionPool.push({
            ...m,
            translation: existingTx,
            isRevision: true,
          });
        }
      }

      // ~35% chance to pick an already-translated message as a bonus revision task when available
      if (revisionPool.length > 0 && Math.random() < 0.35) {
        return revisionPool[Math.floor(Math.random() * revisionPool.length)] || revisionPool[0];
      }

      const pool = messages.filter((m) => !((draftsByLang[langCode] || {})[m.id]?.trim()));
      const prioritized = pool.filter((m) => m.priority === 'high');
      const source = prioritized.length > 0 ? prioritized : pool;
      if (source.length > 0) {
        const candidates = excludeId && source.length > 1 ? source.filter((m) => m.id !== excludeId) : source;
        const picked = candidates[Math.floor(Math.random() * candidates.length)] || source[0];
        return {...picked, isRevision: false};
      }
      if (revisionPool.length > 0) {
        return revisionPool[Math.floor(Math.random() * revisionPool.length)] || revisionPool[0];
      }
      return null;
    },
    [messages, draftsByLang, langCode, allSubmissions, mySubmissions],
  );

  const activeAnomalyMessage = useMemo(() => {
    if (anomalyRevisionOverride) return anomalyRevisionOverride;
    if (anomalyMessageId) {
      const found = messages.find((m) => m.id === anomalyMessageId);
      if (found) return found;
    }
    return messages.find((m) => !((currentDrafts[m.id] || '').trim())) || messages[0] || null;
  }, [anomalyRevisionOverride, anomalyMessageId, messages, currentDrafts]);

  // Trigger Anomaly question
  const summonAnomalyQuestion = useCallback(
    (openDrawer = true) => {
      const nextMsg = pickUntranslatedMessage(anomalyMessageId);
      if (nextMsg) {
        setAnomalyMessageId(nextMsg.id);
        setAnomalyRevisionOverride(nextMsg.isRevision ? nextMsg : null);
      }
      setAnomalyPhase('asking');
      setShowAnomalyBanner(true);
      setAnomalyCountdownSec(0);
      playSfx('anomaly', theme.soundEnabled);
      if (openDrawer) {
        setCustomizerOpen(false);
        setRewardsOpen(false);
        setActiveRoom('anomaly');
      }
    },
    [pickUntranslatedMessage, anomalyMessageId, theme.soundEnabled],
  );

  // Real 5-minute Anomaly countdown ticker
  useEffect(() => {
    if (anomalyPaused || anomalyPhase === 'asking') return;
    const timer = window.setInterval(() => {
      setAnomalyCountdownSec((prev) => {
        if (prev <= 1) {
          summonAnomalyQuestion(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [anomalyPaused, anomalyPhase, summonAnomalyQuestion]);

  // Auth actions
  const handleSignIn = async () => {
    setAuthLoading(true);
    try {
      const res = await signInWithPopup(auth, googleProvider);
      isLeavingRef.current = false;
      exitBeaconSentRef.current = false;
      presenceWarnedRef.current = false;
      void res.user
        .getIdToken()
        .then((tok) => {
          idTokenRef.current = tok;
        })
        .catch(() => {});
      // Immediately publish online status in central users DB & presence without waiting for React cycle
      writeOwnPresence({...playerPosRef.current, moving: false}, true, res.user);
      writeUserOnlineFlag(res.user.uid, true);
      const email = res.user.email || '';
      if (email.toLowerCase() === ADMIN_EMAIL.toLowerCase()) {
        showToast('Masuk sebagai Atmin. Selamat mengelola stasiun!');
      } else {
        showToast(`Selamat datang, ${res.user.displayName || 'Kontributor'}!`);
      }
    } catch (err) {
      console.error('Auth sign-in error:', err);
      showToast('Login Google dibatalkan atau gagal.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignOut = async () => {
    try {
      isLeavingRef.current = true;
      exitBeaconSentRef.current = true;
      if (firebaseUser) {
        const uid = firebaseUser.uid;
        // Optimistically mark self Offline in local directory & online lists immediately
        setAllUsers((prev) =>
          prev.map((u) => (u.uid === uid ? {...u, isOnline: false, lastSeenAtMs: Date.now()} : u)),
        );
        setUserProfile((prev) =>
          prev && prev.uid === uid ? {...prev, isOnline: false, lastSeenAtMs: Date.now()} : prev,
        );
        setOnlineUsers((prev) => {
          const next = prev.filter((p) => p.uid !== uid);
          onlineUsersRef.current = next;
          return next;
        });
        const now = Date.now();
        const otherOnline = new Set<string>();
        onlineUsersRef.current.forEach((p) => {
          if (p.uid !== uid && isPresenceOnline(p, now)) {
            otherOnline.add(p.uid);
          }
        });
        const tempToPurge = chatThreadsRef.current.filter((t) => {
          if (!t.isTemporary) return false;
          const peerUid = t.participantA === uid ? t.participantB : t.participantA;
          return !otherOnline.has(peerUid);
        });
        await Promise.allSettled([
          updateDoc(doc(db, 'users', uid), {
            isOnline: false,
            lastSeenAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }),
          deleteDoc(doc(db, 'presence', uid)),
          ...tempToPurge.map((t) => deleteTempChatThread(t.threadId)),
        ]);
      }
      idTokenRef.current = '';
      lastPresenceSentRef.current = {sig: '', metaSig: '', at: 0};
      await signOut(auth);
      setChatOpen(false);
      setChatSelectedThreadId(null);
      setChatPendingPeer(null);
      if (rewardsTab === 'admin') setRewardsTab('prize');
      setAdminReportOpen(false);
      showToast('Berhasil keluar.');
    } catch {
      isLeavingRef.current = false;
      exitBeaconSentRef.current = false;
      showToast('Gagal keluar akun.');
    }
  };

  // History helpers
  const pushSnapshot = useCallback(() => {
    setHistoryPast((prev) => [...prev.slice(-29), {theme, content, customCss}]);
    setHistoryFuture([]);
  }, [theme, content, customCss]);

  const handleUpdateTheme = (patch: Partial<ThemeConfig>) => {
    // Allow every user to toggle their own local sound effect preference
    const keys = Object.keys(patch);
    if (keys.length === 1 && keys[0] === 'soundEnabled') {
      setTheme((prev) => ({...prev, soundEnabled: Boolean(patch.soundEnabled)}));
      return;
    }
    if (!isAtmin) return;
    pushSnapshot();
    setTheme((prev) => {
      const next = {...prev, ...patch};
      if (patch.anomalyIntervalSec && anomalyPhase === 'searching') {
        setAnomalyCountdownSec(patch.anomalyIntervalSec);
      }
      return next;
    });
  };

  const handleApplyPreset = (presetId: string) => {
    if (!isAtmin) return;
    const preset = PALETTE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    pushSnapshot();
    setTheme((prev) => ({
      ...prev,
      presetId: preset.id,
      isLight: preset.isLight,
      bg: preset.bg,
      spaceBg: preset.spaceBg,
      floorA: preset.floorA,
      floorB: preset.floorB,
      wallTop: preset.wallTop,
      wallFront: preset.wallFront,
      wallTrim: preset.wallTrim,
      panel: preset.panel,
      surface: preset.surface,
      border: preset.border,
      text: preset.text,
      muted: preset.muted,
      accent: preset.accent,
      accentInk: preset.accentInk,
      anomalyMain: preset.anomalyMain,
      anomalyAlt: preset.anomalyAlt,
    }));
  };

  const buildStationSettingsDoc = (overrides: {
    stationLogoUrl?: string;
    stationName?: string;
    theme?: ReturnType<typeof toGlobalThemePayload>;
    uiTitles?: UiTitles;
    lontaraFont?: LontaraFontConfig | null;
    showStaffInLeaderboard?: boolean;
    activeTranslationGroup?: TranslationGroupId;
    activeLangCode?: TargetLangCode;
  }) => {
    const fontToSave =
      overrides.lontaraFont !== undefined ? overrides.lontaraFont : lontaraFontRef.current;
    const base: Record<string, unknown> = {
      stationLogoUrl: (overrides.stationLogoUrl ?? content.stationLogoUrl ?? '').slice(0, 350_000),
      stationName: (overrides.stationName ?? content.stationName.trim() ?? 'OrbitWiki').slice(0, 60) || 'OrbitWiki',
      theme: overrides.theme ?? toGlobalThemePayload(lastPublishedThemeRef.current || theme),
      uiTitles: sanitizeUiTitles(overrides.uiTitles ?? uiTitlesRef.current),
      showStaffInLeaderboard: overrides.showStaffInLeaderboard ?? showStaffInLeaderboardRef.current,
      activeTranslationGroup: overrides.activeTranslationGroup ?? selectedGroupRef.current,
      activeLangCode: overrides.activeLangCode ?? langCodeRef.current,
      updatedAt: serverTimestamp(),
    };
    if (fontToSave && isValidLontaraFontConfig(fontToSave)) {
      base.lontaraFont = fontToSave;
    }
    return base;
  };

  // Targeted update to settings/station (avoids re-uploading 800KB base64 logo/font on theme saves)
  const writeStationSettingsPatch = async (
    patch: Record<string, unknown>,
    fullOverrides: Parameters<typeof buildStationSettingsDoc>[0],
  ) => {
    const ref = doc(db, 'settings', 'station');
    try {
      await updateDoc(ref, {
        ...patch,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      const code = (err as {code?: string})?.code;
      if (code === 'not-found') {
        await setDoc(ref, buildStationSettingsDoc(fullOverrides));
      } else {
        throw err;
      }
    }
  };

  const handleSaveGlobalTheme = async () => {
    if (!isAtmin) return;
    setSavingGlobalTheme(true);
    const cleanName = (content.stationName.trim() || 'OrbitWiki').slice(0, 60);
    const payloadTheme = toGlobalThemePayload(theme);
    const cleanTitles = sanitizeUiTitles({
      ...uiTitlesRef.current,
      anomalyName: content.anomalyName,
      room_home: content.rooms.home.roomTitle,
      room_mediawiki: content.rooms.mediawiki.roomTitle,
      room_languages: content.rooms.languages.roomTitle,
      room_stats: content.rooms.stats.roomTitle,
      room_guide: content.rooms.guide.roomTitle,
      room_sumangeq: content.rooms.sumangeq.roomTitle,
    });
    const showStaff = showStaffInLeaderboardRef.current;
    try {
      await writeStationSettingsPatch(
        {
          stationName: cleanName,
          theme: payloadTheme,
          uiTitles: cleanTitles,
          showStaffInLeaderboard: showStaff,
        },
        {
          stationName: cleanName,
          theme: payloadTheme,
          uiTitles: cleanTitles,
          showStaffInLeaderboard: showStaff,
        },
      );
      const hydrated: ThemeConfig = {...payloadTheme, soundEnabled: theme.soundEnabled};
      lastPublishedThemeRef.current = hydrated;
      uiTitlesRef.current = cleanTitles;
      setUiTitles(cleanTitles);
      setPublishedThemeJson(JSON.stringify(payloadTheme));
      setPublishedStationName(cleanName);
      showToast('Tema global disimpan untuk semua pengguna.');
    } catch (error) {
      console.error('Gagal menyimpan tema global:', error);
      showToast(`Gagal menyimpan tema global: ${formatFriendlyFirestoreError(error)}`);
    } finally {
      setSavingGlobalTheme(false);
    }
  };

  const handleToggleShowStaffInLeaderboard = async (next: boolean) => {
    if (!isAtmin) {
      showToast('Hanya Atmin yang dapat mengubah pengaturan Leaderboard.');
      return;
    }
    if (!auth.currentUser) {
      showToast('Sesi login tidak aktif. Silakan masuk Google kembali.');
      return;
    }
    const prev = showStaffInLeaderboardRef.current;
    showStaffInLeaderboardRef.current = next;
    setShowStaffInLeaderboard(next);
    try {
      await writeStationSettingsPatch(
        {showStaffInLeaderboard: next},
        {showStaffInLeaderboard: next},
      );
      showToast(
        next
          ? 'Poin Admin & Atmin kembali masuk ke Leaderboard.'
          : 'Poin Admin & Atmin tidak masuk ke Leaderboard.',
      );
    } catch (error) {
      console.error('Gagal menyimpan pengaturan showStaffInLeaderboard:', error);
      showStaffInLeaderboardRef.current = prev;
      setShowStaffInLeaderboard(prev);
      showToast(`Gagal menyimpan pengaturan leaderboard: ${formatFriendlyFirestoreError(error)}`);
    }
  };

  const handleChangeGlobalGroup = async (nextGroup: TranslationGroupId) => {
    if (!isAtmin) {
      showToast('Grup terjemahan dikunci secara global oleh Atmin.');
      return;
    }
    if (!auth.currentUser) {
      showToast('Sesi login tidak aktif. Silakan masuk Google kembali.');
      return;
    }
    if (nextGroup === selectedGroupRef.current) return;
    const prev = selectedGroupRef.current;
    selectedGroupRef.current = nextGroup;
    setSelectedGroup(nextGroup);
    setSavingGlobalFocus(true);
    try {
      await writeStationSettingsPatch(
        {activeTranslationGroup: nextGroup},
        {activeTranslationGroup: nextGroup},
      );
      const label =
        TRANSLATION_GROUP_OPTIONS.find((g) => g.id === nextGroup)?.label || nextGroup;
      playSfx('save', theme.soundEnabled);
      showToast(`Grup terjemahan global dikunci ke ${label}.`);
    } catch (error) {
      console.error('Gagal menyimpan activeTranslationGroup:', error);
      selectedGroupRef.current = prev;
      setSelectedGroup(prev);
      showToast(`Gagal menyimpan grup terjemahan global: ${formatFriendlyFirestoreError(error)}`);
    } finally {
      setSavingGlobalFocus(false);
    }
  };

  const handleChangeGlobalLang = async (nextLang: TargetLangCode) => {
    if (!isAtmin) {
      showToast('Aksara/bahasa terjemahan dikunci secara global oleh Atmin.');
      return;
    }
    if (!auth.currentUser) {
      showToast('Sesi login tidak aktif. Silakan masuk Google kembali.');
      return;
    }
    if (nextLang === langCodeRef.current) return;
    const prev = langCodeRef.current;
    langCodeRef.current = nextLang;
    setLangCode(nextLang);
    setSavingGlobalFocus(true);
    try {
      await writeStationSettingsPatch(
        {activeLangCode: nextLang},
        {activeLangCode: nextLang},
      );
      const label =
        TARGET_LANG_OPTIONS.find((l) => l.code === nextLang)?.label || nextLang;
      playSfx('save', theme.soundEnabled);
      showToast(`Target terjemahan global dikunci ke ${label}.`);
    } catch (error) {
      console.error('Gagal menyimpan activeLangCode:', error);
      langCodeRef.current = prev;
      setLangCode(prev);
      showToast(`Gagal menyimpan target aksara global: ${formatFriendlyFirestoreError(error)}`);
    } finally {
      setSavingGlobalFocus(false);
    }
  };

  const handleSaveGlobalTitle = async (key: UiTitleKey | 'stationName', rawNext: string) => {
    if (!isAtmin) return;
    const cleanVal = rawNext.trim().slice(0, 60);
    if (!cleanVal) return;

    const nextStationName = key === 'stationName' ? cleanVal : (content.stationName.trim() || 'OrbitWiki').slice(0, 60);
    const nextTitles: UiTitles =
      key === 'stationName'
        ? sanitizeUiTitles(uiTitlesRef.current)
        : sanitizeUiTitles({...uiTitlesRef.current, [key]: cleanVal});

    // Optimistic local update
    uiTitlesRef.current = nextTitles;
    setUiTitles(nextTitles);
    if (key === 'stationName') {
      setPublishedStationName(cleanVal);
      setContent((prev) => ({...prev, stationName: cleanVal}));
    } else if (key === 'anomalyName') {
      setContent((prev) => ({...prev, anomalyName: cleanVal}));
    } else if (key.startsWith('room_')) {
      const rid = key.replace('room_', '') as Exclude<RoomId, 'anomaly'>;
      setContent((prev) => ({
        ...prev,
        rooms: {...prev.rooms, [rid]: {...prev.rooms[rid], roomTitle: cleanVal}},
      }));
    }

    try {
      await writeStationSettingsPatch(
        {stationName: nextStationName, uiTitles: nextTitles},
        {stationName: nextStationName, uiTitles: nextTitles},
      );
      showToast('Judul disimpan secara global.');
    } catch (error) {
      showToast(`Gagal menyimpan judul: ${formatFriendlyFirestoreError(error)}`);
    }
  };

  const handleSavePublicText = async (rawId: string, rawNext: string) => {
    if (!isAtmin) return;
    const safeId = sanitizeId(rawId);
    const cleanText = rawNext.trim().slice(0, 800);
    if (!safeId || !cleanText) return;

    setPublicTexts((prev) => ({...prev, [safeId]: cleanText}));
    try {
      await setDoc(doc(db, 'texts', safeId), {
        id: safeId,
        text: cleanText,
        isPublic: true,
        updatedAt: serverTimestamp(),
      });
      showToast('Teks disimpan secara global.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `texts/${safeId}`);
    }
  };

  const handleResetButtonLabel = async (rawId: string) => {
    if (!isAtmin) return;
    const safeId = sanitizeId(rawId);
    if (!safeId) return;

    const prevValue = publicTexts[safeId];
    setPublicTexts((prev) => {
      const next = {...prev};
      delete next[safeId];
      return next;
    });
    try {
      await deleteDoc(doc(db, 'texts', safeId));
      showToast('Label tombol dikembalikan ke bawaan.');
    } catch (error) {
      if (prevValue !== undefined) {
        setPublicTexts((prev) => ({...prev, [safeId]: prevValue}));
      }
      handleFirestoreError(error, OperationType.DELETE, `texts/${safeId}`);
    }
  };

  const handleSaveLontaraFont = async (nextFont: LontaraFontConfig | null) => {
    if (!isAtmin) return;
    const prevFont = lontaraFontRef.current;
    const prevFamily = lontaraFontFamily;

    let appliedFamily: string | null = null;
    try {
      appliedFamily = await applyCustomLontaraFont(nextFont);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'File font Lontara tidak valid.');
      return;
    }

    // Apply immediately in UI state before awaiting Firestore round-trip
    lontaraFontRef.current = nextFont;
    setLontaraFont(nextFont);
    setLontaraFontFamily(appliedFamily);

    try {
      const patch = nextFont ? {lontaraFont: nextFont} : {lontaraFont: null};
      if (nextFont) {
        await writeStationSettingsPatch(patch, {lontaraFont: nextFont});
      } else {
        await setDoc(doc(db, 'settings', 'station'), buildStationSettingsDoc({lontaraFont: null}));
      }
      showToast(
        nextFont
          ? `Font Lontara 8-bit "${nextFont.name}" langsung diterapkan untuk Silkscreen.`
          : 'Font Lontara 8-bit dikembalikan ke bawaan.',
      );
    } catch (error) {
      lontaraFontRef.current = prevFont;
      setLontaraFont(prevFont);
      setLontaraFontFamily(prevFamily);
      void applyCustomLontaraFont(prevFont).catch(() => {});
      showToast(`Gagal menyimpan font: ${formatFriendlyFirestoreError(error)}`);
    }
  };

  const handleSaveLontaraMacaFont = async (nextFont: LontaraFontConfig | null) => {
    if (!isAtmin) return;
    const prevFont = lontaraMacaFontRef.current;
    const prevFamily = lontaraMacaFontFamily;

    let appliedFamily: string | null = null;
    try {
      appliedFamily = await applyCustomLontaraMacaFont(nextFont);
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'File font Lontara Maca tidak valid.');
      return;
    }

    // Apply immediately in UI state before awaiting Firestore round-trip
    lontaraMacaFontRef.current = nextFont;
    setLontaraMacaFont(nextFont);
    setLontaraMacaFontFamily(appliedFamily);

    try {
      const ref = doc(db, 'settings', 'lontaraMaca');
      if (nextFont) {
        await setDoc(ref, {
          name: nextFont.name,
          format: nextFont.format,
          dataUrl: nextFont.dataUrl,
          updatedAt: serverTimestamp(),
        });
        showToast(`Font Lontara Maca "${nextFont.name}" langsung menggantikan Noto Sans Buginese.`);
      } else {
        await deleteDoc(ref);
        showToast('Font Lontara Maca dikembalikan ke Noto Sans Buginese.');
      }
    } catch (error) {
      lontaraMacaFontRef.current = prevFont;
      setLontaraMacaFont(prevFont);
      setLontaraMacaFontFamily(prevFamily);
      void applyCustomLontaraMacaFont(prevFont).catch(() => {});
      handleFirestoreError(error, OperationType.WRITE, 'settings/lontaraMaca');
    }
  };

  const handleSaveStationLogo = async (logoUrl: string) => {
    if (!isAtmin) return;
    const cleanLogo = logoUrl.slice(0, 350_000);
    setContent((prev) => ({...prev, stationLogoUrl: cleanLogo || undefined}));
    try {
      await writeStationSettingsPatch(
        {stationLogoUrl: cleanLogo},
        {stationLogoUrl: cleanLogo},
      );
      showToast(cleanLogo ? 'Logo stasiun diperbarui secara global.' : 'Logo stasiun dihapus.');
    } catch (error) {
      showToast(`Gagal menyimpan logo: ${formatFriendlyFirestoreError(error)}`);
    }
  };

  const handleUpdateContent = (next: CustomContent) => {
    if (!isAtmin) return;
    pushSnapshot();
    setContent(next);
    if (next.stationLogoUrl !== content.stationLogoUrl) {
      void handleSaveStationLogo(next.stationLogoUrl || '');
    }
  };

  const handleUpdateCss = (css: string) => {
    if (!isAtmin) return;
    setCustomCss(css);
  };

  const handleUndo = () => {
    if (!isAtmin || historyPast.length === 0) return;
    const prev = historyPast[historyPast.length - 1];
    setHistoryPast((p) => p.slice(0, -1));
    setHistoryFuture((f) => [{theme, content, customCss}, ...f]);
    setTheme(prev.theme);
    setContent(prev.content);
    setCustomCss(prev.customCss);
    showToast('Perubahan diurungkan.');
  };

  const handleRedo = () => {
    if (!isAtmin || historyFuture.length === 0) return;
    const next = historyFuture[0];
    setHistoryFuture((f) => f.slice(1));
    setHistoryPast((p) => [...p, {theme, content, customCss}]);
    setTheme(next.theme);
    setContent(next.content);
    setCustomCss(next.customCss);
    showToast('Perubahan diulangi.');
  };

  const handleResetStudio = () => {
    if (!isAtmin) return;
    pushSnapshot();
    setTheme({...DEFAULT_THEME, soundEnabled: theme.soundEnabled});
    setContent((prev) => ({...DEFAULT_CONTENT, stationLogoUrl: prev.stationLogoUrl}));
    setCustomCss('');
    setAnomalyCountdownSec(DEFAULT_THEME.anomalyIntervalSec);
    showToast('Tampilan dikembalikan ke bawaan (klik Simpan Global untuk menerapkan ke semua).');
  };

  // Room navigation handler
  const handleSelectRoom = useCallback(
    (room: RoomId) => {
      if (isBlockedUser) {
        showToast('Mode inspect aktif — hanya Leaderboard, pengguna online & aktivitas NPC.');
        return;
      }
      setCustomizerOpen(false);
      setRewardsOpen(false);
      setActiveRoom(room);
      if (room === 'anomaly') {
        if (!anomalyMessageId) {
          const picked = pickUntranslatedMessage(null);
          if (picked) setAnomalyMessageId(picked.id);
        }
        setShowAnomalyBanner(false);
        playSfx('anomaly', theme.soundEnabled);
      } else {
        playSfx('open', theme.soundEnabled);
      }
    },
    [isBlockedUser, showToast, anomalyMessageId, pickUntranslatedMessage, theme.soundEnabled],
  );

  const handleJumpRoom = (room: RoomId) => {
    if (isBlockedUser) {
      showToast('Mode inspect aktif — hanya Leaderboard, pengguna online & aktivitas NPC.');
      return;
    }
    setTeleportTarget({room, nonce: Date.now()});
    handleSelectRoom(room);
  };

  const openRewardsDrawer = (tab: RewardsTab = 'prize') => {
    if (isBlockedUser) {
      showToast('Mode inspect aktif — menu poin & kiriman dinonaktifkan.');
      return;
    }
    setActiveRoom(null);
    setCustomizerOpen(false);
    setRewardsTab(tab);
    setRewardsOpen(true);
    playSfx('open', theme.soundEnabled);
  };

  const closePromoModal = () => {
    setPromoOpen(false);
    try {
      sessionStorage.setItem(SESSION_KEY_PROMO, '1');
    } catch {
      // ignore storage errors
    }
  };

  const handleToggleMusic = () => {
    if (musicPlaying) {
      stopDreamcoreMusic();
      setMusicPlaying(false);
    } else {
      const ok = startDreamcoreMusic();
      setMusicPlaying(ok);
      if (ok) showToast('Musik retro dreamcore space aktif.');
    }
  };

  // Explicit Firestore submission sync helper (never fails silently)
  const submitDraftToFirestore = useCallback(
    async (
      meta: {
        messageId: string;
        langCode: string;
        groupId: string;
        key: string;
        source: string;
        translateUrl: string;
        channel: SubmissionChannel;
        fromAnomaly: boolean;
        isRevision: boolean;
      },
      translatedText: string,
      opts?: {silent?: boolean},
    ): Promise<boolean> => {
      if (!firebaseUser) return false;
      const trimmed = translatedText.trim();
      if (!trimmed) return false;

      const anomalyBonusEligible = meta.fromAnomaly && anomalyBonusUsedToday < ANOMALY_DAILY_BONUS_LIMIT;
      const breakdown = calculateSuggestedPoints(meta.source, meta.channel, anomalyBonusEligible);
      const suggestedPoints = Math.max(1, Math.min(30, breakdown.totalPoints + (meta.isRevision ? REVISION_BONUS_POINTS : 0)));
      const safeLangCode = (meta.langCode || 'bug').trim().slice(0, 16) || 'bug';
      const safeGroupId = (meta.groupId || 'mediawiki').trim().slice(0, 60) || 'mediawiki';
      const safeKey = (meta.key || meta.messageId || 'msg').trim().slice(0, 160) || 'msg';
      const safeSource = (meta.source || safeKey).trim().slice(0, 1200) || safeKey;
      const safeTranslateUrl = (meta.translateUrl || buildTranslateWikiUrl(safeLangCode)).trim().slice(0, 500) || buildTranslateWikiUrl('bug');
      const safeDisplayName = (userProfile?.displayName || firebaseUser.displayName || 'Kontributor').trim().slice(0, 80) || 'Kontributor';
      const safeCampaignId = sanitizeId(activeCampaign.id) || 'default_campaign';
      const subId = sanitizeId(`${firebaseUser.uid.slice(0, 12)}_${safeLangCode}_${safeKey}`) || sanitizeId(`sub_${Date.now()}`);
      const subRef = doc(db, 'submissions', subId);

      setSyncStatusByMsg((prev) => ({
        ...prev,
        [meta.messageId]: {status: 'syncing'},
      }));

      try {
        const existingSnap = await getDoc(subRef);
        if (existingSnap.exists()) {
          const cur = existingSnap.data();
          if (cur.status === 'pending') {
            await updateDoc(subRef, {
              translatedText: trimmed.slice(0, 2000),
              channel: meta.channel,
              updatedAt: serverTimestamp(),
            });
            setSyncStatusByMsg((prev) => ({
              ...prev,
              [meta.messageId]: {status: 'synced'},
            }));
            if (!opts?.silent) showToast('Kiriman diperbarui & terkirim ke admin.');
          } else if (cur.status === 'rejected') {
            await updateDoc(subRef, {
              translatedText: trimmed.slice(0, 2000),
              channel: meta.channel,
              status: 'pending',
              awardedPoints: 0,
              reviewNote: '',
              reviewedBy: '',
              updatedAt: serverTimestamp(),
            });
            setSyncStatusByMsg((prev) => ({
              ...prev,
              [meta.messageId]: {status: 'synced'},
            }));
            if (!opts?.silent) showToast('Perbaikan dikirim ulang ke antrean admin.');
          } else {
            setSyncStatusByMsg((prev) => ({
              ...prev,
              [meta.messageId]: {status: 'synced'},
            }));
            if (!opts?.silent) {
              showToast('Terjemahan ini sudah diterima admin.');
            }
          }
        } else {
          await setDoc(subRef, {
            submissionId: subId,
            userId: firebaseUser.uid,
            displayName: safeDisplayName,
            campaignId: safeCampaignId,
            langCode: safeLangCode,
            groupId: safeGroupId,
            messageKey: safeKey,
            sourceText: safeSource,
            translatedText: trimmed.slice(0, 2000),
            translateUrl: safeTranslateUrl,
            channel: meta.channel,
            fromAnomaly: Boolean(meta.fromAnomaly),
            isRevision: Boolean(meta.isRevision),
            suggestedPoints,
            awardedPoints: 0,
            status: 'pending',
            reviewNote: '',
            reviewedBy: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          setSyncStatusByMsg((prev) => ({
            ...prev,
            [meta.messageId]: {status: 'synced'},
          }));
          if (!opts?.silent) {
            const capNote =
              meta.fromAnomaly && !anomalyBonusEligible
                ? ` · kuota bonus Anomali ${ANOMALY_DAILY_BONUS_LIMIT}×/hari habis`
                : '';
            showToast(
              `Terkirim ke admin (est. +${suggestedPoints} poin${meta.isRevision ? ' termasuk revisi' : ''}${capNote}).`,
            );
          }
        }
        return true;
      } catch (error) {
        const msg = formatFriendlyFirestoreError(error);
        console.warn(`Gagal kirim submission ${subId}:`, error);
        setSyncStatusByMsg((prev) => ({
          ...prev,
          [meta.messageId]: {status: 'failed', error: msg},
        }));
        if (!opts?.silent) showToast(`Gagal mengirim ke admin: ${msg}`);
        return false;
      }
    },
    [firebaseUser, userProfile?.displayName, activeCampaign.id, anomalyBonusUsedToday, showToast],
  );

  // Auto-sync pre-existing legacy local drafts once when user signs in with Google
  useEffect(() => {
    if (!authReady || !firebaseUser) return;
    if (autoSyncedUidRef.current === firebaseUser.uid) return;
    if (mySubsLoadedForUidRef.current !== firebaseUser.uid) return;

    autoSyncedUidRef.current = firebaseUser.uid;
    const existingKeys = new Set(mySubmissions.map((s) => `${s.langCode}::${s.messageKey}`));
    const pendingItems: LocalDraftMeta[] = [];

    for (const [lCode, draftMap] of Object.entries(draftsByLang)) {
      const metaMap = draftMetaByLang[lCode] || {};
      for (const [msgId, rawText] of Object.entries(draftMap)) {
        const trimmed = (rawText || '').trim();
        if (!trimmed) continue;
        const mMeta = metaMap[msgId];
        const fallbackMsg = !mMeta ? messages.find((m) => m.id === msgId) : undefined;
        const key = mMeta?.key || fallbackMsg?.key;
        if (!key) continue;
        if (existingKeys.has(`${lCode}::${key}`)) continue;

        pendingItems.push({
          messageId: msgId,
          key,
          groupId: mMeta?.groupId || fallbackMsg?.groupId || 'mediawiki',
          groupLabel: mMeta?.groupLabel || fallbackMsg?.groupLabel || 'MediaWiki',
          langCode: mMeta?.langCode || lCode || 'bug',
          source: mMeta?.source || fallbackMsg?.source || key,
          translateUrl: mMeta?.translateUrl || fallbackMsg?.translateUrl || buildTranslateWikiUrl(lCode),
          text: trimmed,
          channel: mMeta?.channel || 'draft',
          fromAnomaly: Boolean(mMeta?.fromAnomaly),
          isRevision: Boolean(mMeta?.isRevision),
        });
      }
    }

    if (pendingItems.length === 0) return;

    void (async () => {
      let okCount = 0;
      let failCount = 0;
      for (const item of pendingItems.slice(0, 20)) {
        const ok = await submitDraftToFirestore(
          {
            messageId: item.messageId,
            langCode: item.langCode || 'bug',
            groupId: item.groupId,
            key: item.key,
            source: item.source,
            translateUrl: item.translateUrl,
            channel: item.channel,
            fromAnomaly: item.fromAnomaly,
            isRevision: Boolean(item.isRevision),
          },
          item.text,
          {silent: true},
        );
        if (ok) okCount += 1;
        else failCount += 1;
      }
      if (okCount > 0 && failCount === 0) {
        showToast(`${okCount} draf lokal otomatis disinkronkan ke admin.`);
      } else if (failCount > 0) {
        showToast(`${failCount} draf lokal gagal dikirim ke admin. Buka pesan bertanda gagal untuk Kirim ulang.`);
      }
    })();
  }, [authReady, firebaseUser, mySubmissions, draftsByLang, draftMetaByLang, messages, submitDraftToFirestore, showToast]);

  // Save draft locally AND submit to Firestore pending review queue (requires Google login)
  const handleSaveDraft = (
    message: TranslationMessage,
    text: string,
    fromAnomaly = false,
    channel: SubmissionChannel = 'draft',
  ) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    // Logged-out users cannot save drafts (only external translatewiki.net link)
    if (!firebaseUser) {
      showToast('Masuk Google terlebih dahulu untuk menyimpan draf & mendapat poin.');
      return;
    }

    if (channel === 'translatewiki' && !userProfile?.translatewikiId?.trim()) {
      showToast('Isi ID translatewiki.net di Profil terlebih dahulu untuk mengirim ke Wiki.');
      return;
    }

    setDraftsByLang((prev) => ({
      ...prev,
      [langCode]: {
        ...(prev[langCode] || {}),
        [message.id]: trimmed,
      },
    }));
    setDraftMetaByLang((prev) => ({
      ...prev,
      [langCode]: {
        ...(prev[langCode] || {}),
        [message.id]: {
          messageId: message.id,
          key: message.key,
          groupId: message.groupId,
          groupLabel: message.groupLabel,
          langCode,
          source: message.source,
          translateUrl: message.translateUrl,
          text: trimmed,
          channel,
          fromAnomaly,
          isRevision: Boolean(message.isRevision),
        },
      },
    }));
    playSfx('save', theme.soundEnabled);

    if (fromAnomaly) {
      setAnomalyPhase('calm');
      setShowAnomalyBanner(false);
      setAnomalyCountdownSec(theme.anomalyIntervalSec);
      const nextMsg = pickUntranslatedMessage(message.id);
      setAnomalyMessageId(nextMsg?.id || null);
      setAnomalyRevisionOverride(nextMsg?.isRevision ? nextMsg : null);
      window.setTimeout(() => {
        setAnomalyPhase('searching');
      }, 6500);
    }

    void submitDraftToFirestore(
      {
        messageId: message.id,
        langCode,
        groupId: message.groupId,
        key: message.key,
        source: message.source,
        translateUrl: message.translateUrl,
        channel,
        fromAnomaly,
        isRevision: Boolean(message.isRevision),
      },
      trimmed,
    );
  };

  const handleRetrySync = (message: TranslationMessage) => {
    if (!firebaseUser) {
      showToast('Masuk Google terlebih dahulu untuk mengirim ulang.');
      return;
    }
    const existingText = (currentDrafts[message.id] || '').trim();
    if (!existingText) return;
    const mMeta = (draftMetaByLang[langCode] || {})[message.id];
    void submitDraftToFirestore(
      {
        messageId: message.id,
        langCode,
        groupId: mMeta?.groupId || message.groupId,
        key: mMeta?.key || message.key,
        source: mMeta?.source || message.source,
        translateUrl: mMeta?.translateUrl || message.translateUrl,
        channel: mMeta?.channel || 'draft',
        fromAnomaly: Boolean(mMeta?.fromAnomaly),
        isRevision: Boolean(mMeta?.isRevision || message.isRevision),
      },
      existingText,
    );
  };

  // Moderator / Atmin review handler (auto-reject duplicate accepted translations + referral +11 reward at 22 approved)
  const handleReviewSubmission = async (
    sub: SubmissionRecord,
    decision: 'approved' | 'rejected' | 'pending',
    awardedPoints: number,
    note: string,
  ) => {
    if (!firebaseUser || !isReviewer) return;

    const normTarget = normalizeTranslationText(sub.translatedText);

    // Check if an identical translation for the same messageKey & langCode is ALREADY approved
    if (decision === 'approved' && normTarget) {
      const existingApprovedDup = allSubmissions.find(
        (other) =>
          other.submissionId !== sub.submissionId &&
          other.status === 'approved' &&
          other.langCode === sub.langCode &&
          other.messageKey === sub.messageKey &&
          normalizeTranslationText(other.translatedText) === normTarget,
      );
      if (existingApprovedDup) {
        try {
          await updateDoc(doc(db, 'submissions', sub.submissionId), {
            status: 'rejected',
            awardedPoints: 0,
            reviewNote: 'Ditolak otomatis: terjemahan sama persis dengan kiriman yang sudah diterima.',
            reviewedBy: firebaseUser.uid,
            updatedAt: serverTimestamp(),
          });
          showToast('Ditolak otomatis: terjemahan sama dengan yang sudah diterima admin.');
        } catch (error) {
          handleFirestoreError(error, OperationType.WRITE, `submissions/${sub.submissionId}`);
        }
        return;
      }
    }

    const clampedPts = decision === 'approved' ? Math.max(0, Math.min(30, Math.round(awardedPoints))) : 0;
    const prevApproved = sub.status === 'approved';
    const nextApproved = decision === 'approved';
    const deltaPoints = clampedPts - (prevApproved ? sub.awardedPoints : 0);
    const deltaCount = (nextApproved ? 1 : 0) - (prevApproved ? 1 : 0);

    try {
      const targetUserRef = doc(db, 'users', sub.userId);
      const userSnap = await getDoc(targetUserRef);
      const batch = writeBatch(db);
      batch.update(doc(db, 'submissions', sub.submissionId), {
        status: decision,
        awardedPoints: clampedPts,
        reviewNote: note.trim().slice(0, 400),
        reviewedBy: decision === 'pending' ? '' : firebaseUser.uid,
        updatedAt: serverTimestamp(),
      });

      // Auto-reject any OTHER pending duplicates with the same normalized translation
      let autoRejectedCount = 0;
      if (decision === 'approved' && normTarget) {
        const pendingDups = allSubmissions.filter(
          (other) =>
            other.submissionId !== sub.submissionId &&
            other.status === 'pending' &&
            other.langCode === sub.langCode &&
            other.messageKey === sub.messageKey &&
            normalizeTranslationText(other.translatedText) === normTarget,
        );
        for (const dup of pendingDups.slice(0, 25)) {
          batch.update(doc(db, 'submissions', dup.submissionId), {
            status: 'rejected',
            awardedPoints: 0,
            reviewNote: `Ditolak otomatis: terjemahan sama dengan kiriman ${sub.displayName} yang sudah diterima.`,
            reviewedBy: firebaseUser.uid,
            updatedAt: serverTimestamp(),
          });
          autoRejectedCount += 1;
        }
      }

      let referralAwardedNow = false;
      if (userSnap.exists() && (deltaPoints !== 0 || deltaCount !== 0)) {
        const uData = userSnap.data();
        const nextTotalPts = Math.max(0, Math.min(1_000_000, (Number(uData.approvedPoints) || 0) + deltaPoints));
        const nextTotalCount = Math.max(0, Math.min(100_000, (Number(uData.approvedCount) || 0) + deltaCount));
        const userPatch: Record<string, unknown> = {
          approvedPoints: nextTotalPts,
          approvedCount: nextTotalCount,
          updatedAt: serverTimestamp(),
        };

        // Check static referral milestone (22 approved translations -> +11 pts for referrer)
        const refUid = typeof uData.referredByUid === 'string' ? uData.referredByUid.trim() : '';
        const alreadyRewarded = Boolean(uData.referralRewarded);
        if (
          decision === 'approved' &&
          refUid &&
          refUid !== sub.userId &&
          !alreadyRewarded &&
          nextTotalCount >= REFERRAL_TARGET_TRANSLATIONS
        ) {
          const referrerRef = doc(db, 'users', refUid);
          const referrerSnap = await getDoc(referrerRef);
          if (referrerSnap.exists()) {
            const rData = referrerSnap.data();
            batch.update(referrerRef, {
              approvedPoints: Math.min(1_000_000, (Number(rData.approvedPoints) || 0) + REFERRAL_BONUS_POINTS),
              updatedAt: serverTimestamp(),
            });
            userPatch.referralRewarded = true;
            referralAwardedNow = true;
          }
        }

        batch.update(targetUserRef, userPatch);
      }

      await batch.commit();
      playSfx('save', theme.soundEnabled);
      const extraMsgs: string[] = [];
      if (autoRejectedCount > 0) extraMsgs.push(`${autoRejectedCount} duplikat ditolak otomatis`);
      if (referralAwardedNow) extraMsgs.push(`bonus referal +${REFERRAL_BONUS_POINTS} poin cair`);
      const suffix = extraMsgs.length > 0 ? ` · ${extraMsgs.join(', ')}` : '';
      showToast(
        decision === 'approved'
          ? `Diterima (+${clampedPts} poin untuk ${sub.displayName})${suffix}.`
          : decision === 'rejected'
            ? `Kiriman ${sub.displayName} ditolak (0 poin).`
            : `Kiriman ${sub.displayName} dikembalikan ke status menunggu.`,
      );
      void refreshLeaderboard();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `submissions/${sub.submissionId}`);
    }
  };

  const handleResubmitRejected = async (sub: SubmissionRecord, nextText: string): Promise<boolean> => {
    if (!firebaseUser) return false;
    const trimmed = nextText.trim();
    if (!trimmed) return false;
    try {
      await updateDoc(doc(db, 'submissions', sub.submissionId), {
        translatedText: trimmed.slice(0, 2000),
        channel: sub.channel,
        status: 'pending',
        awardedPoints: 0,
        reviewNote: '',
        reviewedBy: '',
        updatedAt: serverTimestamp(),
      });
      showToast('Perbaikan berhasil dikirim ulang ke antrean admin.');
      return true;
    } catch (error) {
      showToast(`Gagal mengirim ulang: ${formatFriendlyFirestoreError(error)}`);
      return false;
    }
  };

  const handleMarkSubmissionSent = async (sub: SubmissionRecord) => {
    if (!userProfile?.translatewikiId?.trim()) {
      showToast('Isi ID translatewiki.net di Profil terlebih dahulu.');
      return;
    }
    try {
      await updateDoc(doc(db, 'submissions', sub.submissionId), {
        channel: 'translatewiki',
        updatedAt: serverTimestamp(),
      });
      showToast('Status ditandai sudah dikirim ke translatewiki.net.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `submissions/${sub.submissionId}`);
    }
  };

  const handleDeleteSubmission = async (sub: SubmissionRecord) => {
    try {
      if (isAtmin && sub.status === 'approved' && sub.awardedPoints > 0) {
        const targetUserRef = doc(db, 'users', sub.userId);
        const userSnap = await getDoc(targetUserRef);
        const batch = writeBatch(db);
        batch.delete(doc(db, 'submissions', sub.submissionId));
        if (userSnap.exists()) {
          const uData = userSnap.data();
          batch.update(targetUserRef, {
            approvedPoints: Math.max(0, (Number(uData.approvedPoints) || 0) - sub.awardedPoints),
            approvedCount: Math.max(0, (Number(uData.approvedCount) || 0) - 1),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      } else {
        await deleteDoc(doc(db, 'submissions', sub.submissionId));
      }
      showToast('Kiriman dihapus.');
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `submissions/${sub.submissionId}`);
    }
  };

  const handleSaveCampaign = async (campaign: CampaignPeriod) => {
    if (!isAtmin) return;
    const cid = sanitizeId(campaign.id);
    const ref = doc(db, 'campaigns', cid);
    try {
      const existing = await getDoc(ref);
      if (existing.exists()) {
        await updateDoc(ref, {
          title: campaign.title,
          prizeName: campaign.prizeName,
          prizeValueIdr: campaign.prizeValueIdr,
          targetPoints: campaign.targetPoints,
          periodStart: campaign.periodStart,
          periodEnd: campaign.periodEnd,
          description: campaign.description,
          imageUrl: campaign.imageUrl.slice(0, 350_000),
          isActive: campaign.isActive,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ...campaign,
          id: cid,
          imageUrl: campaign.imageUrl.slice(0, 350_000),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      setCampaigns((prev) => {
        const others = prev
          .filter((c) => c.id !== cid)
          .map((c) => (campaign.isActive ? {...c, isActive: false} : c));
        return [{...campaign, id: cid}, ...others];
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `campaigns/${cid}`);
    }
  };

  // Profile, Referral, Role Switch (atmin), and End Event & Reset Points (atmin) handlers
  const handleUpdateOwnProfile = async (patch: {dialect: string; translatewikiId: string}) => {
    if (!firebaseUser) return;
    try {
      await updateDoc(doc(db, 'users', firebaseUser.uid), {
        dialect: patch.dialect.trim().slice(0, 60),
        translatewikiId: patch.translatewikiId.trim().slice(0, 80),
        updatedAt: serverTimestamp(),
      });
      showToast('Profil berhasil disimpan.');
      void refreshLeaderboard();
    } catch (error) {
      const msg = formatFriendlyFirestoreError(error);
      showToast(`Gagal menyimpan profil: ${msg}`);
    }
  };

  const handleApplyReferralCode = async (rawCode: string) => {
    if (!firebaseUser || !userProfile) return;
    const code = rawCode.trim().toUpperCase();
    if (!code) return;
    if (userProfile.referredByCode) {
      showToast('Kode referal sudah pernah digunakan.');
      return;
    }
    if (code === (userProfile.referralCode || getStaticReferralCode(firebaseUser.uid))) {
      showToast('Tidak dapat menggunakan kode referal sendiri.');
      return;
    }
    try {
      const q = query(
        collection(db, 'users'),
        where('approvedPoints', '>=', 0),
        where('referralCode', '==', code),
        limit(1),
      );
      const snap = await getDocs(q);
      if (snap.empty) {
        showToast('Kode referal tidak ditemukan.');
        return;
      }
      const referrerDoc = snap.docs[0];
      const referrerUid = referrerDoc.id;
      if (referrerUid === firebaseUser.uid) {
        showToast('Tidak dapat menggunakan kode referal sendiri.');
        return;
      }
      await updateDoc(doc(db, 'users', firebaseUser.uid), {
        referredByCode: code,
        referredByUid: referrerUid,
        updatedAt: serverTimestamp(),
      });
      showToast(
        `Kode referal terpasang! Pengajak akan menerima +${REFERRAL_BONUS_POINTS} poin setelah ${REFERRAL_TARGET_TRANSLATIONS} terjemahanmu diterima.`,
      );
    } catch (error) {
      showToast(`Gagal memakai kode referal: ${formatFriendlyFirestoreError(error)}`);
    }
  };

  const handleToggleUserRole = async (target: UserProfile, nextRole: Exclude<UserRole, 'atmin'>) => {
    if (!isAtmin || !firebaseUser) return;
    if (target.role === 'atmin') {
      showToast('Status Atmin utama tidak bisa diubah dari sini.');
      return;
    }
    try {
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', target.uid), {
        role: nextRole,
        updatedAt: serverTimestamp(),
      });
      const adminMarkerRef = doc(db, 'admins', target.uid);
      if (nextRole === 'admin') {
        batch.set(adminMarkerRef, {
          uid: target.uid,
          addedAt: serverTimestamp(),
        });
      } else {
        batch.delete(adminMarkerRef);
      }
      await batch.commit();
      setAllUsers((prev) => prev.map((u) => (u.uid === target.uid ? {...u, role: nextRole} : u)));
      setLeaderboard((prev) => prev.map((u) => (u.uid === target.uid ? {...u, role: nextRole} : u)));
      showToast(
        nextRole === 'admin'
          ? `${target.displayName} sekarang Admin (bisa memeriksa laporan).`
          : `${target.displayName} dikembalikan menjadi User biasa.`,
      );
    } catch (error) {
      showToast(`Gagal mengubah peran: ${formatFriendlyFirestoreError(error)}`);
    }
  };

  const handleToggleUserBlock = async (target: UserProfile, blocked: boolean) => {
    if (!isAtmin || !firebaseUser) return;
    if (target.role === 'atmin' || target.uid === firebaseUser.uid) {
      showToast('Akun Atmin tidak dapat diblokir.');
      return;
    }
    try {
      await updateDoc(doc(db, 'users', target.uid), {
        isBlocked: blocked,
        updatedAt: serverTimestamp(),
      });
      setAllUsers((prev) => prev.map((u) => (u.uid === target.uid ? {...u, isBlocked: blocked} : u)));
      setLeaderboard((prev) => prev.map((u) => (u.uid === target.uid ? {...u, isBlocked: blocked} : u)));
      showToast(
        blocked
          ? `${target.displayName} diblokir (mode inspect saja).`
          : `Blokir ${target.displayName} dibuka.`,
      );
    } catch (error) {
      showToast(`Gagal mengubah status blokir: ${formatFriendlyFirestoreError(error)}`);
    }
  };

  const handleEndEventAndReset = async (eventTitle: string) => {
    if (!isAtmin || !firebaseUser) return;
    const cleanTitle = eventTitle.trim().slice(0, 120) || activeCampaign.title || 'Laporan Event OrbitWiki Bugis';
    try {
      const usersSnap = await getDocs(
        query(collection(db, 'users'), where('approvedPoints', '>=', 0), limit(500)),
      );
      const allUsersList = usersSnap.docs.map((docSnap) =>
        mapUserDoc(docSnap.id, docSnap.data() as Record<string, unknown>),
      );

      const topUsers = [...allUsersList]
        .filter((u) => {
          if (!(u.approvedPoints > 0 || u.approvedCount > 0)) return false;
          if (!showStaffInLeaderboardRef.current && (u.role === 'atmin' || u.role === 'admin')) {
            return false;
          }
          return true;
        })
        .sort((a, b) => b.approvedCount - a.approvedCount || b.approvedPoints - a.approvedPoints)
        .slice(0, 15)
        .map((u) => ({
          uid: u.uid,
          displayName: u.displayName,
          dialect: u.dialect || '',
          approvedPoints: u.approvedPoints,
          approvedCount: u.approvedCount,
        }));

      const glossary = computeGlossaryStats(allSubmissions, 60);
      const totalApproved = allSubmissions.filter((s) => s.status === 'approved').length;
      const totalRejected = allSubmissions.filter((s) => s.status === 'rejected').length;
      const reportId = sanitizeId(`event_${Date.now()}`);

      await setDoc(doc(db, 'eventReports', reportId), {
        id: reportId,
        title: cleanTitle,
        isPublic: true,
        totalSubmissions: allSubmissions.length,
        totalApproved,
        totalRejected,
        topUsers,
        glossary,
        endedAt: serverTimestamp(),
      });

      // Reset points & approvedCount for all users in batches of up to 400
      const docsToReset = usersSnap.docs.filter((d) => {
        const data = d.data();
        return (Number(data.approvedPoints) || 0) > 0 || (Number(data.approvedCount) || 0) > 0;
      });
      for (let i = 0; i < docsToReset.length; i += 400) {
        const chunk = docsToReset.slice(i, i + 400);
        const batch = writeBatch(db);
        for (const uDoc of chunk) {
          batch.update(uDoc.ref, {
            approvedPoints: 0,
            approvedCount: 0,
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
      }

      playSfx('save', theme.soundEnabled);
      showToast(`Event "${cleanTitle}" diakhiri. Laporan tersimpan & poin semua pengguna direset.`);
      void refreshLeaderboard();
    } catch (error) {
      showToast(`Gagal mengakhiri event: ${formatFriendlyFirestoreError(error)}`);
    }
  };

  // Bugis exclusive: switching to any non-Bugis language redirects straight to translatewiki.net
  const handleSelectLanguage = (code: string) => {
    const cleanCode = code.trim().toLowerCase();
    if (cleanCode === 'bug' || cleanCode === 'bug-bugi') {
      if (isAtmin) {
        void handleChangeGlobalLang(cleanCode);
      } else {
        const label =
          TARGET_LANG_OPTIONS.find((l) => l.code === langCodeRef.current)?.label ||
          langCodeRef.current;
        playSfx('talk', theme.soundEnabled);
        showToast(`Target terjemahan dikunci global oleh Atmin ke ${label}.`);
      }
      return;
    }
    if (!cleanCode) return;
    const url = buildTranslateWikiUrl(cleanCode, selectedGroup);
    window.open(url, '_blank', 'noopener,noreferrer');
    showToast(`Membuka translatewiki.net untuk bahasa ${cleanCode}.`);
  };

  const handleCopyBeforeOfficial = (text: string) => {
    if (!text.trim()) return;
    navigator.clipboard
      ?.writeText(text)
      .then(() => showToast('Teks disalin — silakan tempel di translatewiki.net.'))
      .catch(() => {
        // ignore clipboard permission errors
      });
  };

  // Exports
  const handleExportHtml = () => {
    const html = buildStandaloneHtml(
      theme,
      content,
      activeLang,
      messages,
      currentDrafts,
      customCss,
      lontaraMacaFont,
    );
    downloadTextFile(`orbitwiki-${activeLang.code}.html`, html, 'text/html;charset=utf-8');
    showToast('File HTML mandiri diunduh.');
  };

  const handleCopyCss = async () => {
    const snippet = buildCssSnippet(theme, customCss);
    try {
      await navigator.clipboard.writeText(snippet);
      showToast('CSS kustom disalin ke clipboard.');
    } catch {
      downloadTextFile('orbitwiki-theme.css', snippet, 'text/css;charset=utf-8');
      showToast('CSS kustom diunduh sebagai file.');
    }
  };

  const handleExportTranslations = () => {
    const payload = {
      language: activeLang.code,
      languageName: activeLang.name,
      exportedAt: new Date().toISOString(),
      drafts: messages
        .filter((m) => Boolean(currentDrafts[m.id]))
        .map((m) => ({
          group: m.groupId,
          key: m.key,
          source: m.source,
          translation: currentDrafts[m.id],
          translateUrl: m.translateUrl,
        })),
    };
    downloadTextFile(
      `mediawiki-drafts-${activeLang.code}.json`,
      JSON.stringify(payload, null, 2),
      'application/json;charset=utf-8',
    );
    showToast('Draf terjemahan JSON diunduh.');
  };

  // Quick logo compress helper when user uploads via CustomizerPanel
  const handleCustomizerUpdateContent = (next: CustomContent) => {
    if (next.stationLogoUrl && next.stationLogoUrl.length > 340_000) {
      // Keep it local only if oversized, warn politely
      showToast('Gunakan gambar logo lebih kecil agar tersimpan ke server.');
    }
    handleUpdateContent(next);
  };

  // Touch D-Pad helper
  const setPadDir = (dir: keyof VirtualInput, active: boolean) => {
    virtualInputRef.current[dir] = active;
  };

  const headingFont = theme.fontMode === 'pixel_clean' ? 'font-pixel' : 'font-sans font-bold';
  const userPoints = userProfile?.approvedPoints ?? 0;
  const targetPoints = activeCampaign.targetPoints || DEFAULT_TARGET_POINTS;
  const progressPct = Math.min(100, Math.round((userPoints / Math.max(1, targetPoints)) * 1000) / 10);
  const pendingAdminCount = allSubmissions.filter((s) => s.status === 'pending').length;

  return (
    <EditableTextProvider
      isAdmin={isAtmin}
      texts={publicTexts}
      saveText={(id, next) => void handleSavePublicText(id, next)}
    >
      <div
        className="relative flex h-dvh w-full flex-col overflow-hidden"
        style={{backgroundColor: theme.spaceBg, color: theme.text}}
      >
      {/* Dynamic user custom CSS injection */}
      {customCss.trim() && <style id="orbitwiki-custom-css">{customCss}</style>}

      {/* Optional subtle GBA scanline overlay */}
      {theme.scanlines && <div className="scanline-overlay fixed inset-0 z-50" aria-hidden="true" />}

      {/* Minimalist Top Bar */}
      <header
        className="z-20 flex h-12 shrink-0 items-center justify-between gap-4 px-3.5 md:px-5"
        style={{backgroundColor: theme.panel, borderBottom: `2px solid ${theme.border}`}}
      >
        {/* Left: Station logo + name */}
        <button
          type="button"
          onClick={() => {
            setActiveRoom(null);
            setRewardsOpen(false);
            setCustomizerOpen(false);
          }}
          className={`${headingFont} inline-flex shrink-0 items-center gap-2 whitespace-nowrap text-sm tracking-tight md:text-base`}
          style={{color: theme.accent}}
        >
          {content.stationLogoUrl && (
            <img
              src={content.stationLogoUrl}
              alt=""
              className="h-7 w-7 rounded-sm object-contain"
              style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
            />
          )}
          <EditableTitle
            value={content.stationName}
            isAdmin={isAtmin}
            onSave={(next) => void handleSaveGlobalTitle('stationName', next)}
          />
        </button>

        {/* Center: Minimal focused navigation */}
        <nav className="hidden items-center gap-6 text-xs font-medium md:flex" aria-label="Navigasi utama">
          {!isBlockedUser && (
            <>
              <button
                type="button"
                onClick={() => handleJumpRoom('mediawiki')}
                className="shrink-0 whitespace-nowrap hover:underline"
                style={{color: activeRoom === 'mediawiki' ? theme.accent : theme.muted}}
              >
                <EditableTitle
                  value={uiTitles.navTranslate || 'Terjemah'}
                  isAdmin={isAtmin}
                  onSave={(next) => void handleSaveGlobalTitle('navTranslate', next)}
                />
              </button>
              <button
                type="button"
                onClick={() => openRewardsDrawer('prize')}
                className="shrink-0 whitespace-nowrap hover:underline"
                style={{color: rewardsOpen && rewardsTab !== 'admin' ? theme.accent : theme.muted}}
              >
                <EditableTitle
                  value={uiTitles.navRewards || 'Poin & Kaus'}
                  isAdmin={isAtmin}
                  onSave={(next) => void handleSaveGlobalTitle('navRewards', next)}
                />
              </button>
              <button
                type="button"
                onClick={() => handleJumpRoom('languages')}
                className="shrink-0 whitespace-nowrap hover:underline"
                style={{color: activeRoom === 'languages' ? theme.accent : theme.muted}}
              >
                <EditableTitle
                  value={uiTitles.navLanguages || 'Bahasa'}
                  isAdmin={isAtmin}
                  onSave={(next) => void handleSaveGlobalTitle('navLanguages', next)}
                />{' '}
                ({activeLang.code})
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => {
              setLeaderboardOpen(true);
              void refreshLeaderboard();
              playSfx('open', theme.soundEnabled);
            }}
            className="shrink-0 whitespace-nowrap hover:underline"
            style={{color: leaderboardOpen ? theme.accent : theme.muted}}
          >
            Leaderboard
          </button>
          {isReviewer && (
            <button
              type="button"
              onClick={() => {
                setActiveRoom(null);
                setRewardsOpen(false);
                setCustomizerOpen(false);
                setAdminReportOpen(true);
                playSfx('open', theme.soundEnabled);
              }}
              className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap hover:underline"
              style={{color: adminReportOpen ? theme.accent : theme.muted}}
              title="Buka dasbor laporan seluruh terjemahan"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <EditableTitle
                value={uiTitles.navAdmin || (isAtmin ? 'Atmin' : 'Admin')}
                isAdmin={isAtmin}
                onSave={(next) => void handleSaveGlobalTitle('navAdmin', next)}
              />
              {pendingAdminCount > 0 ? ` (${pendingAdminCount})` : ''}
            </button>
          )}
        </nav>

        {/* Right: About, Tutorial help, Profile button, Points chip, Sign Out button, and admin theme trigger */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setAboutOpen(true);
              playSfx('open', theme.soundEnabled);
            }}
            className="flex h-8 w-8 items-center justify-center rounded transition-opacity hover:opacity-85"
            style={{
              backgroundColor: aboutOpen ? theme.accent : theme.surface,
              color: aboutOpen ? theme.accentInk : theme.muted,
              border: `1px solid ${theme.border}`,
            }}
            aria-label="Tentang Aplikasi"
            title="Tentang Aplikasi OrbitWiki Bugis"
          >
            <Info className="h-4 w-4" />
          </button>
          {!isBlockedUser && (
            <button
              type="button"
              onClick={() => {
                setTutorialOpen(true);
                playSfx('open', theme.soundEnabled);
              }}
              className="flex h-8 w-8 items-center justify-center rounded transition-opacity hover:opacity-85"
              style={{
                backgroundColor: tutorialOpen ? theme.accent : theme.surface,
                color: tutorialOpen ? theme.accentInk : theme.muted,
                border: `1px solid ${theme.border}`,
              }}
              aria-label="Panduan Kontributor Baru"
              title="Panduan Dialek, translatewiki, Ejaan & Hadiah"
            >
              <HelpCircle className="h-4 w-4" />
            </button>
          )}
          {firebaseUser ? (
            <>
              {isReviewer && (
                <button
                  type="button"
                  onClick={() => {
                    setActiveRoom(null);
                    setRewardsOpen(false);
                    setCustomizerOpen(false);
                    setAdminReportOpen(true);
                    playSfx('open', theme.soundEnabled);
                  }}
                  className="inline-flex items-center gap-1 rounded px-2 py-1.5 text-xs font-semibold md:hidden"
                  style={{backgroundColor: theme.surface, color: theme.accent, border: `1px solid ${theme.accent}`}}
                  title="Dasbor Laporan Admin"
                  aria-label="Buka Dasbor Laporan Admin"
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {pendingAdminCount > 0 && <span className="font-mono text-[10px]">{pendingAdminCount}</span>}
                </button>
              )}
              {!isBlockedUser && (
                <button
                  type="button"
                  onClick={() => openRewardsDrawer(isReviewer ? 'admin' : 'prize')}
                  className="inline-flex h-8 items-center gap-1.5 rounded px-2.5 text-xs font-semibold"
                  style={{backgroundColor: theme.surface, color: theme.text, border: `1px solid ${theme.border}`}}
                  title="Lihat poin & kiriman"
                >
                  <Award className="h-3.5 w-3.5" style={{color: theme.accent}} />
                  <span className="font-mono tabular-nums">{userPoints.toLocaleString('id-ID')}</span>
                </button>
              )}

              {/* Account Dropdown Menu: Profil, Setting Tema (Atmin), Keluar */}
              <div ref={accountMenuRef} className="relative">
                <button
                  type="button"
                  onClick={() => setAccountMenuOpen((v) => !v)}
                  aria-expanded={accountMenuOpen}
                  aria-haspopup="menu"
                  className="inline-flex h-8 items-center gap-1.5 rounded px-2 text-xs font-semibold transition-opacity hover:opacity-90"
                  style={{
                    backgroundColor: accountMenuOpen ? theme.accent : theme.surface,
                    color: accountMenuOpen ? theme.accentInk : theme.text,
                    border: `1px solid ${accountMenuOpen ? theme.accent : isAtmin ? '#ef4444' : theme.border}`,
                  }}
                  title="Menu Akun (Profil, Setting Tema, Keluar)"
                >
                  <span
                    className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-bold"
                    style={{
                      backgroundColor: isAtmin ? '#09090b' : isReviewer ? '#f8fafc' : theme.panel,
                      color: isAtmin ? '#f87171' : isReviewer ? '#dc2626' : theme.accent,
                      border: `1px solid ${isAtmin || isReviewer ? '#ef4444' : theme.border}`,
                    }}
                  >
                    {(userProfile?.displayName || firebaseUser.displayName || 'U').slice(0, 1).toUpperCase()}
                  </span>
                  <span className="hidden max-w-[96px] truncate sm:inline">
                    {userProfile?.displayName || firebaseUser.displayName || 'Akun'}
                  </span>
                  <ChevronDown className={`h-3.5 w-3.5 shrink-0 transition-transform ${accountMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                {accountMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-1.5 w-56 overflow-hidden rounded shadow-2xl"
                    style={{
                      backgroundColor: theme.panel,
                      color: theme.text,
                      border: `1.5px solid ${theme.border}`,
                      zIndex: 60,
                    }}
                  >
                    <div
                      className="px-3 py-2.5"
                      style={{backgroundColor: theme.surface, borderBottom: `1px solid ${theme.border}`}}
                    >
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-xs font-bold">
                          {userProfile?.displayName || firebaseUser.displayName || 'Kontributor'}
                        </span>
                        {(isAtmin || isReviewer) && (
                          <span
                            className="shrink-0 rounded px-1 py-0.5 text-[9px] font-bold"
                            style={{
                              backgroundColor: isAtmin ? '#09090b' : '#f8fafc',
                              color: isAtmin ? '#fca5a5' : '#dc2626',
                              border: '1px solid #ef4444',
                            }}
                          >
                            {isAtmin ? 'Atmin' : 'Admin'}
                          </span>
                        )}
                      </div>
                      <div className="mt-0.5 truncate text-[10px]" style={{color: theme.muted}}>
                        {firebaseUser.email || ''}
                      </div>
                    </div>

                    <div className="p-1">
                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          setSelectedProfileUid(firebaseUser.uid);
                          setUsersModalOpen(true);
                          void refreshLeaderboard();
                          playSfx('open', theme.soundEnabled);
                        }}
                        className="flex w-full items-center gap-2.5 rounded px-2.5 py-2 text-left text-xs font-medium transition-colors hover:bg-white/10"
                      >
                        <UserIcon className="h-3.5 w-3.5 shrink-0" style={{color: theme.accent}} />
                        <span>Profil Saya</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          setUiSuggestionsOpen(true);
                          playSfx('open', theme.soundEnabled);
                        }}
                        className="flex w-full items-center gap-2.5 rounded px-2.5 py-2 text-left text-xs font-medium transition-colors hover:bg-white/10"
                      >
                        <Languages className="h-3.5 w-3.5 shrink-0" style={{color: theme.accent}} />
                        <span>Saran Bahasa Bugis</span>
                      </button>

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          setAboutOpen(true);
                          playSfx('open', theme.soundEnabled);
                        }}
                        className="flex w-full items-center gap-2.5 rounded px-2.5 py-2 text-left text-xs font-medium transition-colors hover:bg-white/10"
                      >
                        <Info className="h-3.5 w-3.5 shrink-0" style={{color: theme.accent}} />
                        <span>Tentang Aplikasi</span>
                      </button>

                      {isAtmin && (
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setAccountMenuOpen(false);
                            setActiveRoom(null);
                            setRewardsOpen(false);
                            setCustomizerOpen(true);
                            playSfx('open', theme.soundEnabled);
                          }}
                          className="flex w-full items-center gap-2.5 rounded px-2.5 py-2 text-left text-xs font-medium transition-colors hover:bg-white/10"
                        >
                          <Palette className="h-3.5 w-3.5 shrink-0" style={{color: theme.accent}} />
                          <span>Setting Tema Global</span>
                        </button>
                      )}

                      <div className="my-1 border-t" style={{borderColor: theme.border}} />

                      <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          void handleSignOut();
                        }}
                        className="flex w-full items-center gap-2.5 rounded px-2.5 py-2 text-left text-xs font-medium transition-colors hover:bg-red-500/15"
                        style={{color: '#fca5a5'}}
                      >
                        <LogOut className="h-3.5 w-3.5 shrink-0" />
                        <span>{getButtonLabel(publicTexts, 'btn_header_logout')}</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </>
          ) : (
            <button
              type="button"
              disabled={authLoading}
              onClick={() => void handleSignIn()}
              className="pixel-btn inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-1.5 text-xs font-semibold disabled:opacity-60"
              style={{backgroundColor: theme.accent, color: theme.accentInk}}
            >
              <LogIn className="h-3.5 w-3.5" />
              {getButtonLabel(publicTexts, 'btn_header_login')}
            </button>
          )}
    </div>
  </header>

  {/* Main Interactive Space Station Canvas Stage */}
  <main className="relative min-h-0 flex-1 overflow-hidden">
    <StationCanvas
      theme={theme}
      content={displayContent}
      activeRoom={activeRoom}
      anomalyPhase={anomalyPhase}
      anomalyCountdownSec={anomalyCountdownSec}
      virtualInputRef={virtualInputRef}
      teleportTarget={teleportTarget}
      onlineUsers={onlineUsers}
      registeredUsers={allUsers.length > 0 ? allUsers : leaderboard}
      currentUserUid={firebaseUser?.uid}
      currentUserRole={isAtmin ? 'atmin' : userProfile?.role || 'user'}
      currentUserLabel={userProfile?.displayName || firebaseUser?.displayName || undefined}
      playerPose={
        activeRoom ||
        madingOpen ||
        leaderboardOpen ||
        glossaryOpen ||
        uiSuggestionsOpen ||
        chatOpen ||
        rewardsOpen ||
        usersModalOpen
          ? 'interact'
          : 'idle'
      }
      onSelectRoom={handleSelectRoom}
      onNearEntityChange={setNearEntity}
      onNearBoardChange={setNearBoard}
      onOpenMading={() => {
        setMadingOpen(true);
        playSfx('open', theme.soundEnabled);
      }}
      onOpenLeaderboard={() => {
        setLeaderboardOpen(true);
        void refreshLeaderboard();
        playSfx('open', theme.soundEnabled);
      }}
      madingCount={madingPosts.length}
      onStepSound={() => playSfx('step', theme.soundEnabled)}
      onPlayerMove={handlePlayerMove}
      onSelectOnlineUser={(uid) => {
        setSelectedProfileUid(uid);
        setUsersModalOpen(true);
        void refreshLeaderboard();
      }}
    />

    {/* Top-left Promo Gift Icon + Leaderboard + Glossary + Online Admin Strip + quiet status controls */}
    <div className="pointer-events-auto absolute top-2.5 left-3 right-3 z-10 flex flex-wrap items-center gap-2">
      {!isBlockedUser && (
        <button
          type="button"
          onClick={() => setPromoOpen(true)}
          className="pixel-btn inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-bold transition-transform hover:scale-[1.03]"
          style={{
            backgroundColor: theme.accent,
            color: theme.accentInk,
            borderColor: theme.text,
          }}
          aria-label="Lihat promo hadiah kaus"
          title="Lihat iklan promo hadiah kaus"
        >
          <Gift className="h-3.5 w-3.5" />
          <EditableTitle
            value={uiTitles.promoBadge || 'Promo'}
            isAdmin={isAtmin}
            onSave={(next) => void handleSaveGlobalTitle('promoBadge', next)}
          />
        </button>
      )}

      <button
        type="button"
        onClick={() => {
          setLeaderboardOpen(true);
          void refreshLeaderboard();
          playSfx('open', theme.soundEnabled);
        }}
        className="pixel-btn inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold transition-transform hover:scale-[1.03]"
        style={{
          backgroundColor: theme.isLight ? 'rgba(255,255,255,0.92)' : 'rgba(15,23,42,0.88)',
          color: theme.text,
          borderColor: theme.border,
        }}
        aria-label="Lihat leaderboard dan jumlah pengguna"
        title="Leaderboard & jumlah pengguna terdaftar"
      >
        <Trophy className="h-3.5 w-3.5" style={{color: theme.accent}} />
        <span className="font-mono tabular-nums">
          {totalUsersCount === null ? '—' : totalUsersCount.toLocaleString('id-ID')}
        </span>
      </button>

      <button
        type="button"
        onClick={() => {
          setMadingOpen(true);
          playSfx('open', theme.soundEnabled);
        }}
        className="pixel-btn inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold transition-transform hover:scale-[1.03]"
        style={{
          backgroundColor: theme.isLight ? 'rgba(255,255,255,0.92)' : 'rgba(15,23,42,0.88)',
          color: theme.text,
          borderColor: theme.border,
        }}
        aria-label="Buka Papan Mading Ruang Orbit"
        title="Papan Mading — topik singkat dari penghuni stasiun"
      >
        <ClipboardList className="h-3.5 w-3.5" style={{color: theme.accent}} />
        <span>Mading</span>
      </button>

      {!isBlockedUser && (
        <button
          type="button"
          onClick={() => {
            setGlossaryOpen(true);
            playSfx('open', theme.soundEnabled);
          }}
          className="pixel-btn inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold transition-transform hover:scale-[1.03]"
          style={{
            backgroundColor: theme.isLight ? 'rgba(255,255,255,0.92)' : 'rgba(15,23,42,0.88)',
            color: theme.text,
            borderColor: theme.border,
          }}
          aria-label="Buka Glosari Kosakata Bugis"
          title="Glosari kosakata yang sering digunakan dari terjemahan diterima"
        >
          <BookOpen className="h-3.5 w-3.5" style={{color: theme.accent}} />
          <span>Glosari</span>
        </button>
      )}

      <button
        type="button"
        onClick={() => {
          setUiSuggestionsOpen(true);
          playSfx('open', theme.soundEnabled);
        }}
        className="pixel-btn inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold transition-transform hover:scale-[1.03]"
        style={{
          backgroundColor: theme.isLight ? 'rgba(255,255,255,0.92)' : 'rgba(15,23,42,0.88)',
          color: theme.text,
          borderColor: theme.border,
        }}
        aria-label="Saran Terjemahan Bahasa Bugis untuk UI"
        title="Beri saran terjemahan bahasa Bugis untuk menu, tombol, istilah teknis & penjelasan"
      >
        <Languages className="h-3.5 w-3.5" style={{color: theme.accent}} />
        <span>Saran Bugis</span>
      </button>

      {/* Global Online Admin/Atmin visibility & quick-chat trigger */}
      <button
        type="button"
        onClick={() => {
          if (isBlockedUser) {
            setSelectedProfileUid(null);
            setUsersModalOpen(true);
            void refreshLeaderboard();
            return;
          }
          const firstStaff = onlineStaffList.find((s) => s.uid !== firebaseUser?.uid);
          if (firstStaff && firebaseUser) {
            handleStartChatWithPeer({
              uid: firstStaff.uid,
              displayName: firstStaff.displayName,
              role: firstStaff.role,
            });
          } else {
            setActiveRoom(null);
            setRewardsOpen(false);
            setCustomizerOpen(false);
            setChatOpen(true);
            playSfx('open', theme.soundEnabled);
          }
        }}
        className="pixel-btn inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold transition-transform hover:scale-[1.03]"
        style={{
          backgroundColor:
            onlineStaffList.length > 0
              ? 'rgba(16, 185, 129, 0.16)'
              : theme.isLight
                ? 'rgba(255,255,255,0.88)'
                : 'rgba(15,23,42,0.82)',
          color: onlineStaffList.length > 0 ? '#34d399' : theme.muted,
          borderColor: onlineStaffList.length > 0 ? '#10b981' : theme.border,
        }}
        title={
          onlineStaffList.length > 0
            ? `${onlineStaffList.length} Atmin/Admin sedang online — klik untuk chat`
            : 'Saat ini belum ada Atmin/Admin online'
        }
      >
        <span
          className="h-2 w-2 shrink-0 rounded-full"
          style={{backgroundColor: onlineStaffList.length > 0 ? '#34d399' : '#64748b'}}
        />
        <span>
          {onlineStaffList.length > 0
            ? `Admin Online (${onlineStaffList.length})`
            : 'Admin Offline'}
        </span>
      </button>

      {isBlockedUser && (
        <div
          className="inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-semibold"
          style={{
            backgroundColor: 'rgba(127, 29, 29, 0.9)',
            color: '#fecaca',
            border: '1px solid #ef4444',
          }}
        >
          <Ban className="h-3.5 w-3.5 shrink-0" />
          <span>Mode Inspect: hanya Leaderboard, pengguna online & aktivitas NPC</span>
        </div>
      )}

      <div
        className="flex items-center gap-2 rounded px-2.5 py-1 text-[11px]"
        style={{
          backgroundColor: theme.isLight ? 'rgba(255,255,255,0.88)' : 'rgba(15,23,42,0.82)',
          border: `1px solid ${theme.border}`,
        }}
      >
        {!isBlockedUser && (
          <>
            <button
              type="button"
              onClick={() => handleJumpRoom('anomaly')}
              className={`font-mono tabular-nums hover:underline ${
                anomalyPhase === 'asking' ? 'anomaly-glitch-badge font-semibold' : ''
              }`}
              style={{color: anomalyPhase === 'asking' ? theme.anomalyAlt : theme.anomalyMain}}
            >
              <EditableTitle
                value={content.anomalyName}
                isAdmin={isAtmin}
                onSave={(next) => void handleSaveGlobalTitle('anomalyName', next)}
              />
              : {anomalyPhase === 'asking' ? 'Bertanya!' : formatClock(anomalyCountdownSec)}
            </button>
            <span aria-hidden="true" style={{color: theme.muted}}>·</span>
          </>
        )}
        <button
          type="button"
          onClick={handleToggleMusic}
          className="inline-flex items-center transition-opacity hover:opacity-100"
          style={{color: musicPlaying ? theme.anomalyMain : theme.muted}}
          aria-label={musicPlaying ? 'Matikan musik' : 'Nyalakan musik'}
          title={musicPlaying ? 'Musik: ON (klik untuk matikan)' : 'Musik: OFF (klik untuk nyalakan)'}
        >
          {musicPlaying ? <Music className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5 opacity-80" />}
        </button>
      </div>
    </div>

        {/* Anomaly 5-minute alert callout */}
        {!isBlockedUser && showAnomalyBanner && activeRoom !== 'anomaly' && !customizerOpen && !rewardsOpen && !promoOpen && !leaderboardOpen && (
          <div
            className="anomaly-glitch-badge absolute top-[72px] left-3 right-3 z-20 flex max-w-sm items-center justify-between gap-3 rounded px-3 py-2 text-xs sm:top-12 md:right-auto"
            style={{
              backgroundColor: theme.panel,
              border: `2px solid ${theme.anomalyAlt}`,
              boxShadow: '0 8px 24px rgba(0,0,0,0.4)',
            }}
          >
            <div className="flex min-w-0 items-center gap-2">
              {content.stationLogoUrl && (
                <img src={content.stationLogoUrl} alt="" className="h-6 w-6 shrink-0 rounded-sm object-contain" />
              )}
              <div className="min-w-0">
                <div className="font-pixel text-[11px]" style={{color: theme.anomalyMain}}>
                  {content.anomalyName}
                </div>
                <div className="truncate" style={{color: theme.text}}>
                  <EditableText id="anomaly_banner_subtitle" fallback="Pertanyaan bonus +2 poin" /> ({activeLang.code})
                </div>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setShowAnomalyBanner(false);
                  handleSelectRoom('anomaly');
                }}
                className="rounded px-2.5 py-1 font-semibold"
                style={{backgroundColor: theme.accent, color: theme.accentInk}}
              >
                Jawab
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAnomalyBanner(false);
                  setAnomalyPhase('searching');
                  setAnomalyCountdownSec(theme.anomalyIntervalSec);
                }}
                className="px-1.5 py-1 opacity-75 hover:opacity-100"
                style={{color: theme.muted}}
              >
                Nanti
              </button>
            </div>
          </div>
        )}

        {/* Minimalist Focus Card: Start Translating + T-Shirt Points Progress */}
        {!activeRoom && !customizerOpen && !rewardsOpen && (
          <div
            className="pixel-panel absolute bottom-3 left-3 right-3 z-10 hidden max-w-[330px] space-y-2.5 p-3.5 md:block"
            style={{
              backgroundColor: theme.isLight ? 'rgba(255,255,255,0.95)' : 'rgba(20,28,46,0.92)',
            }}
          >
            <div className="flex items-center gap-3">
              {activeCampaign.imageUrl ? (
                <img
                  src={activeCampaign.imageUrl}
                  alt={activeCampaign.prizeName}
                  className="h-12 w-12 shrink-0 rounded object-cover"
                  style={{border: `1px solid ${theme.border}`}}
                />
              ) : (
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center rounded"
                  style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
                >
                  <Award className="h-5 w-5" style={{color: theme.accent}} />
                </div>
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <EditableText
                    id="promo_prize_title"
                    fallback={activeCampaign.prizeName}
                    className="truncate font-semibold"
                  />
                  <span className="shrink-0 font-mono text-[11px]" style={{color: theme.accent}}>
                    {formatIdr(activeCampaign.prizeValueIdr)}
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-sm" style={{backgroundColor: theme.surface}}>
                  <div
                    className="h-full transition-all duration-300"
                    style={{
                      width: `${Math.max(userPoints > 0 ? 2 : 0, progressPct)}%`,
                      backgroundColor: theme.accent,
                    }}
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-mono tabular-nums" style={{color: theme.muted}}>
                  <span>
                    {userPoints.toLocaleString('id-ID')} / {targetPoints.toLocaleString('id-ID')} poin
                  </span>
                  <button
                    type="button"
                    onClick={() => openRewardsDrawer('prize')}
                    className="underline hover:opacity-100"
                    style={{color: theme.text}}
                  >
                    <EditableText id="floating_card_detail_btn" fallback="Detail" />
                  </button>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleJumpRoom('mediawiki')}
              className="pixel-btn w-full py-2.5 text-sm font-bold"
              style={{backgroundColor: theme.accent, color: theme.accentInk}}
            >
              <EditableTitle
                value={uiTitles.ctaStart || 'Mulai Terjemah'}
                isAdmin={isAtmin}
                onSave={(next) => void handleSaveGlobalTitle('ctaStart', next)}
              />{' '}
              ({activeLang.code})
            </button>
          </div>
        )}

        {/* Desktop bottom-right Daftar Pengguna & Online menu icon */}
        {!activeRoom && !customizerOpen && !rewardsOpen && (
          <div className="pointer-events-auto absolute right-3 bottom-3 z-10 hidden items-center gap-2 md:flex">
            {!isBlockedUser && (
              <button
                type="button"
                onClick={() => {
                  setActiveRoom(null);
                  setRewardsOpen(false);
                  setCustomizerOpen(false);
                  setChatOpen(true);
                  playSfx('open', theme.soundEnabled);
                }}
                className="pixel-btn relative inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold transition-transform hover:scale-[1.03]"
                style={{
                  backgroundColor: theme.isLight ? 'rgba(255,255,255,0.95)' : 'rgba(20,28,46,0.92)',
                  color: theme.text,
                  borderColor: unreadChatCount > 0 ? theme.accent : theme.border,
                }}
                aria-label="Obrolan Online"
                title="Chat ke Atmin/Admin Online & Pengguna Online"
              >
                <MessageSquare className="h-4 w-4" style={{color: theme.accent}} />
                <span>Chat</span>
                {unreadChatCount > 0 && (
                  <span className="ml-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 font-mono text-[10px] font-bold text-white">
                    {unreadChatCount}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setSelectedProfileUid(null);
                setUsersModalOpen(true);
                void refreshLeaderboard();
                playSfx('open', theme.soundEnabled);
              }}
              className="pixel-btn inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold transition-transform hover:scale-[1.03]"
              style={{
                backgroundColor: theme.isLight ? 'rgba(255,255,255,0.95)' : 'rgba(20,28,46,0.92)',
                color: theme.text,
                borderColor: theme.border,
              }}
              aria-label="Daftar Pengguna dan Profil"
              title="Daftar Pengguna, Online & Profil"
            >
              <Users className="h-4 w-4" style={{color: theme.accent}} />
              <span>Pengguna</span>
            </button>
          </div>
        )}

        {/* Proximity interaction prompt on desktop */}
        {(nearBoard || (!isBlockedUser && nearEntity)) && !activeRoom && !customizerOpen && !rewardsOpen && !madingOpen && !leaderboardOpen && (
          <button
            type="button"
            onClick={() => {
              if (nearBoard === 'mading') {
                setMadingOpen(true);
                playSfx('open', theme.soundEnabled);
              } else if (nearBoard === 'leaderboard') {
                setLeaderboardOpen(true);
                void refreshLeaderboard();
                playSfx('open', theme.soundEnabled);
              } else if (nearEntity) {
                handleSelectRoom(nearEntity);
              }
            }}
            className="pixel-btn absolute bottom-4 left-1/2 z-10 hidden -translate-x-1/2 items-center gap-2 whitespace-nowrap px-4 py-2 text-xs font-semibold md:flex"
            style={{
              backgroundColor:
                nearBoard === 'leaderboard'
                  ? '#38bdf8'
                  : nearBoard === 'mading'
                    ? '#fbbf24'
                    : nearEntity === 'anomaly'
                      ? theme.anomalyMain
                      : theme.accent,
              color: '#0f172a',
            }}
          >
            {nearBoard === 'mading'
              ? 'Buka Papan Mading [E]'
              : nearBoard === 'leaderboard'
                ? 'Buka Papan Leaderboard [E]'
                : nearEntity === 'anomaly'
                  ? `Bicara: ${displayContent.anomalyName} [E]`
                  : nearEntity
                    ? `Bicara: ${displayContent.rooms[nearEntity].npcName} [E]`
                    : ''}
          </button>
        )}

        {/* Responsive Mobile Touch D-Pad + Minimal Translate & Points Buttons */}
        {!activeRoom && !customizerOpen && !rewardsOpen && (
          <div className="pointer-events-none absolute inset-x-3 bottom-3 z-10 flex items-end justify-between md:hidden">
            <div className="pointer-events-auto grid grid-cols-3 gap-1">
              <div />
              <button
                type="button"
                aria-label="Jalan ke atas"
                onPointerDown={() => setPadDir('up', true)}
                onPointerUp={() => setPadDir('up', false)}
                onPointerLeave={() => setPadDir('up', false)}
                onPointerCancel={() => setPadDir('up', false)}
                className="flex h-10 w-10 items-center justify-center rounded opacity-85"
                style={{backgroundColor: theme.panel, border: `1.5px solid ${theme.border}`}}
              >
                <ChevronUp className="h-5 w-5" />
              </button>
              <div />
              <button
                type="button"
                aria-label="Jalan ke kiri"
                onPointerDown={() => setPadDir('left', true)}
                onPointerUp={() => setPadDir('left', false)}
                onPointerLeave={() => setPadDir('left', false)}
                onPointerCancel={() => setPadDir('left', false)}
                className="flex h-10 w-10 items-center justify-center rounded opacity-85"
                style={{backgroundColor: theme.panel, border: `1.5px solid ${theme.border}`}}
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Jalan ke bawah"
                onPointerDown={() => setPadDir('down', true)}
                onPointerUp={() => setPadDir('down', false)}
                onPointerLeave={() => setPadDir('down', false)}
                onPointerCancel={() => setPadDir('down', false)}
                className="flex h-10 w-10 items-center justify-center rounded opacity-85"
                style={{backgroundColor: theme.panel, border: `1.5px solid ${theme.border}`}}
              >
                <ChevronDown className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Jalan ke kanan"
                onPointerDown={() => setPadDir('right', true)}
                onPointerUp={() => setPadDir('right', false)}
                onPointerLeave={() => setPadDir('right', false)}
                onPointerCancel={() => setPadDir('right', false)}
                className="flex h-10 w-10 items-center justify-center rounded opacity-85"
                style={{backgroundColor: theme.panel, border: `1.5px solid ${theme.border}`}}
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>

            <div className="pointer-events-auto flex flex-col items-end gap-1.5">
              {(nearBoard || (!isBlockedUser && nearEntity)) && (
                <button
                  type="button"
                  onClick={() => {
                    if (nearBoard === 'mading') {
                      setMadingOpen(true);
                      playSfx('open', theme.soundEnabled);
                    } else if (nearBoard === 'leaderboard') {
                      setLeaderboardOpen(true);
                      void refreshLeaderboard();
                      playSfx('open', theme.soundEnabled);
                    } else if (nearEntity) {
                      handleSelectRoom(nearEntity);
                    }
                  }}
                  className="pixel-btn min-h-[38px] px-3 py-1.5 text-xs font-semibold"
                  style={{
                    backgroundColor:
                      nearBoard === 'leaderboard'
                        ? '#38bdf8'
                        : nearBoard === 'mading'
                          ? '#fbbf24'
                          : nearEntity === 'anomaly'
                            ? theme.anomalyMain
                            : theme.accent,
                    color: '#0f172a',
                  }}
                >
                  {nearBoard === 'mading'
                    ? 'Mading'
                    : nearBoard === 'leaderboard'
                      ? 'Leaderboard'
                      : nearEntity === 'anomaly'
                        ? displayContent.anomalyName
                        : nearEntity
                          ? displayContent.rooms[nearEntity].shortLabel
                          : ''}
                </button>
              )}
              <div className="flex items-center gap-1.5">
                {!isBlockedUser && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveRoom(null);
                      setRewardsOpen(false);
                      setCustomizerOpen(false);
                      setChatOpen(true);
                      playSfx('open', theme.soundEnabled);
                    }}
                    className="relative flex min-h-[40px] min-w-[40px] items-center justify-center rounded px-2 text-xs font-semibold"
                    style={{
                      backgroundColor: theme.panel,
                      border: `1.5px solid ${unreadChatCount > 0 ? theme.accent : theme.border}`,
                    }}
                    aria-label="Obrolan Online"
                    title="Chat ke Atmin/Admin & Pengguna Online"
                  >
                    <MessageSquare className="h-4 w-4" style={{color: theme.accent}} />
                    {unreadChatCount > 0 && (
                      <span className="absolute -top-1 -right-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-600 px-1 font-mono text-[9px] font-bold text-white">
                        {unreadChatCount}
                      </span>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setSelectedProfileUid(null);
                    setUsersModalOpen(true);
                    void refreshLeaderboard();
                    playSfx('open', theme.soundEnabled);
                  }}
                  className="flex min-h-[40px] min-w-[40px] items-center justify-center rounded px-2 text-xs font-semibold"
                  style={{backgroundColor: theme.panel, border: `1.5px solid ${theme.border}`}}
                  aria-label="Daftar Pengguna dan Profil"
                  title="Daftar Pengguna & Profil"
                >
                  <Users className="h-4 w-4" style={{color: theme.accent}} />
                </button>
                {!isBlockedUser && (
                  <>
                    <button
                      type="button"
                      onClick={() => openRewardsDrawer('prize')}
                      className="min-h-[40px] rounded px-3 text-xs font-semibold"
                      style={{backgroundColor: theme.panel, border: `1.5px solid ${theme.border}`}}
                    >
                      {userPoints}/{targetPoints}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleJumpRoom('mediawiki')}
                      className="pixel-btn min-h-[40px] px-3.5 text-xs font-bold"
                      style={{backgroundColor: theme.accent, color: theme.accentInk}}
                    >
                      {getButtonLabel(publicTexts, 'btn_nav_mobile_translate')}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Active Room Drawer */}
        {activeRoom && (
          <RoomDrawer
            activeRoom={activeRoom}
            theme={theme}
            content={displayContent}
            activeLang={activeLang}
            customLangCode={langCode}
            messages={messages}
            messagesLive={messagesLive}
            messagesLoading={messagesLoading}
            selectedGroup={selectedGroup}
            drafts={currentDrafts}
            stats={stats}
            anomalyPhase={anomalyPhase}
            anomalyCountdownSec={anomalyCountdownSec}
            anomalyMessage={activeAnomalyMessage}
            onClose={() => {
              setActiveRoom(null);
              playSfx('close', theme.soundEnabled);
            }}
            onChangeRoom={handleSelectRoom}
            onSelectLanguage={handleSelectLanguage}
            onChangeGroup={(grp) => void handleChangeGlobalGroup(normalizeTranslationGroup(grp))}
            onChangeTargetLang={(code) => void handleChangeGlobalLang(code)}
            savingGlobalFocus={savingGlobalFocus}
            lontaraFontFamily={lontaraFontFamily}
            onRefreshMessages={() => void fetchLanguageData(langCode, selectedGroup)}
            onSaveDraft={handleSaveDraft}
            onCopyBeforeOfficial={handleCopyBeforeOfficial}
            onSummonAnomaly={() => summonAnomalyQuestion(true)}
            onNextAnomalyMessage={() => {
              const next = pickUntranslatedMessage(anomalyMessageId);
              if (next) {
                setAnomalyMessageId(next.id);
                setAnomalyRevisionOverride(next.isRevision ? next : null);
              }
              playSfx('anomaly', theme.soundEnabled);
            }}
            onPauseToggle={() => setAnomalyPaused((p) => !p)}
            anomalyPaused={anomalyPaused}
            anomalyBonusUsedToday={anomalyBonusUsedToday}
            isSignedIn={Boolean(firebaseUser)}
            userTranslatewikiId={userProfile?.translatewikiId || ''}
            mySubmissions={mySubmissions}
            syncStatusByMsg={syncStatusByMsg}
            onOpenMyProfile={() => {
              if (!firebaseUser) return;
              setSelectedProfileUid(firebaseUser.uid);
              setUsersModalOpen(true);
            }}
            onRetrySync={handleRetrySync}
            onRequestLogin={() => void handleSignIn()}
            isAdmin={isAtmin}
            publicTexts={publicTexts}
            onSaveTitle={(key, next) => void handleSaveGlobalTitle(key, next)}
          />
        )}

        {/* Points, T-Shirt Reward & Admin Review Drawer */}
        {rewardsOpen && (
          <RewardsAdminDrawer
            theme={theme}
            initialTab={rewardsTab}
            activeTab={rewardsTab}
            onTabChange={setRewardsTab}
            onClose={() => {
              setRewardsOpen(false);
              playSfx('close', theme.soundEnabled);
            }}
            user={userProfile}
            authLoading={authLoading}
            isAdmin={isReviewer}
            isAtmin={isAtmin}
            onSignIn={() => void handleSignIn()}
            onSignOut={() => void handleSignOut()}
            activeCampaign={activeCampaign}
            campaigns={campaigns}
            leaderboard={displayedLeaderboard}
            mySubmissions={mySubmissions}
            allSubmissions={allSubmissions}
            stationLogoUrl={content.stationLogoUrl}
            stationName={content.stationName}
            drawerTitle={uiTitles.rewardsDrawerTitle || 'Poin & Hadiah Kaus'}
            onSaveDrawerTitle={(next) => void handleSaveGlobalTitle('rewardsDrawerTitle', next)}
            onReviewSubmission={handleReviewSubmission}
            onMarkSubmissionSent={handleMarkSubmissionSent}
            onDeleteSubmission={handleDeleteSubmission}
            onResubmitRejected={handleResubmitRejected}
            onSaveCampaign={handleSaveCampaign}
            onSaveStationLogo={handleSaveStationLogo}
            onOpenReportDashboard={() => {
              setRewardsOpen(false);
              setAdminReportOpen(true);
            }}
            onOpenUserProfile={(uid) => {
              setSelectedProfileUid(uid);
              setUsersModalOpen(true);
              void refreshLeaderboard();
            }}
            showStaffInLeaderboard={showStaffInLeaderboard}
            onToggleShowStaffInLeaderboard={(next) => void handleToggleShowStaffInLeaderboard(next)}
            activeTranslationGroup={selectedGroup}
            activeLangCode={langCode}
            savingGlobalFocus={savingGlobalFocus}
            onChangeGlobalGroup={(grp) => void handleChangeGlobalGroup(grp)}
            onChangeGlobalLang={(code) => void handleChangeGlobalLang(code)}
            onNotify={showToast}
          />
        )}

        {/* Dedicated Full-Screen Admin Report & Triage Dashboard (Atmin & Admin moderators) */}
        {isReviewer && (
          <AdminReportDashboard
            open={adminReportOpen}
            theme={theme}
            isAtmin={isAtmin}
            submissions={allSubmissions}
            leaderboard={allUsers.length > 0 ? allUsers : leaderboard}
            eventReports={eventReports}
            totalUsersCount={totalUsersCount}
            activeCampaign={activeCampaign}
            loading={adminSubsLoading}
            errorMessage={adminSubsError}
            onRefresh={() => void refreshAllSubmissions()}
            onClose={() => setAdminReportOpen(false)}
            onReviewSubmission={handleReviewSubmission}
            onDeleteSubmission={handleDeleteSubmission}
            onOpenUserProfile={(uid) => {
              setSelectedProfileUid(uid);
              setUsersModalOpen(true);
              void refreshLeaderboard();
            }}
            onEndEventAndReset={handleEndEventAndReset}
            onOpenCampaignSettings={() => {
              setAdminReportOpen(false);
              openRewardsDrawer('admin');
            }}
            showStaffInLeaderboard={showStaffInLeaderboard}
            onToggleShowStaffInLeaderboard={(next) => void handleToggleShowStaffInLeaderboard(next)}
          />
        )}

        {/* Live Global Theme Studio (Atmin only) */}
        {isAtmin && customizerOpen && (
          <CustomizerPanel
            theme={theme}
            content={displayContent}
            customCss={customCss}
            activeTab={customizerTab}
            canUndo={historyPast.length > 0}
            canRedo={historyFuture.length > 0}
            savingGlobal={savingGlobalTheme}
            hasUnsavedGlobal={hasUnsavedGlobal}
            lontaraFont={lontaraFont}
            lontaraFontFamily={lontaraFontFamily}
            onSaveLontaraFont={(font) => void handleSaveLontaraFont(font)}
            lontaraMacaFont={lontaraMacaFont}
            lontaraMacaFontFamily={lontaraMacaFontFamily}
            onSaveLontaraMacaFont={(font) => void handleSaveLontaraMacaFont(font)}
            onTabChange={setCustomizerTab}
            onClose={() => {
              setCustomizerOpen(false);
              if (lastPublishedThemeRef.current && hasUnsavedGlobal) {
                setTheme({...lastPublishedThemeRef.current, soundEnabled: soundEnabledRef.current});
              }
              playSfx('close', theme.soundEnabled);
            }}
            onUpdateTheme={handleUpdateTheme}
            onApplyPreset={handleApplyPreset}
            onUpdateContent={handleCustomizerUpdateContent}
            onUpdateCss={handleUpdateCss}
            onSaveGlobalTheme={() => void handleSaveGlobalTheme()}
            onUndo={handleUndo}
            onRedo={handleRedo}
            onReset={handleResetStudio}
            onExportHtml={handleExportHtml}
            onCopyCss={() => void handleCopyCss()}
            onExportTranslations={handleExportTranslations}
            onLogoError={showToast}
            publicTexts={publicTexts}
            onSaveButtonLabel={(id, text) => void handleSavePublicText(id, text)}
            onResetButtonLabel={(id) => void handleResetButtonLabel(id)}
            showStaffInLeaderboard={showStaffInLeaderboard}
            onToggleShowStaffInLeaderboard={(next) => void handleToggleShowStaffInLeaderboard(next)}
          />
        )}

        {/* Leaderboard & Total Users Modal */}
        <LeaderboardModal
          open={leaderboardOpen}
          theme={theme}
          leaderboard={displayedLeaderboard}
          totalUsers={totalUsersCount}
          targetPoints={targetPoints}
          currentUid={firebaseUser?.uid}
          loading={leaderboardLoading}
          isAtmin={isAtmin}
          showStaffInLeaderboard={showStaffInLeaderboard}
          onToggleShowStaffInLeaderboard={(next) => void handleToggleShowStaffInLeaderboard(next)}
          inspectOnly={isBlockedUser}
          onRefresh={() => void refreshLeaderboard()}
          onClose={() => {
            setLeaderboardOpen(false);
            playSfx('close', theme.soundEnabled);
          }}
          onOpenUserProfile={(uid) => {
            setLeaderboardOpen(false);
            setSelectedProfileUid(uid);
            setUsersModalOpen(true);
            void refreshLeaderboard();
          }}
          onStartTranslate={() => {
            setLeaderboardOpen(false);
            handleJumpRoom('mediawiki');
          }}
        />

        {/* Glossary Modal (Accepted Bugis Word/Phrase Pairs) */}
        <GlossaryModal
          open={glossaryOpen}
          theme={theme}
          entries={glossaryEntries}
          loading={glossaryLoading}
          approvedCount={glossarySubs.length}
          onClose={() => {
            setGlossaryOpen(false);
            playSfx('close', theme.soundEnabled);
          }}
          onNotify={showToast}
        />

        {/* Orbit Mading Bulletin Board Modal */}
        <MadingModal
          open={madingOpen}
          theme={theme}
          posts={madingPosts}
          loading={madingLoading}
          currentUid={firebaseUser?.uid}
          isAtmin={isAtmin}
          isSignedIn={Boolean(firebaseUser)}
          inspectOnly={isBlockedUser}
          onCreatePost={handleCreateMadingPost}
          onDeletePost={handleDeleteMadingPost}
          onTogglePin={handleTogglePinMadingPost}
          onOpenUserProfile={(uid) => {
            setMadingOpen(false);
            setSelectedProfileUid(uid);
            setUsersModalOpen(true);
            void refreshLeaderboard();
          }}
          onOpenLeaderboard={() => {
            setMadingOpen(false);
            setLeaderboardOpen(true);
            void refreshLeaderboard();
            playSfx('open', theme.soundEnabled);
          }}
          onSignIn={() => {
            setMadingOpen(false);
            void handleSignIn();
          }}
          onClose={() => {
            setMadingOpen(false);
            playSfx('close', theme.soundEnabled);
          }}
        />

        {/* About App Modal */}
        <AboutModal
          open={aboutOpen}
          theme={theme}
          stationName={content.stationName}
          stationLogoUrl={content.stationLogoUrl}
          onOpenUiSuggestions={() => {
            setAboutOpen(false);
            setUiSuggestionsOpen(true);
            playSfx('open', theme.soundEnabled);
          }}
          onClose={() => {
            setAboutOpen(false);
            playSfx('close', theme.soundEnabled);
          }}
        />

        {/* Community Bugis UI Translation Suggestions Modal */}
        <UiSuggestionsModal
          open={uiSuggestionsOpen}
          theme={theme}
          suggestions={uiSuggestions}
          loading={uiSuggestionsLoading}
          currentUid={firebaseUser?.uid}
          isReviewer={isReviewer}
          isAtmin={isAtmin}
          isSignedIn={Boolean(firebaseUser)}
          inspectOnly={isBlockedUser}
          lontaraFontFamily={lontaraFontFamily}
          onCreateSuggestion={handleCreateUiSuggestion}
          onReviewSuggestion={handleReviewUiSuggestion}
          onDeleteSuggestion={handleDeleteUiSuggestion}
          onSignIn={() => {
            setUiSuggestionsOpen(false);
            void handleSignIn();
          }}
          onClose={() => {
            setUiSuggestionsOpen(false);
            playSfx('close', theme.soundEnabled);
          }}
        />

        {/* Users Directory & Profile Modal */}
        <UsersProfileModal
          open={usersModalOpen}
          theme={theme}
          users={allUsers.length > 0 ? allUsers : leaderboard}
          onlineUsers={onlineUsers}
          currentUser={userProfile}
          selectedUid={selectedProfileUid}
          isAtmin={isAtmin}
          loading={leaderboardLoading}
          stationLogoUrl={content.stationLogoUrl}
          onSelectUid={setSelectedProfileUid}
          onRefresh={() => void refreshLeaderboard()}
          onClose={() => {
            setUsersModalOpen(false);
            setSelectedProfileUid(null);
            playSfx('close', theme.soundEnabled);
          }}
          onUpdateOwnProfile={handleUpdateOwnProfile}
          onApplyReferralCode={handleApplyReferralCode}
          onToggleUserRole={handleToggleUserRole}
          onToggleUserBlock={handleToggleUserBlock}
          inspectOnly={isBlockedUser}
          onStartChat={handleStartChatWithPeer}
          onNotify={showToast}
        />

        {/* Live Chat Drawer (Admin/Atmin when online & ephemeral User↔User) */}
        <ChatDrawer
          open={chatOpen}
          theme={theme}
          currentUser={userProfile}
          isSignedIn={Boolean(firebaseUser)}
          isReviewer={isReviewer}
          onlineUsers={onlineUsers}
          users={allUsers.length > 0 ? allUsers : leaderboard}
          stationLogoUrl={content.stationLogoUrl}
          threads={chatThreads}
          selectedThreadId={chatSelectedThreadId}
          pendingPeer={chatPendingPeer}
          messages={chatMessages}
          messagesLoading={chatMessagesLoading}
          lastReadByThread={chatLastReadByThread}
          sending={chatSending}
          onClose={() => {
            setChatOpen(false);
            playSfx('close', theme.soundEnabled);
          }}
          onRequestLogin={() => void handleSignIn()}
          onSelectThread={(threadId) => {
            setChatPendingPeer(null);
            setChatSelectedThreadId(threadId);
          }}
          onStartChatWithPeer={handleStartChatWithPeer}
          onSendMessage={handleSendChatMessage}
          onDeleteTempThread={deleteTempChatThread}
          onOpenUserProfile={(uid) => {
            setChatOpen(false);
            setSelectedProfileUid(uid);
            setUsersModalOpen(true);
            void refreshLeaderboard();
          }}
        />

        {/* Initial Reward Promo Popup Modal */}
        <PromoRewardModal
          open={promoOpen}
          theme={theme}
          campaign={activeCampaign}
          userPoints={userPoints}
          musicPlaying={musicPlaying}
          stationLogoUrl={content.stationLogoUrl}
          isAdmin={isAtmin}
          ctaLabel={uiTitles.promoCta || 'Mulai Terjemah & Kumpulkan Poin'}
          onSaveCtaLabel={(next) => void handleSaveGlobalTitle('promoCta', next)}
          onClose={closePromoModal}
          onStartTranslate={() => {
            closePromoModal();
            if (!musicPlaying) {
              const ok = startDreamcoreMusic();
              setMusicPlaying(ok);
            }
            handleJumpRoom('mediawiki');
          }}
          onOpenDetails={() => {
            closePromoModal();
            openRewardsDrawer('prize');
          }}
          onToggleMusic={handleToggleMusic}
        />

        {/* New Contributor Onboarding Tutorial Modal */}
        <NewUserTutorialModal
          open={tutorialOpen}
          theme={theme}
          userProfile={userProfile}
          campaign={activeCampaign}
          anomalyUsedToday={anomalyBonusUsedToday}
          onSaveProfile={handleUpdateOwnProfile}
          onComplete={(startTranslate) => {
            markTutorialDone();
            setTutorialOpen(false);
            if (startTranslate) {
              handleJumpRoom('mediawiki');
            }
          }}
          onClose={() => {
            markTutorialDone();
            setTutorialOpen(false);
            playSfx('close', theme.soundEnabled);
          }}
        />

        {/* Toast feedback */}
        {toast && (
          <div
            role="status"
            className="pointer-events-none fixed bottom-4 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded px-4 py-2 text-xs font-semibold shadow-lg"
            style={{backgroundColor: theme.accent, color: theme.accentInk}}
          >
            {toast}
          </div>
        )}
      </main>
    </div>
    </EditableTextProvider>
  );
}
