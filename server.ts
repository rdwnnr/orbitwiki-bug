import 'dotenv/config';
import express, {type Request, type Response} from 'express';
import dns from 'node:dns/promises';
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createServer as createViteServer} from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const ALLOWED_TW_GROUPS = new Set([
  'mediawiki',
  'core',
  'ext-visualeditor',
  'ext-mobilefrontend',
  'ext-echo',
  'ext-translate',
  'ext-timedmediahandler',
  'out-osm-site',
  'out-mantis-core',
  'out-freecol',
  'out-kiwix-0-index',
  'out-mathjax',
]);

const GROUP_API_ALIAS: Record<string, string> = {
  mediawiki: 'core',
  core: 'core',
  'ext-visualeditor': 'ext-visualeditor-ve',
  'ext-mobilefrontend': 'ext-mobilefrontend',
  'ext-echo': 'ext-echo',
  'ext-translate': 'ext-translate',
  'ext-timedmediahandler': 'ext-timedmediahandler',
  'out-osm-site': 'out-osm-site',
  'out-mantis-core': 'out-mantis-core',
  'out-freecol': 'out-freecol',
  'out-kiwix-0-index': 'out-kiwix-0-index',
  'out-mathjax': 'out-mathjax',
};

function isPrivateIp(ip: string): boolean {
  const normalized = ip.toLowerCase();
  if (normalized.startsWith('::ffff:')) {
    return isPrivateIp(normalized.slice(7));
  }
  const version = net.isIP(normalized);
  if (version === 4) {
    const parts = normalized.split('.').map(Number);
    if (parts.length !== 4 || parts.some((n) => Number.isNaN(n))) return true;
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (version === 6) {
    if (normalized === '::1' || normalized === '::') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true;
    if (normalized.startsWith('fe8') || normalized.startsWith('fe9') || normalized.startsWith('fea') || normalized.startsWith('feb')) {
      return true;
    }
    return false;
  }
  return true;
}

async function validatePublicUrl(rawUrl: string): Promise<URL> {
  if (!rawUrl || typeof rawUrl !== 'string' || rawUrl.length > 2048) {
    throw new Error('URL tidak valid.');
  }
  const withScheme = /^https?:\/\//i.test(rawUrl.trim())
    ? rawUrl.trim()
    : `https://${rawUrl.trim()}`;
  const parsed = new URL(withScheme);

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Hanya alamat http:// dan https:// yang diizinkan.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URL dengan kredensial tidak diizinkan.');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    throw new Error('Alamat jaringan internal tidak diizinkan.');
  }

  if (net.isIP(host)) {
    if (isPrivateIp(host)) {
      throw new Error('Alamat IP privat tidak diizinkan.');
    }
    return parsed;
  }

  const records = await dns.lookup(host, {all: true, verbatim: true});
  if (!records.length || records.some((r) => isPrivateIp(r.address))) {
    throw new Error('Host mengarah ke jaringan internal yang tidak diizinkan.');
  }
  return parsed;
}

async function fetchWithLimits(
  targetUrl: string,
  options: {timeoutMs?: number; maxBytes?: number; accept?: string} = {},
): Promise<{text: string; contentType: string; finalUrl: string; status: number}> {
  const timeoutMs = options.timeoutMs ?? 8000;
  const maxBytes = options.maxBytes ?? 1_200_000;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let currentUrl = targetUrl;
  try {
    for (let hops = 0; hops < 4; hops++) {
      const validated = await validatePublicUrl(currentUrl);
      const res = await fetch(validated.toString(), {
        signal: controller.signal,
        redirect: 'manual',
        headers: {
          'User-Agent': 'OrbitWikiBugis/1.0 (https://translatewiki.net)',
          Accept: options.accept || 'text/html,application/json;q=0.9,*/*;q=0.8',
        },
      });

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location) {
          throw new Error('Redirect tanpa alamat tujuan.');
        }
        currentUrl = new URL(location, validated.toString()).toString();
        continue;
      }

      const contentType = res.headers.get('content-type') || '';
      const reader = res.body?.getReader();
      if (!reader) {
        const text = await res.text();
        return {text: text.slice(0, maxBytes), contentType, finalUrl: validated.toString(), status: res.status};
      }

      const chunks: Uint8Array[] = [];
      let total = 0;
      while (true) {
        const {done, value} = await reader.read();
        if (done) break;
        if (value) {
          total += value.byteLength;
          if (total > maxBytes) {
            chunks.push(value.subarray(0, value.byteLength - (total - maxBytes)));
            await reader.cancel();
            break;
          }
          chunks.push(value);
        }
      }
      const decoder = new TextDecoder('utf-8', {fatal: false});
      const merged = Buffer.concat(chunks);
      return {
        text: decoder.decode(merged),
        contentType,
        finalUrl: validated.toString(),
        status: res.status,
      };
    }
    throw new Error('Terlalu banyak pengalihan (redirect).');
  } finally {
    clearTimeout(timer);
  }
}

const app = express();
app.use(express.json({limit: '256kb'}));

// Fixed allowlisted translatewiki.net API — untranslated MediaWiki messages
app.get('/api/tw/messages', async (req: Request, res: Response) => {
  const rawLang = String(req.query.lang || 'bug').trim().toLowerCase();
  const rawGroup = String(req.query.group || 'mediawiki').trim().toLowerCase();
  const rawFilter = String(req.query.filter || '!translated').trim();
  const limit = Math.min(Math.max(Number(req.query.limit) || 20, 1), 30);

  if (!/^[a-z]{2,3}(-[a-z0-9]{2,8})*$/.test(rawLang)) {
    res.status(400).json({ok: false, live: false, error: 'Kode bahasa tidak valid.'});
    return;
  }

  const groupKey = ALLOWED_TW_GROUPS.has(rawGroup) ? rawGroup : 'mediawiki';
  const apiGroup = GROUP_API_ALIAS[groupKey] || 'core';
  const safeFilter = ['!translated', 'translated', 'fuzzy', '!ignored'].includes(rawFilter)
    ? rawFilter
    : '!translated';

  try {
    const apiUrl = new URL('https://translatewiki.net/w/api.php');
    apiUrl.searchParams.set('action', 'query');
    apiUrl.searchParams.set('list', 'messagecollection');
    apiUrl.searchParams.set('mcgroup', apiGroup);
    apiUrl.searchParams.set('mclanguage', rawLang);
    apiUrl.searchParams.set('mcfilter', safeFilter);
    apiUrl.searchParams.set('mclimit', String(limit));
    apiUrl.searchParams.set('mcprop', 'definition|translation|tags|properties');
    apiUrl.searchParams.set('format', 'json');
    apiUrl.searchParams.set('formatversion', '2');

    const {text, status} = await fetchWithLimits(apiUrl.toString(), {
      timeoutMs: 8000,
      maxBytes: 800_000,
      accept: 'application/json',
    });

    if (status < 200 || status >= 300) {
      throw new Error(`Status translatewiki.net: ${status}`);
    }

    const json = JSON.parse(text) as {
      query?: {
        messagecollection?: Array<{
          key?: string;
          definition?: string;
          translation?: string | null;
          title?: string;
          tags?: string[];
          properties?: {status?: string};
        }>;
      };
    };

    const rawItems = json.query?.messagecollection || [];
    const messages = rawItems
      .filter((item) => item.key && item.definition)
      .map((item) => {
        const keyName = String(item.key).replace(/^MediaWiki:/i, '');
        const cleanTitle = item.title || `MediaWiki:${keyName}/${rawLang}`;
        const twUrl = `https://translatewiki.net/wiki/${encodeURIComponent(cleanTitle).replace(/%2F/g, '/')}?action=edit`;
        return {
          id: `${apiGroup}:${keyName}`,
          groupId: groupKey,
          groupLabel: apiGroup === 'core' ? 'MediaWiki Core' : apiGroup.replace(/^(ext-|out-)/, ''),
          key: keyName,
          source: String(item.definition),
          translation: item.translation ? String(item.translation) : '',
          documentation: item.tags?.includes('optional')
            ? 'Pesan opsional MediaWiki — biasanya tidak wajib diubah kecuali format berbeda.'
            : `Pesan antarmuka ${apiGroup === 'core' ? 'MediaWiki Core' : apiGroup} untuk bahasa ${rawLang}.`,
          tags: Array.isArray(item.tags) ? item.tags.slice(0, 4) : [],
          priority: apiGroup === 'core' || apiGroup.startsWith('ext-') ? 'high' : 'normal',
          translateUrl: twUrl,
          isLive: true,
        };
      });

    res.json({
      ok: true,
      live: true,
      lang: rawLang,
      group: groupKey,
      apiGroup,
      count: messages.length,
      messages,
    });
  } catch (err) {
    res.json({
      ok: false,
      live: false,
      lang: rawLang,
      group: groupKey,
      error: err instanceof Error ? err.message : 'Gagal menghubungi translatewiki.net',
      messages: [],
    });
  }
});

// Fixed allowlisted translatewiki.net API — single message translation in a reference language
app.get('/api/tw/reference', async (req: Request, res: Response) => {
  const rawLang = String(req.query.lang || 'id').trim().toLowerCase();
  const rawKey = String(req.query.key || '').trim();
  const rawGroup = String(req.query.group || 'mediawiki').trim().toLowerCase();
  const rawTitle = String(req.query.title || '').trim();

  if (!/^[a-z]{2,3}(-[a-z0-9]{2,8})*$/.test(rawLang)) {
    res.status(400).json({ok: false, found: false, error: 'Kode bahasa pembanding tidak valid.'});
    return;
  }
  if (!rawKey || rawKey.length > 180 || !/^[a-zA-Z0-9_.:/\-]+$/.test(rawKey)) {
    res.status(400).json({ok: false, found: false, error: 'Kunci pesan tidak valid.'});
    return;
  }

  // Build safe base wiki title (without trailing /<lang>)
  let baseTitle = `MediaWiki:${rawKey.replace(/^MediaWiki:/i, '')}`;
  if (rawTitle && /^[a-zA-Z0-9_.:/\-]+$/.test(rawTitle) && rawTitle.length <= 220) {
    baseTitle = rawTitle.replace(/\/[a-z]{2,3}(-[a-z0-9]{2,8})*$/i, '');
  } else if (ALLOWED_TW_GROUPS.has(rawGroup) && rawGroup === 'out-osm-site') {
    baseTitle = `Osm:${rawKey}`;
  }
  const pageTitle = `${baseTitle}/${rawLang}`;

  try {
    const apiUrl = new URL('https://translatewiki.net/w/api.php');
    apiUrl.searchParams.set('action', 'query');
    apiUrl.searchParams.set('titles', pageTitle);
    apiUrl.searchParams.set('prop', 'revisions');
    apiUrl.searchParams.set('rvprop', 'content');
    apiUrl.searchParams.set('rvslots', 'main');
    apiUrl.searchParams.set('format', 'json');
    apiUrl.searchParams.set('formatversion', '2');

    const {text, status} = await fetchWithLimits(apiUrl.toString(), {
      timeoutMs: 7000,
      maxBytes: 250_000,
      accept: 'application/json',
    });
    if (status < 200 || status >= 300) {
      throw new Error(`Status translatewiki.net: ${status}`);
    }

    const json = JSON.parse(text) as {
      query?: {
        pages?: Array<{
          missing?: boolean;
          revisions?: Array<{
            slots?: {main?: {content?: string}};
            content?: string;
          }>;
        }>;
      };
    };

    const page = json.query?.pages?.[0];
    const rev = page?.revisions?.[0];
    const content = rev?.slots?.main?.content ?? rev?.content ?? '';
    if (!page || page.missing || typeof content !== 'string' || !content.trim()) {
      res.json({ok: true, found: false, lang: rawLang, key: rawKey, translation: ''});
      return;
    }

    res.json({
      ok: true,
      found: true,
      lang: rawLang,
      key: rawKey,
      translation: content.trim().slice(0, 2000),
    });
  } catch (err) {
    res.json({
      ok: false,
      found: false,
      lang: rawLang,
      key: rawKey,
      translation: '',
      error: err instanceof Error ? err.message : 'Gagal memuat terjemahan pembanding.',
    });
  }
});

// Fixed allowlisted translatewiki.net API — group stats for target language
app.get('/api/tw/stats', async (req: Request, res: Response) => {
  const rawLang = String(req.query.lang || 'bug').trim().toLowerCase();
  const rawGroup = String(req.query.group || 'mediawiki').trim().toLowerCase();

  if (!/^[a-z]{2,3}(-[a-z0-9]{2,8})*$/.test(rawLang)) {
    res.status(400).json({ok: false, live: false, error: 'Kode bahasa tidak valid.'});
    return;
  }

  const groupKey = ALLOWED_TW_GROUPS.has(rawGroup) ? rawGroup : 'mediawiki';
  const apiGroup = GROUP_API_ALIAS[groupKey] || 'core';

  try {
    const apiUrl = new URL('https://translatewiki.net/w/api.php');
    apiUrl.searchParams.set('action', 'query');
    apiUrl.searchParams.set('meta', 'messagegroupstats');
    apiUrl.searchParams.set('mgsgroup', apiGroup);
    apiUrl.searchParams.set('format', 'json');
    apiUrl.searchParams.set('formatversion', '2');

    const {text, status} = await fetchWithLimits(apiUrl.toString(), {
      timeoutMs: 8000,
      maxBytes: 1_000_000,
      accept: 'application/json',
    });
    if (status < 200 || status >= 300) {
      throw new Error(`Status translatewiki.net: ${status}`);
    }

    const json = JSON.parse(text) as {
      query?: {
        messagegroupstats?: Array<{
          code?: string;
          total?: number;
          translated?: number;
          fuzzy?: number;
          proofread?: number;
        }>;
      };
    };

    const row = (json.query?.messagegroupstats || []).find((entry) => entry.code === rawLang);
    if (!row || typeof row.total !== 'number') {
      throw new Error('Statistik bahasa tidak ditemukan untuk grup ini.');
    }
    const total = Math.max(0, row.total || 0);
    const translated = Math.max(0, row.translated || 0);
    const fuzzy = Math.max(0, row.fuzzy || 0);
    const proofread = Math.max(0, row.proofread || 0);
    const remaining = Math.max(0, total - translated);
    const percent = total > 0 ? Math.round((translated / total) * 1000) / 10 : 0;

    res.json({
      ok: true,
      live: true,
      lang: rawLang,
      group: groupKey,
      stats: {total, translated, fuzzy, proofread, remaining, percent},
    });
  } catch (err) {
    res.json({
      ok: false,
      live: false,
      lang: rawLang,
      group: groupKey,
      error: err instanceof Error ? err.message : 'Gagal memuat statistik live.',
    });
  }
});

// Reliable offline beacon endpoint — forwards authenticated DELETE to Firestore REST API
// using the user's own Firebase ID token so firestore.rules ownership checks remain enforced.
let firebaseProjectId = '';
let firebaseDbId = '(default)';
try {
  const rawCfg = fs.readFileSync(path.join(__dirname, 'firebase-applet-config.json'), 'utf8');
  const parsedCfg = JSON.parse(rawCfg) as {projectId?: string; firestoreDatabaseId?: string};
  if (typeof parsedCfg.projectId === 'string') firebaseProjectId = parsedCfg.projectId.trim();
  if (typeof parsedCfg.firestoreDatabaseId === 'string' && parsedCfg.firestoreDatabaseId.trim()) {
    firebaseDbId = parsedCfg.firestoreDatabaseId.trim();
  }
} catch {
  // Missing config handled safely below
}

const SAFE_UID_RE = /^[a-zA-Z0-9_\-]{1,128}$/;
const SAFE_JWT_RE = /^[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+\.[A-Za-z0-9\-_]+$/;

app.post('/api/presence/offline', async (req: Request, res: Response) => {
  if (!firebaseProjectId) {
    res.status(503).json({ok: false, error: 'Konfigurasi database belum tersedia.'});
    return;
  }
  const body = (req.body && typeof req.body === 'object' ? req.body : {}) as {
    uid?: unknown;
    idToken?: unknown;
  };
  const uid = typeof body.uid === 'string' ? body.uid.trim() : '';
  const idToken = typeof body.idToken === 'string' ? body.idToken.trim() : '';

  if (!SAFE_UID_RE.test(uid) || idToken.length > 4096 || !SAFE_JWT_RE.test(idToken)) {
    res.status(400).json({ok: false, error: 'Permintaan tidak valid.'});
    return;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const docBase =
      `projects/${encodeURIComponent(firebaseProjectId)}` +
      `/databases/${encodeURIComponent(firebaseDbId)}` +
      `/documents`;
    const authHeader = {Authorization: `Bearer ${idToken}`};

    const deletePresenceUrl = `https://firestore.googleapis.com/v1/${docBase}/presence/${encodeURIComponent(uid)}`;
    const commitUserUrl = `https://firestore.googleapis.com/v1/${docBase}:commit`;
    const userDocName =
      `projects/${firebaseProjectId}/databases/${firebaseDbId}/documents/users/${uid}`;

    const [delRes, userRes] = await Promise.allSettled([
      fetch(deletePresenceUrl, {
        method: 'DELETE',
        headers: authHeader,
        signal: controller.signal,
      }),
      fetch(commitUserUrl, {
        method: 'POST',
        headers: {
          ...authHeader,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          writes: [
            {
              update: {
                name: userDocName,
                fields: {
                  isOnline: {booleanValue: false},
                },
              },
              updateMask: {fieldPaths: ['isOnline']},
              updateTransforms: [
                {fieldPath: 'lastSeenAt', setToServerValue: 'REQUEST_TIME'},
                {fieldPath: 'updatedAt', setToServerValue: 'REQUEST_TIME'},
              ],
              currentDocument: {exists: true},
            },
          ],
        }),
        signal: controller.signal,
      }),
    ]);

    const delOk = delRes.status === 'fulfilled' && (delRes.value.ok || delRes.value.status === 404);
    const userOk = userRes.status === 'fulfilled' && userRes.value.ok;
    if (delOk || userOk) {
      res.status(200).json({ok: true, presenceDeleted: delOk, userMarkedOffline: userOk});
      return;
    }
    res.status(403).json({ok: false});
  } catch {
    res.status(502).json({ok: false});
  } finally {
    clearTimeout(timer);
  }
});

async function startServer() {
  if (!isProduction) {
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`OrbitWiki Bugis server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
