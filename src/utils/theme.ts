import {DEFAULT_THEME} from '../data/presets';
import type {FontMode, ThemeConfig} from '../types';

export type GlobalThemePayload = Omit<ThemeConfig, 'soundEnabled'>;

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;
const PRESET_ID_RE = /^[a-zA-Z0-9_-]{1,40}$/;

export const THEME_COLOR_KEYS = [
  'bg',
  'spaceBg',
  'floorA',
  'floorB',
  'wallTop',
  'wallFront',
  'wallTrim',
  'panel',
  'surface',
  'border',
  'text',
  'muted',
  'accent',
  'accentInk',
  'anomalyMain',
  'anomalyAlt',
] as const;

export type ThemeColorKey = (typeof THEME_COLOR_KEYS)[number];

export function isValidHexColor(value: unknown): value is string {
  return typeof value === 'string' && HEX_COLOR_RE.test(value.trim());
}

export function normalizeHexColor(value: string, fallback: string): string {
  const trimmed = value.trim();
  if (HEX_COLOR_RE.test(trimmed)) return trimmed.toLowerCase();
  return HEX_COLOR_RE.test(fallback) ? fallback.toLowerCase() : '#000000';
}

function clampNumber(value: unknown, min: number, max: number, fallback: number): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function toGlobalThemePayload(theme: ThemeConfig): GlobalThemePayload {
  const presetId = PRESET_ID_RE.test(theme.presetId) ? theme.presetId : 'custom';
  const fontMode: FontMode = theme.fontMode === 'clean_modern' ? 'clean_modern' : 'pixel_clean';

  return {
    presetId,
    isLight: Boolean(theme.isLight),
    bg: normalizeHexColor(theme.bg, DEFAULT_THEME.bg),
    spaceBg: normalizeHexColor(theme.spaceBg, DEFAULT_THEME.spaceBg),
    floorA: normalizeHexColor(theme.floorA, DEFAULT_THEME.floorA),
    floorB: normalizeHexColor(theme.floorB, DEFAULT_THEME.floorB),
    wallTop: normalizeHexColor(theme.wallTop, DEFAULT_THEME.wallTop),
    wallFront: normalizeHexColor(theme.wallFront, DEFAULT_THEME.wallFront),
    wallTrim: normalizeHexColor(theme.wallTrim, DEFAULT_THEME.wallTrim),
    panel: normalizeHexColor(theme.panel, DEFAULT_THEME.panel),
    surface: normalizeHexColor(theme.surface, DEFAULT_THEME.surface),
    border: normalizeHexColor(theme.border, DEFAULT_THEME.border),
    text: normalizeHexColor(theme.text, DEFAULT_THEME.text),
    muted: normalizeHexColor(theme.muted, DEFAULT_THEME.muted),
    accent: normalizeHexColor(theme.accent, DEFAULT_THEME.accent),
    accentInk: normalizeHexColor(theme.accentInk, DEFAULT_THEME.accentInk),
    anomalyMain: normalizeHexColor(theme.anomalyMain, DEFAULT_THEME.anomalyMain),
    anomalyAlt: normalizeHexColor(theme.anomalyAlt, DEFAULT_THEME.anomalyAlt),
    fontMode,
    uiRadius: Math.round(clampNumber(theme.uiRadius, 0, 16, DEFAULT_THEME.uiRadius)),
    scanlines: Boolean(theme.scanlines),
    npcSpeed: Math.round(clampNumber(theme.npcSpeed, 0.3, 2, DEFAULT_THEME.npcSpeed) * 10) / 10,
    glitchIntensity: Math.round(clampNumber(theme.glitchIntensity, 0, 100, DEFAULT_THEME.glitchIntensity)),
    anomalyIntervalSec: Math.round(clampNumber(theme.anomalyIntervalSec, 60, 900, DEFAULT_THEME.anomalyIntervalSec)),
  };
}

export function hydrateThemeFromRemote(
  raw: unknown,
  localSoundEnabled: boolean,
): ThemeConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const src = raw as Record<string, unknown>;
  const presetId =
    typeof src.presetId === 'string' && PRESET_ID_RE.test(src.presetId) ? src.presetId : 'custom';
  const fontMode: FontMode = src.fontMode === 'clean_modern' ? 'clean_modern' : 'pixel_clean';

  return {
    presetId,
    isLight: typeof src.isLight === 'boolean' ? src.isLight : DEFAULT_THEME.isLight,
    bg: isValidHexColor(src.bg) ? src.bg.toLowerCase() : DEFAULT_THEME.bg,
    spaceBg: isValidHexColor(src.spaceBg) ? src.spaceBg.toLowerCase() : DEFAULT_THEME.spaceBg,
    floorA: isValidHexColor(src.floorA) ? src.floorA.toLowerCase() : DEFAULT_THEME.floorA,
    floorB: isValidHexColor(src.floorB) ? src.floorB.toLowerCase() : DEFAULT_THEME.floorB,
    wallTop: isValidHexColor(src.wallTop) ? src.wallTop.toLowerCase() : DEFAULT_THEME.wallTop,
    wallFront: isValidHexColor(src.wallFront) ? src.wallFront.toLowerCase() : DEFAULT_THEME.wallFront,
    wallTrim: isValidHexColor(src.wallTrim) ? src.wallTrim.toLowerCase() : DEFAULT_THEME.wallTrim,
    panel: isValidHexColor(src.panel) ? src.panel.toLowerCase() : DEFAULT_THEME.panel,
    surface: isValidHexColor(src.surface) ? src.surface.toLowerCase() : DEFAULT_THEME.surface,
    border: isValidHexColor(src.border) ? src.border.toLowerCase() : DEFAULT_THEME.border,
    text: isValidHexColor(src.text) ? src.text.toLowerCase() : DEFAULT_THEME.text,
    muted: isValidHexColor(src.muted) ? src.muted.toLowerCase() : DEFAULT_THEME.muted,
    accent: isValidHexColor(src.accent) ? src.accent.toLowerCase() : DEFAULT_THEME.accent,
    accentInk: isValidHexColor(src.accentInk) ? src.accentInk.toLowerCase() : DEFAULT_THEME.accentInk,
    anomalyMain: isValidHexColor(src.anomalyMain) ? src.anomalyMain.toLowerCase() : DEFAULT_THEME.anomalyMain,
    anomalyAlt: isValidHexColor(src.anomalyAlt) ? src.anomalyAlt.toLowerCase() : DEFAULT_THEME.anomalyAlt,
    fontMode,
    uiRadius: Math.round(clampNumber(src.uiRadius, 0, 16, DEFAULT_THEME.uiRadius)),
    scanlines: typeof src.scanlines === 'boolean' ? src.scanlines : DEFAULT_THEME.scanlines,
    npcSpeed: Math.round(clampNumber(src.npcSpeed, 0.3, 2, DEFAULT_THEME.npcSpeed) * 10) / 10,
    glitchIntensity: Math.round(clampNumber(src.glitchIntensity, 0, 100, DEFAULT_THEME.glitchIntensity)),
    anomalyIntervalSec: Math.round(clampNumber(src.anomalyIntervalSec, 60, 900, DEFAULT_THEME.anomalyIntervalSec)),
    soundEnabled: localSoundEnabled,
  };
}

export function serializeGlobalTheme(theme: ThemeConfig): string {
  return JSON.stringify(toGlobalThemePayload(theme));
}
