import React, {useRef, useState} from 'react';
import {Check, Copy, Download, Globe, ImagePlus, Redo2, RotateCcw, Save, Trash2, Type, Undo2, X} from 'lucide-react';
import {CUSTOMIZABLE_BUTTONS, getButtonLabel} from '../data/buttonLabels';
import {PALETTE_PRESETS} from '../data/presets';
import {readFontFileAsConfig} from '../utils/font';
import {compressImageToDataUrl} from '../utils/points';
import type {
  CustomContent,
  CustomizerTab,
  LontaraFontConfig,
  RoomId,
  ThemeConfig,
} from '../types';

interface CustomizerPanelProps {
  theme: ThemeConfig;
  content: CustomContent;
  customCss: string;
  activeTab: CustomizerTab;
  canUndo: boolean;
  canRedo: boolean;
  savingGlobal: boolean;
  hasUnsavedGlobal: boolean;
  lontaraFont: LontaraFontConfig | null;
  lontaraFontFamily?: string | null;
  onSaveLontaraFont: (font: LontaraFontConfig | null) => void;
  lontaraMacaFont: LontaraFontConfig | null;
  lontaraMacaFontFamily?: string | null;
  onSaveLontaraMacaFont: (font: LontaraFontConfig | null) => void;
  publicTexts: Record<string, string>;
  onSaveButtonLabel: (id: string, text: string) => void;
  onResetButtonLabel: (id: string) => void;
  onTabChange: (tab: CustomizerTab) => void;
  onClose: () => void;
  onUpdateTheme: (patch: Partial<ThemeConfig>) => void;
  onApplyPreset: (presetId: string) => void;
  onUpdateContent: (next: CustomContent) => void;
  onUpdateCss: (css: string) => void;
  onSaveGlobalTheme: () => void;
  onUndo: () => void;
  onRedo: () => void;
  onReset: () => void;
  onExportHtml: () => void;
  onCopyCss: () => void;
  onExportTranslations: () => void;
  onLogoError: (msg: string) => void;
  showStaffInLeaderboard?: boolean;
  onToggleShowStaffInLeaderboard?: (next: boolean) => void;
}

export const CustomizerPanel: React.FC<CustomizerPanelProps> = ({
  theme,
  content,
  customCss,
  activeTab,
  canUndo,
  canRedo,
  savingGlobal,
  hasUnsavedGlobal,
  lontaraFont,
  lontaraFontFamily,
  onSaveLontaraFont,
  lontaraMacaFont,
  lontaraMacaFontFamily,
  onSaveLontaraMacaFont,
  publicTexts,
  onSaveButtonLabel,
  onResetButtonLabel,
  onTabChange,
  onClose,
  onUpdateTheme,
  onApplyPreset,
  onUpdateContent,
  onUpdateCss,
  onSaveGlobalTheme,
  onUndo,
  onRedo,
  onReset,
  onExportHtml,
  onCopyCss,
  onExportTranslations,
  onLogoError,
  showStaffInLeaderboard = true,
  onToggleShowStaffInLeaderboard,
}) => {
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const fontInputRef = useRef<HTMLInputElement | null>(null);
  const macaFontInputRef = useRef<HTMLInputElement | null>(null);
  const [btnDrafts, setBtnDrafts] = useState<Record<string, string>>({});
  const headingFont = theme.fontMode === 'pixel_clean' ? 'font-pixel' : 'font-sans font-bold';

  const handleLontaraFontUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const cfg = await readFontFileAsConfig(file);
      onSaveLontaraFont(cfg);
    } catch (err) {
      onLogoError(err instanceof Error ? err.message : 'Gagal memuat file font Lontara 8-bit.');
    }
  };

  const handleLontaraMacaUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const cfg = await readFontFileAsConfig(file);
      onSaveLontaraMacaFont(cfg);
    } catch (err) {
      onLogoError(err instanceof Error ? err.message : 'Gagal memuat file font Lontara Maca.');
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageToDataUrl(file, 256, 0.85);
      onUpdateContent({...content, stationLogoUrl: compressed});
    } catch (err) {
      onLogoError(err instanceof Error ? err.message : 'Gagal memuat gambar logo.');
    }
  };

  return (
    <aside
      className="fixed inset-x-0 bottom-0 z-40 flex max-h-[78dvh] w-full flex-col overflow-hidden md:inset-x-auto md:top-14 md:right-3 md:bottom-3 md:max-h-none md:w-[370px]"
      style={{
        backgroundColor: theme.panel,
        color: theme.text,
        border: `2px solid ${theme.border}`,
        borderRadius: `${theme.uiRadius}px`,
        boxShadow: '0 10px 30px rgba(0,0,0,0.45)',
      }}
      aria-label="Edit Tema Global (Admin)"
    >
      {/* Header */}
      <div
        className="flex items-center justify-between gap-2 px-4 py-3"
        style={{borderBottom: `1px solid ${theme.border}`}}
      >
        <h2 className={`${headingFont} truncate text-sm`} style={{color: theme.accent}}>
          Tema Global · Admin
        </h2>
        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            className="flex h-8 w-8 items-center justify-center rounded disabled:opacity-30"
            style={{backgroundColor: theme.surface, color: theme.text}}
            title="Urungkan (Undo)"
          >
            <Undo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            className="flex h-8 w-8 items-center justify-center rounded disabled:opacity-30"
            style={{backgroundColor: theme.surface, color: theme.text}}
            title="Ulangi (Redo)"
          >
            <Redo2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onReset}
            className="flex h-8 w-8 items-center justify-center rounded"
            style={{backgroundColor: theme.surface, color: theme.text}}
            title="Reset ke bawaan"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onClose}
            className="ml-1 flex h-8 w-8 items-center justify-center rounded"
            style={{backgroundColor: theme.surface, color: theme.text}}
            aria-label="Tutup Tema Global"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Compact global save bar */}
      <div
        className="flex items-center justify-between gap-2 px-4 py-2 text-xs"
        style={{backgroundColor: theme.surface, borderBottom: `1px solid ${theme.border}`}}
      >
        <div
          className="flex min-w-0 items-center gap-1.5"
          style={{color: hasUnsavedGlobal ? theme.accent : theme.muted}}
        >
          {hasUnsavedGlobal ? (
            <Globe className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <Check className="h-3.5 w-3.5 shrink-0" />
          )}
          <span className="truncate font-medium">
            {hasUnsavedGlobal ? 'Belum disimpan global' : 'Aktif untuk semua'}
          </span>
        </div>
        <button
          type="button"
          disabled={savingGlobal}
          onClick={onSaveGlobalTheme}
          className="pixel-btn inline-flex shrink-0 items-center gap-1.5 px-3 py-1.5 text-[11px] font-bold disabled:opacity-60"
          style={{backgroundColor: theme.accent, color: theme.accentInk}}
        >
          <Save className="h-3.5 w-3.5" />
          {savingGlobal ? 'Menyimpan...' : 'Simpan Global'}
        </button>
      </div>

      {/* Tabs */}
      <div
        className="grid grid-cols-5 gap-1 p-2"
        style={{backgroundColor: theme.surface, borderBottom: `1px solid ${theme.border}`}}
      >
        {(
          [
            {id: 'theme', label: 'Tema'},
            {id: 'dialog', label: 'Dialog'},
            {id: 'buttons', label: 'Tombol'},
            {id: 'css', label: 'CSS'},
            {id: 'export', label: 'Ekspor'},
          ] as Array<{id: CustomizerTab; label: string}>
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => onTabChange(t.id)}
            className="rounded py-1.5 text-xs font-semibold transition-colors"
            style={{
              backgroundColor: activeTab === t.id ? theme.accent : 'transparent',
              color: activeTab === t.id ? theme.accentInk : theme.muted,
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Content */}
      <div className="studio-scroll flex-1 space-y-4 overflow-y-auto px-4 py-4 text-sm">
        {activeTab === 'theme' && (
          <>
            <div className="space-y-2 border-b pb-3" style={{borderColor: theme.border}}>
              <div className="text-xs font-medium" style={{color: theme.muted}}>
                Logo stasiun
              </div>
              <div className="flex items-center gap-3">
                <div
                  className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded"
                  style={{backgroundColor: theme.surface, border: `1px solid ${theme.border}`}}
                >
                  {content.stationLogoUrl ? (
                    <img
                      src={content.stationLogoUrl}
                      alt={content.stationName}
                      className="h-full w-full object-contain p-1"
                    />
                  ) : (
                    <ImagePlus className="h-5 w-5 opacity-45" />
                  )}
                </div>
                <div className="flex flex-1 flex-wrap items-center gap-2">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleLogoUpload(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => logoInputRef.current?.click()}
                    className="pixel-btn px-3 py-1.5 text-xs font-semibold"
                    style={{backgroundColor: theme.accent, color: theme.accentInk}}
                  >
                    {content.stationLogoUrl ? 'Ganti Logo' : 'Unggah Logo'}
                  </button>
                  {content.stationLogoUrl && (
                    <button
                      type="button"
                      onClick={() => onUpdateContent({...content, stationLogoUrl: undefined})}
                      className="inline-flex items-center gap-1 rounded px-2 py-1.5 text-xs"
                      style={{backgroundColor: theme.surface, color: theme.muted}}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Hapus
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="space-y-3 border-b pb-3" style={{borderColor: theme.border}}>
              {/* Slot 1: Lontara 8-bit (Silkscreen only) */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium" style={{color: theme.muted}}>
                    Font Lontara 8-bit (Silkscreen)
                  </span>
                  <span
                    className="max-w-[165px] truncate font-mono text-[10px]"
                    style={{color: lontaraFont ? theme.accent : theme.muted}}
                    title={lontaraFont?.name}
                  >
                    {lontaraFont ? `✓ ${lontaraFont.name}` : 'Bawaan'}
                  </span>
                </div>
                <div
                  key={lontaraFontFamily || 'default-lontara'}
                  className="rounded px-3 py-2"
                  style={{
                    backgroundColor: theme.surface,
                    border: `1px solid ${lontaraFont ? theme.accent : theme.border}`,
                  }}
                >
                  <div className="flex items-center justify-between gap-2 text-sm leading-tight">
                    <span
                      className="truncate"
                      style={{
                        fontFamily: lontaraFontFamily
                          ? `"Silkscreen", "${lontaraFontFamily}", monospace`
                          : '"Silkscreen", var(--font-lontara-custom, "Noto Sans Buginese"), monospace',
                      }}
                    >
                      ORBIT · ᨅᨔ ᨕᨘᨁᨗ
                    </span>
                    <span className="shrink-0 font-mono text-[10px]" style={{color: theme.accent}}>
                      Silkscreen
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={fontInputRef}
                    type="file"
                    accept=".woff2,.woff,.ttf,.otf"
                    onChange={(e) => void handleLontaraFontUpload(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => fontInputRef.current?.click()}
                    className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
                    style={{backgroundColor: theme.accent, color: theme.accentInk}}
                  >
                    <Type className="h-3.5 w-3.5" />
                    {lontaraFont ? 'Ganti 8-bit' : 'Unggah 8-bit'}
                  </button>
                  {lontaraFont && (
                    <button
                      type="button"
                      onClick={() => onSaveLontaraFont(null)}
                      className="inline-flex items-center gap-1 rounded px-2 py-1.5 text-xs"
                      style={{backgroundColor: theme.surface, color: theme.muted}}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Reset
                    </button>
                  )}
                </div>
              </div>

              {/* Slot 2: Lontara Maca (Paragraphs, inputs & translations — replaces Noto Sans Buginese) */}
              <div className="space-y-2 border-t pt-3" style={{borderColor: theme.border}}>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium" style={{color: theme.muted}}>
                    Font Lontara Maca (Paragraf)
                  </span>
                  <span
                    className="max-w-[165px] truncate font-mono text-[10px]"
                    style={{color: lontaraMacaFont ? theme.accent : theme.muted}}
                    title={lontaraMacaFont?.name}
                  >
                    {lontaraMacaFont ? `✓ ${lontaraMacaFont.name}` : 'Fallback Noto Buginese'}
                  </span>
                </div>
                <div
                  key={lontaraMacaFontFamily || 'default-maca'}
                  className="rounded px-3 py-2"
                  style={{
                    backgroundColor: theme.surface,
                    border: `1px solid ${lontaraMacaFont ? theme.accent : theme.border}`,
                  }}
                >
                  <div className="flex items-center justify-between gap-2 text-sm leading-tight">
                    <span
                      className="truncate"
                      style={{
                        fontFamily: lontaraMacaFontFamily
                          ? `"${lontaraMacaFontFamily}", "Noto Sans Buginese", "Plus Jakarta Sans", sans-serif`
                          : 'var(--font-lontara-maca, "Noto Sans Buginese"), "Plus Jakarta Sans", sans-serif',
                      }}
                    >
                      Paragraf · ᨅᨔ ᨕᨘᨁᨗ
                    </span>
                    <span className="shrink-0 font-mono text-[10px]" style={{color: lontaraMacaFont ? theme.accent : theme.muted}}>
                      {lontaraMacaFont ? 'Lontara Maca' : 'Noto Buginese'}
                    </span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    ref={macaFontInputRef}
                    type="file"
                    accept=".woff2,.woff,.ttf,.otf"
                    onChange={(e) => void handleLontaraMacaUpload(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => macaFontInputRef.current?.click()}
                    className="pixel-btn inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
                    style={{backgroundColor: theme.accent, color: theme.accentInk}}
                  >
                    <Type className="h-3.5 w-3.5" />
                    {lontaraMacaFont ? 'Ganti Lontara Maca' : 'Unggah Lontara Maca'}
                  </button>
                  {lontaraMacaFont && (
                    <button
                      type="button"
                      onClick={() => onSaveLontaraMacaFont(null)}
                      className="inline-flex items-center gap-1 rounded px-2 py-1.5 text-xs"
                      style={{backgroundColor: theme.surface, color: theme.muted}}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Reset
                    </button>
                  )}
                </div>
                <div className="text-[11px] leading-relaxed" style={{color: theme.muted}}>
                  Menggantikan Noto Sans Buginese di seluruh paragraf, input, dan terjemahan. Slot 8-bit tetap khusus berdampingan dengan Silkscreen. Maks 330 KB/file (.woff2/.woff/.ttf/.otf).
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-xs font-medium" style={{color: theme.muted}}>
                Palet warna stasiun luar angkasa
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                {PALETTE_PRESETS.map((p) => {
                  const selected = theme.presetId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onApplyPreset(p.id)}
                      className="flex items-center justify-between rounded px-3 py-2 text-left text-xs font-semibold"
                      style={{
                        backgroundColor: theme.surface,
                        color: theme.text,
                        border: `1.5px solid ${selected ? theme.accent : 'transparent'}`,
                      }}
                    >
                      <span>{p.name}</span>
                      <span className="flex items-center gap-1">
                        {[p.spaceBg, p.floorA, p.wallTop, p.accent].map((c, idx) => (
                          <span
                            key={idx}
                            className="h-3.5 w-3.5 rounded-sm border border-black/30"
                            style={{backgroundColor: c}}
                          />
                        ))}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 border-t pt-3" style={{borderColor: theme.border}}>
              {[
                {label: 'Aksen utama', key: 'accent' as const},
                {label: 'Lantai stasiun', key: 'floorA' as const},
                {label: 'Dinding kapsul', key: 'wallTop' as const},
                {label: 'Sinyal Anomali', key: 'anomalyMain' as const},
              ].map((c) => (
                <label key={c.key} className="flex items-center justify-between gap-2 text-xs">
                  <span style={{color: theme.muted}}>{c.label}</span>
                  <input
                    type="color"
                    value={theme[c.key]}
                    onChange={(e) => onUpdateTheme({[c.key]: e.target.value, presetId: 'custom'})}
                    className="h-7 w-9 cursor-pointer rounded border-0 bg-transparent"
                  />
                </label>
              ))}
            </div>

            <div className="space-y-3 border-t pt-3" style={{borderColor: theme.border}}>
              <div className="flex items-center justify-between text-xs">
                <span style={{color: theme.muted}}>Gaya judul</span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => onUpdateTheme({fontMode: 'pixel_clean'})}
                    className="rounded px-2.5 py-1 font-pixel text-[11px]"
                    style={{
                      backgroundColor: theme.fontMode === 'pixel_clean' ? theme.accent : theme.surface,
                      color: theme.fontMode === 'pixel_clean' ? theme.accentInk : theme.text,
                    }}
                  >
                    Pixel
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateTheme({fontMode: 'clean_modern'})}
                    className="rounded px-2.5 py-1 text-xs font-semibold"
                    style={{
                      backgroundColor: theme.fontMode === 'clean_modern' ? theme.accent : theme.surface,
                      color: theme.fontMode === 'clean_modern' ? theme.accentInk : theme.text,
                    }}
                  >
                    Clean
                  </button>
                </div>
              </div>

              <label className="block space-y-1 text-xs">
                <div className="flex justify-between" style={{color: theme.muted}}>
                  <span>Kecepatan jalan NPC</span>
                  <span className="font-mono tabular-nums">{theme.npcSpeed.toFixed(1)}×</span>
                </div>
                <input
                  type="range"
                  min={0.3}
                  max={2}
                  step={0.1}
                  value={theme.npcSpeed}
                  onChange={(e) => onUpdateTheme({npcSpeed: Number(e.target.value)})}
                  className="w-full accent-amber-400"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <div className="flex justify-between" style={{color: theme.muted}}>
                  <span>Efek glitch Anomali</span>
                  <span className="font-mono tabular-nums">{theme.glitchIntensity}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={theme.glitchIntensity}
                  onChange={(e) => onUpdateTheme({glitchIntensity: Number(e.target.value)})}
                  className="w-full accent-cyan-400"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <div className="flex justify-between" style={{color: theme.muted}}>
                  <span>Interval tanya Anomali</span>
                  <span className="font-mono tabular-nums">{Math.round(theme.anomalyIntervalSec / 60)} mnt</span>
                </div>
                <input
                  type="range"
                  min={60}
                  max={900}
                  step={60}
                  value={theme.anomalyIntervalSec}
                  onChange={(e) => onUpdateTheme({anomalyIntervalSec: Number(e.target.value)})}
                  className="w-full accent-amber-400"
                />
              </label>

              <label className="block space-y-1 text-xs">
                <div className="flex justify-between" style={{color: theme.muted}}>
                  <span>Kelengkungan sudut panel</span>
                  <span className="font-mono tabular-nums">{theme.uiRadius}px</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={16}
                  step={2}
                  value={theme.uiRadius}
                  onChange={(e) => onUpdateTheme({uiRadius: Number(e.target.value)})}
                  className="w-full accent-amber-400"
                />
              </label>

              <label className="flex cursor-pointer items-center justify-between text-xs">
                <span style={{color: theme.muted}}>Garis scanline GBA tipis</span>
                <input
                  type="checkbox"
                  checked={theme.scanlines}
                  onChange={(e) => onUpdateTheme({scanlines: e.target.checked})}
                  className="h-4 w-4 accent-amber-400"
                />
              </label>

              {onToggleShowStaffInLeaderboard && (
                <label className="flex cursor-pointer items-center justify-between gap-2 border-t pt-3 text-xs" style={{borderColor: theme.border}}>
                  <span style={{color: theme.muted}}>Poin Admin & Atmin masuk Leaderboard</span>
                  <input
                    type="checkbox"
                    checked={showStaffInLeaderboard}
                    onChange={(e) => onToggleShowStaffInLeaderboard(e.target.checked)}
                    className="h-4 w-4 accent-amber-400"
                  />
                </label>
              )}
            </div>
          </>
        )}

        {activeTab === 'dialog' && (
          <div className="space-y-3">
            <label className="block space-y-1 text-xs">
              <span style={{color: theme.muted}}>Nama stasiun</span>
              <input
                type="text"
                value={content.stationName}
                maxLength={60}
                onChange={(e) => onUpdateContent({...content, stationName: e.target.value})}
                className="w-full rounded px-2.5 py-1.5 text-sm outline-none"
                style={{backgroundColor: theme.surface, color: theme.text, border: `1px solid ${theme.border}`}}
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span style={{color: theme.muted}}>Nama karakter Anomali</span>
              <input
                type="text"
                value={content.anomalyName}
                maxLength={60}
                onChange={(e) => onUpdateContent({...content, anomalyName: e.target.value})}
                className="w-full rounded px-2.5 py-1.5 text-sm outline-none"
                style={{backgroundColor: theme.surface, color: theme.text, border: `1px solid ${theme.border}`}}
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span style={{color: theme.muted}}>Dialog pertanyaan Anomali</span>
              <textarea
                rows={2}
                value={content.anomalyGreeting}
                onChange={(e) => onUpdateContent({...content, anomalyGreeting: e.target.value})}
                className="w-full rounded p-2 text-xs outline-none"
                style={{backgroundColor: theme.surface, color: theme.text, border: `1px solid ${theme.border}`}}
              />
            </label>

            <div className="space-y-3 border-t pt-3" style={{borderColor: theme.border}}>
              {(Object.keys(content.rooms) as Array<Exclude<RoomId, 'anomaly'>>).map((rid) => (
                <div key={rid} className="space-y-1.5">
                  <div className="text-xs font-semibold" style={{color: theme.accent}}>
                    {content.rooms[rid].shortLabel}
                  </div>
                  <input
                    type="text"
                    value={content.rooms[rid].roomTitle}
                    maxLength={60}
                    onChange={(e) =>
                      onUpdateContent({
                        ...content,
                        rooms: {
                          ...content.rooms,
                          [rid]: {...content.rooms[rid], roomTitle: e.target.value},
                        },
                      })
                    }
                    className="w-full rounded px-2.5 py-1 text-xs outline-none"
                    style={{backgroundColor: theme.surface, color: theme.text, border: `1px solid ${theme.border}`}}
                  />
                  <textarea
                    rows={2}
                    value={content.rooms[rid].greeting}
                    onChange={(e) =>
                      onUpdateContent({
                        ...content,
                        rooms: {
                          ...content.rooms,
                          [rid]: {...content.rooms[rid], greeting: e.target.value},
                        },
                      })
                    }
                    className="w-full rounded p-2 text-xs outline-none"
                    style={{backgroundColor: theme.surface, color: theme.text, border: `1px solid ${theme.border}`}}
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'buttons' && (
          <div className="space-y-3">
            <p className="text-[11px] leading-relaxed" style={{color: theme.muted}}>
              Atur nama setiap tombol secara global untuk semua pengguna. Perubahan langsung aktif setelah klik <strong>Simpan</strong>.
            </p>
            {(['Sesi Terjemahan', 'Anomali', 'Beranda & Header'] as const).map((groupName) => (
              <div key={groupName} className="space-y-2 border-t pt-2.5 first:border-t-0 first:pt-0" style={{borderColor: theme.border}}>
                <div className="text-xs font-semibold" style={{color: theme.accent}}>
                  {groupName}
                </div>
                {CUSTOMIZABLE_BUTTONS.filter((b) => b.group === groupName).map((def) => {
                  const savedVal = getButtonLabel(publicTexts, def.id);
                  const currentVal = def.id in btnDrafts ? btnDrafts[def.id] : savedVal;
                  const hasOverride = Boolean(publicTexts[def.id]?.trim());
                  const isDirty = currentVal.trim() !== savedVal;
                  return (
                    <div key={def.id} className="space-y-1 rounded p-2" style={{backgroundColor: theme.surface}}>
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="truncate font-medium" style={{color: theme.text}}>
                          {def.label}
                        </span>
                        {hasOverride && (
                          <button
                            type="button"
                            onClick={() => {
                              setBtnDrafts((prev) => {
                                const next = {...prev};
                                delete next[def.id];
                                return next;
                              });
                              onResetButtonLabel(def.id);
                            }}
                            className="shrink-0 text-[10px] underline"
                            style={{color: theme.muted}}
                          >
                            Reset
                          </button>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          maxLength={60}
                          value={currentVal}
                          onChange={(e) =>
                            setBtnDrafts((prev) => ({...prev, [def.id]: e.target.value}))
                          }
                          placeholder={def.defaultText}
                          className="min-w-0 flex-1 rounded px-2 py-1 text-xs outline-none"
                          style={{
                            backgroundColor: theme.panel,
                            color: theme.text,
                            border: `1px solid ${isDirty ? theme.accent : theme.border}`,
                          }}
                        />
                        <button
                          type="button"
                          disabled={!currentVal.trim() || !isDirty}
                          onClick={() => {
                            const cleaned = currentVal.trim();
                            if (!cleaned) return;
                            onSaveButtonLabel(def.id, cleaned);
                            setBtnDrafts((prev) => {
                              const next = {...prev};
                              delete next[def.id];
                              return next;
                            });
                          }}
                          className="pixel-btn shrink-0 px-2.5 py-1 text-[11px] font-bold disabled:opacity-40"
                          style={{backgroundColor: theme.accent, color: theme.accentInk}}
                        >
                          Simpan
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
        )}

        {activeTab === 'css' && (
          <div className="space-y-2">
            <p className="text-xs leading-relaxed" style={{color: theme.muted}}>
              Tulis CSS kustom untuk langsung mengubah tampilan antarmuka (variabel tersedia:{' '}
              <span className="font-mono">--station-accent</span>,{' '}
              <span className="font-mono">--station-panel</span>,{' '}
              <span className="font-mono">--ui-radius</span>).
            </p>
            <textarea
              rows={12}
              value={customCss}
              onChange={(e) => onUpdateCss(e.target.value)}
              spellCheck={false}
              placeholder={`/* Contoh:\n.pixel-panel {\n  border-width: 3px;\n}\n*/`}
              className="w-full rounded p-3 font-mono text-xs leading-relaxed outline-none"
              style={{backgroundColor: theme.surface, color: theme.text, border: `1px solid ${theme.border}`}}
            />
          </div>
        )}

        {activeTab === 'export' && (
          <div className="space-y-3">
            <p className="text-xs leading-relaxed" style={{color: theme.muted}}>
              Simpan hasil kustomisasi tampilan menjadi file HTML mandiri, salin CSS kustom, atau unduh draf terjemahan lokalmu dalam format JSON.
            </p>
            <button
              type="button"
              onClick={onExportHtml}
              className="pixel-btn flex w-full items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold"
              style={{backgroundColor: theme.accent, color: theme.accentInk}}
            >
              <Download className="h-4 w-4" />
              Unduh HTML Mandiri
            </button>
            <button
              type="button"
              onClick={onCopyCss}
              className="pixel-btn flex w-full items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold"
              style={{backgroundColor: theme.surface, color: theme.text}}
            >
              <Copy className="h-4 w-4" />
              Salin CSS Kustom
            </button>
            <button
              type="button"
              onClick={onExportTranslations}
              className="pixel-btn flex w-full items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold"
              style={{backgroundColor: theme.surface, color: theme.text}}
            >
              <Download className="h-4 w-4" />
              Ekspor Draf Terjemahan (JSON)
            </button>
          </div>
        )}
      </div>
    </aside>
  );
};
