export type RoomId = 'home' | 'mediawiki' | 'languages' | 'stats' | 'guide' | 'sumangeq' | 'anomaly';

export type Direction = 'down' | 'up' | 'left' | 'right';

export type AnomalyPhase = 'searching' | 'asking' | 'calm';

export type FontMode = 'pixel_clean' | 'clean_modern';

export type CustomizerTab = 'theme' | 'dialog' | 'buttons' | 'css' | 'export';

export type UserRole = 'atmin' | 'admin' | 'user';

export type TranslationGroupId =
  | 'mediawiki'
  | 'ext-visualeditor'
  | 'ext-mobilefrontend'
  | 'ext-echo';

export type TargetLangCode = 'bug' | 'bug-bugi';

export interface LanguageOption {
  code: string;
  name: string;
  nativeName: string;
  scriptNote?: string;
  region: string;
  isPrimary?: boolean;
  sampleCompletion: number;
  sampleTranslated: number;
  sampleTotal: number;
}

export interface TranslationMessage {
  id: string;
  groupId: string;
  groupLabel: string;
  key: string;
  source: string;
  translation: string;
  documentation: string;
  tags: string[];
  priority: 'high' | 'normal';
  translateUrl: string;
  isLive?: boolean;
  isRevision?: boolean;
}

export interface LanguageStats {
  total: number;
  translated: number;
  fuzzy: number;
  proofread: number;
  remaining: number;
  percent: number;
  isLive: boolean;
}

export interface ProjectSummary {
  id: string;
  name: string;
  category: 'mediawiki' | 'open_source';
  description: string;
  priorityLabel: string;
  totalStrings: number;
  translatedPercent: Record<string, number>;
  twUrl: string;
}

export interface PalettePreset {
  id: string;
  name: string;
  isLight: boolean;
  bg: string;
  spaceBg: string;
  floorA: string;
  floorB: string;
  wallTop: string;
  wallFront: string;
  wallTrim: string;
  panel: string;
  surface: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  accentInk: string;
  anomalyMain: string;
  anomalyAlt: string;
}

export interface ThemeConfig {
  presetId: string;
  isLight: boolean;
  bg: string;
  spaceBg: string;
  floorA: string;
  floorB: string;
  wallTop: string;
  wallFront: string;
  wallTrim: string;
  panel: string;
  surface: string;
  border: string;
  text: string;
  muted: string;
  accent: string;
  accentInk: string;
  anomalyMain: string;
  anomalyAlt: string;
  fontMode: FontMode;
  uiRadius: number;
  scanlines: boolean;
  npcSpeed: number; // 0.4 to 1.8
  glitchIntensity: number; // 0 to 100
  anomalyIntervalSec: number; // default 300 (5 min)
  soundEnabled: boolean;
}

export interface RoomNpcCopy {
  roomTitle: string;
  npcName: string;
  greeting: string;
  shortLabel: string;
}

export interface CustomContent {
  stationName: string;
  subtitle: string;
  stationLogoUrl?: string;
  rooms: Record<Exclude<RoomId, 'anomaly'>, RoomNpcCopy>;
  anomalyName: string;
  anomalyGreeting: string;
}

export interface StudioSnapshot {
  theme: ThemeConfig;
  content: CustomContent;
  customCss: string;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  photoUrl: string;
  role: UserRole;
  approvedPoints: number;
  approvedCount: number;
  dialect?: string;
  translatewikiId?: string;
  referralCode?: string;
  referredByCode?: string;
  referredByUid?: string;
  referralRewarded?: boolean;
  isOnline?: boolean;
  lastSeenAtMs?: number;
  isBlocked?: boolean;
}

export type SubmissionChannel = 'draft' | 'translatewiki';
export type SubmissionStatus = 'pending' | 'approved' | 'rejected';

export interface SubmissionRecord {
  submissionId: string;
  userId: string;
  displayName: string;
  campaignId: string;
  langCode: string;
  groupId: string;
  messageKey: string;
  sourceText: string;
  translatedText: string;
  translateUrl: string;
  channel: SubmissionChannel;
  fromAnomaly: boolean;
  isRevision?: boolean;
  suggestedPoints: number;
  awardedPoints: number;
  status: SubmissionStatus;
  reviewNote: string;
  reviewedBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface SubmissionSyncInfo {
  status: 'local' | 'syncing' | 'synced' | 'failed';
  error?: string;
}

export interface LocalDraftMeta {
  messageId: string;
  key: string;
  groupId: string;
  groupLabel: string;
  langCode: string;
  source: string;
  translateUrl: string;
  text: string;
  channel: SubmissionChannel;
  fromAnomaly: boolean;
  isRevision?: boolean;
}

export type PlayerPose = 'idle' | 'walk' | 'interact';

export interface PresenceEntry {
  uid: string;
  displayName: string;
  role: UserRole;
  dialect: string;
  suitColor: string;
  x: number;
  y: number;
  z?: number;
  dir: Direction;
  moving: boolean;
  pose?: PlayerPose;
  updatedAtMs: number;
}

export interface GlossaryExample {
  sourceText: string;
  translatedText: string;
  messageKey: string;
}

export interface GlossaryEntry {
  source: string;
  bugis: string;
  count: number;
  examples?: GlossaryExample[];
}

export interface EventReportTopUser {
  uid: string;
  displayName: string;
  dialect: string;
  approvedCount: number;
  approvedPoints: number;
}

export interface EventReport {
  id: string;
  title: string;
  endedAtMs: number;
  totalSubmissions: number;
  totalApproved: number;
  totalRejected: number;
  topUsers: EventReportTopUser[];
  glossary: GlossaryEntry[];
  isPublic: boolean;
}

export interface CampaignPeriod {
  id: string;
  title: string;
  prizeName: string;
  prizeValueIdr: number;
  targetPoints: number;
  periodStart: string;
  periodEnd: string;
  description: string;
  imageUrl: string;
  isActive: boolean;
}

export type UiTitleKey =
  | 'navTranslate'
  | 'navRewards'
  | 'navLanguages'
  | 'navAdmin'
  | 'promoBadge'
  | 'rewardsDrawerTitle'
  | 'ctaStart'
  | 'promoCta'
  | 'anomalyName'
  | 'room_home'
  | 'room_mediawiki'
  | 'room_languages'
  | 'room_stats'
  | 'room_guide'
  | 'room_sumangeq';

export type UiTitles = Partial<Record<UiTitleKey, string>>;

export type LontaraFontFormat = 'woff2' | 'woff' | 'truetype' | 'opentype';

export interface LontaraFontConfig {
  name: string;
  format: LontaraFontFormat;
  dataUrl: string;
}

export interface ChatThread {
  threadId: string;
  participants: [string, string];
  participantA: string;
  participantB: string;
  participantAName: string;
  participantBName: string;
  participantARole: UserRole;
  participantBRole: UserRole;
  isTemporary: boolean;
  lastMessage: string;
  lastSenderId: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface ChatMessage {
  messageId: string;
  senderId: string;
  senderName: string;
  senderRole: UserRole;
  text: string;
  isTemporary: boolean;
  createdAtMs: number;
}

export type MadingCategory = 'topik' | 'info' | 'diskusi' | 'saran';

export interface MadingPost {
  postId: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  title: string;
  body: string;
  category: MadingCategory;
  pinned: boolean;
  createdAtMs: number;
}

export type UiSuggestionCategory = 'menu' | 'button' | 'technical' | 'explanation' | 'other';
export type UiSuggestionStatus = 'pending' | 'approved' | 'rejected';

export interface UiTranslationSuggestion {
  suggestionId: string;
  itemKey: string;
  category: UiSuggestionCategory;
  sourceText: string;
  suggestedBugis: string;
  note: string;
  authorId: string;
  authorName: string;
  authorRole: UserRole;
  status: UiSuggestionStatus;
  reviewNote: string;
  reviewedBy: string;
  createdAtMs: number;
  updatedAtMs: number;
}
