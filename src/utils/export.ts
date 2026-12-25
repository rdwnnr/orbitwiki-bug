import type {CustomContent, LanguageOption, LontaraFontConfig, ThemeConfig, TranslationMessage} from '../types';

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildStandaloneHtml(
  theme: ThemeConfig,
  content: CustomContent,
  lang: LanguageOption,
  messages: TranslationMessage[],
  drafts: Record<string, string>,
  customCss: string,
  lontaraMacaFont?: LontaraFontConfig | null,
): string {
  const fontStack =
    theme.fontMode === 'pixel_clean'
      ? "'Silkscreen', monospace"
      : "'Plus Jakarta Sans', 'Lontara Maca', 'Noto Sans Buginese', system-ui, sans-serif";

  const macaFontFaceCss =
    lontaraMacaFont && lontaraMacaFont.dataUrl
      ? `@font-face {
      font-family: 'Lontara Maca';
      src: url('${lontaraMacaFont.dataUrl}') format('${lontaraMacaFont.format}');
      unicode-range: U+1A00-1A1F, U+200C-200D, U+25CC, U+A9CF;
      font-display: swap;
    }`
      : '';

  const rowsHtml = messages
    .slice(0, 12)
    .map((m) => {
      const d = drafts[m.id] || m.translation || '';
      return `
        <tr>
          <td class="mono">${escapeHtml(m.groupLabel)} · ${escapeHtml(m.key)}</td>
          <td>${escapeHtml(m.source)}</td>
          <td>${d ? escapeHtml(d) : '<span class="muted">Belum diterjemahkan</span>'}</td>
        </tr>`;
    })
    .join('\n');

  const safeCustomCss = customCss.replace(/<\/style>/gi, '');

  const logoHtml = content.stationLogoUrl
    ? `<img src="${escapeHtml(content.stationLogoUrl)}" alt="${escapeHtml(content.stationName)}" style="width:32px;height:32px;object-fit:contain;border-radius:4px;margin-right:10px;vertical-align:middle;" />`
    : '';

  return `<!doctype html>
<html lang="${escapeHtml(lang.code)}">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(content.stationName)} — ${escapeHtml(lang.name)}</title>
  <link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@400;600&family=Noto+Sans+Buginese&family=Plus+Jakarta+Sans:wght@400;600;700&family=Silkscreen&display=swap" rel="stylesheet" />
  <style>
    ${macaFontFaceCss}
    :root {
      --bg: ${theme.bg};
      --panel: ${theme.panel};
      --surface: ${theme.surface};
      --border: ${theme.border};
      --text: ${theme.text};
      --muted: ${theme.muted};
      --accent: ${theme.accent};
      --accent-ink: ${theme.accentInk};
      --radius: ${theme.uiRadius}px;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: 'Plus Jakarta Sans', 'Lontara Maca', 'Noto Sans Buginese', system-ui, sans-serif;
      background: var(--bg);
      color: var(--text);
      line-height: 1.6;
    }
    header {
      border-bottom: 2px solid var(--border);
      background: var(--panel);
      padding: 18px 24px;
    }
    .wrap { max-width: 1040px; margin: 0 auto; padding: 0 20px; }
    .brand { display: flex; align-items: center; font-family: ${fontStack}; font-size: 1.25rem; margin: 0; color: var(--accent); }
    .sub { margin: 4px 0 0; color: var(--muted); font-size: 0.9rem; }
    main { padding: 36px 0 60px; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 16px; margin-bottom: 28px; }
    .card {
      background: var(--panel);
      border: 2px solid var(--border);
      border-radius: var(--radius);
      padding: 18px;
    }
    .card h3 { font-family: ${fontStack}; font-size: 0.9rem; margin: 0 0 8px; color: var(--accent); }
    .card p { margin: 0; font-size: 0.88rem; color: var(--muted); }
    table { width: 100%; border-collapse: collapse; background: var(--panel); border: 2px solid var(--border); border-radius: var(--radius); overflow: hidden; }
    th, td { text-align: left; padding: 12px 14px; border-bottom: 1px solid var(--border); font-size: 0.88rem; vertical-align: top; }
    th { background: var(--surface); font-family: ${fontStack}; font-size: 0.72rem; letter-spacing: 0.04em; color: var(--muted); }
    .mono { font-family: 'IBM Plex Mono', 'Lontara Maca', 'Noto Sans Buginese', monospace; font-size: 0.78rem; color: var(--accent); }
    .muted { color: var(--muted); font-style: italic; }
    footer { padding: 24px 0; text-align: center; color: var(--muted); font-size: 0.82rem; border-top: 1px solid var(--border); }
    ${safeCustomCss}
  </style>
</head>
<body>
  <header>
    <div class="wrap">
      <h1 class="brand">${logoHtml}${escapeHtml(content.stationName)}</h1>
      <p class="sub">${escapeHtml(content.subtitle)} · Target: ${escapeHtml(lang.name)} (${escapeHtml(lang.code)})</p>
    </div>
  </header>
  <main class="wrap">
    <section class="grid">
      ${Object.values(content.rooms)
        .map(
          (room) => `<div class="card"><h3>${escapeHtml(room.roomTitle)}</h3><p>${escapeHtml(room.greeting)}</p></div>`,
        )
        .join('')}
    </section>
    <section>
      <h2 style="font-family:${fontStack};font-size:1rem;margin-bottom:12px;">Antrian Pesan MediaWiki (${escapeHtml(lang.code)})</h2>
      <table>
        <thead>
          <tr><th>Kunci MediaWiki</th><th>Sumber (Inggris)</th><th>Terjemahan (${escapeHtml(lang.code)})</th></tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    </section>
  </main>
  <footer>Diekspor dari ${escapeHtml(content.stationName)} · Ditenagai data publik translatewiki.net</footer>
</body>
</html>`;
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  const blob = new Blob([content], {type: mime});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function buildCssSnippet(theme: ThemeConfig, customCss: string): string {
  return `/* OrbitWiki Bugis — Tema Kustom GBA */
:root {
  --station-bg: ${theme.bg};
  --station-panel: ${theme.panel};
  --station-surface: ${theme.surface};
  --station-border: ${theme.border};
  --station-text: ${theme.text};
  --station-muted: ${theme.muted};
  --station-accent: ${theme.accent};
  --station-accent-ink: ${theme.accentInk};
  --ui-radius: ${theme.uiRadius}px;
}

${customCss.trim()}`.trim();
}
