import type {LontaraFontConfig, LontaraFontFormat} from '../types';

export const MAX_LONTARA_FONT_DATA_URL_LEN = 450_000;
export const MAX_LONTARA_FONT_RAW_BYTES = 330_000; // ~322 KB raw -> ~440 KB base64
const LONTARA_FONT_PREFIX = 'OrbitWikiLontaraCustom';

const DATA_URL_RE = /^data:[a-zA-Z0-9/+\-.]+;base64,[A-Za-z0-9+/=]+$/;
const VALID_FORMATS: LontaraFontFormat[] = ['woff2', 'woff', 'truetype', 'opentype'];

function detectFormatFromFile(file: File): LontaraFontFormat | null {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.woff2')) return 'woff2';
  if (lower.endsWith('.woff')) return 'woff';
  if (lower.endsWith('.ttf')) return 'truetype';
  if (lower.endsWith('.otf')) return 'opentype';
  if (file.type.includes('woff2')) return 'woff2';
  if (file.type.includes('woff')) return 'woff';
  if (file.type.includes('ttf') || file.type.includes('truetype')) return 'truetype';
  if (file.type.includes('otf') || file.type.includes('opentype')) return 'opentype';
  return null;
}

export function isValidLontaraFontConfig(value: unknown): value is LontaraFontConfig {
  if (!value || typeof value !== 'object') return false;
  const src = value as Record<string, unknown>;
  if (typeof src.name !== 'string' || src.name.trim().length < 1 || src.name.trim().length > 80) {
    return false;
  }
  if (typeof src.format !== 'string' || !VALID_FORMATS.includes(src.format as LontaraFontFormat)) {
    return false;
  }
  if (
    typeof src.dataUrl !== 'string' ||
    src.dataUrl.length < 20 ||
    src.dataUrl.length > MAX_LONTARA_FONT_DATA_URL_LEN ||
    !DATA_URL_RE.test(src.dataUrl)
  ) {
    return false;
  }
  return true;
}

function decodeDataUrlToArrayBuffer(dataUrl: string): ArrayBuffer {
  const commaIdx = dataUrl.indexOf(',');
  if (commaIdx < 0) {
    throw new Error('Data font tidak valid.');
  }
  const base64 = dataUrl.slice(commaIdx + 1);
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export function readFontFileAsConfig(file: File): Promise<LontaraFontConfig> {
  return new Promise((resolve, reject) => {
    const format = detectFormatFromFile(file);
    if (!format) {
      reject(new Error('Format font harus .woff2, .woff, .ttf, atau .otf.'));
      return;
    }
    if (file.size > MAX_LONTARA_FONT_RAW_BYTES) {
      reject(new Error('Ukuran font terlalu besar (maks 330 KB). Disarankan format .woff2.'));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result || result.length > MAX_LONTARA_FONT_DATA_URL_LEN) {
        reject(new Error('Ukuran font melebihi batas penyimpanan. Gunakan file .woff2 yang lebih kecil.'));
        return;
      }
      const mimeMap: Record<LontaraFontFormat, string> = {
        woff2: 'font/woff2',
        woff: 'font/woff',
        truetype: 'font/ttf',
        opentype: 'font/otf',
      };
      const base64Idx = result.indexOf(';base64,');
      if (base64Idx < 0) {
        reject(new Error('Gagal membaca data font.'));
        return;
      }
      const normalizedDataUrl = `data:${mimeMap[format]}${result.slice(base64Idx)}`;
      if (!DATA_URL_RE.test(normalizedDataUrl)) {
        reject(new Error('Format base64 font tidak valid.'));
        return;
      }
      const cleanName = file.name.trim().slice(0, 80) || 'Lontara Custom';
      resolve({
        name: cleanName,
        format,
        dataUrl: normalizedDataUrl,
      });
    };
    reader.onerror = () => reject(new Error('Gagal membaca file font.'));
    reader.readAsDataURL(file);
  });
}

type LontaraFontSlot = 'pixel' | 'maca';

interface FontSlotState {
  activeFace: FontFace | null;
  revision: number;
  familyPrefix: string;
  cssVar: string;
  dataAttr: 'lontaraFont' | 'lontaraMaca';
}

const FONT_SLOTS: Record<LontaraFontSlot, FontSlotState> = {
  pixel: {
    activeFace: null,
    revision: 0,
    familyPrefix: LONTARA_FONT_PREFIX,
    cssVar: '--font-lontara-custom',
    dataAttr: 'lontaraFont',
  },
  maca: {
    activeFace: null,
    revision: 0,
    familyPrefix: 'OrbitWikiLontaraMaca',
    cssVar: '--font-lontara-maca',
    dataAttr: 'lontaraMaca',
  },
};

async function applyFontToSlot(
  slot: LontaraFontSlot,
  config: LontaraFontConfig | null,
): Promise<string | null> {
  const root = document.documentElement;
  if (typeof FontFace === 'undefined' || !document.fonts) return null;

  const state = FONT_SLOTS[slot];
  const prevFace = state.activeFace;

  if (!config || !isValidLontaraFontConfig(config)) {
    if (prevFace) {
      try {
        document.fonts.delete(prevFace);
      } catch {
        // ignore if already removed
      }
      state.activeFace = null;
    }
    root.style.removeProperty(state.cssVar);
    delete root.dataset[state.dataAttr];
    return null;
  }

  // Decode to ArrayBuffer so browsers parse magic bytes directly without MIME/format mismatch.
  const buffer = decodeDataUrlToArrayBuffer(config.dataUrl);
  state.revision += 1;
  const familyName = `${state.familyPrefix}_${state.revision}`;

  const face = new FontFace(familyName, buffer, {
    unicodeRange: 'U+1A00-1A1F, U+200C-200D, U+25CC, U+A9CF',
    display: 'block',
  });

  const loaded = await face.load();
  document.fonts.add(loaded);

  // Swap CSS custom property to the unique family name to force an immediate browser repaint.
  root.style.setProperty(state.cssVar, `"${familyName}"`);
  root.dataset[state.dataAttr] = familyName;

  // Trigger glyph rasterization for Buginese Lontara immediately.
  try {
    await document.fonts.load(`16px "${familyName}"`, 'ᨅᨔ ᨕᨘᨁᨗ');
  } catch {
    // non-fatal if browser defers rasterization
  }

  if (prevFace) {
    try {
      document.fonts.delete(prevFace);
    } catch {
      // ignore
    }
  }
  state.activeFace = loaded;
  return familyName;
}

export function applyCustomLontaraFont(config: LontaraFontConfig | null): Promise<string | null> {
  return applyFontToSlot('pixel', config);
}

export function applyCustomLontaraMacaFont(config: LontaraFontConfig | null): Promise<string | null> {
  return applyFontToSlot('maca', config);
}
