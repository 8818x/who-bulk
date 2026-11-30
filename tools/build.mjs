import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceRoot = path.join(root, 'sources');
const imageRoot = path.join(root, 'images');
const manifestPath = path.join(root, 'manifest.json');
const indexPath = path.join(root, 'index.html');
const sitePath = path.join(root, 'site.json');
const ffmpeg = process.env.FFMPEG || 'ffmpeg';
const ffprobe = process.env.FFPROBE || 'ffprobe';
const exts = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);
const budget = 90 * 1024 * 1024;
const PRELOADS = 4;

// AVIF is ~35% smaller than WebP at the same size; WebP stays as the fallback for older browsers.
const formats = [
  { ext: 'webp', codec: ['-c:v', 'libwebp', '-quality', '82'] },
  { ext: 'avif', codec: ['-c:v', 'libsvtav1', '-crf', '32', '-still-picture', '1', '-f', 'avif'] },
];
const sizes = [
  { key: 'full', width: 1400 },
  { key: 'thumb', width: 480 },
];

function checkTools() {
  for (const tool of [ffmpeg, ffprobe]) {
    const probe = spawnSync(tool, ['-version'], { encoding: 'utf8' });
    if (probe.error || probe.status !== 0) {
      throw new Error(`${tool} not available. Install it or set FFMPEG=/FFPROBE=<path>. ${probe.error?.message || ''}`);
    }
  }
}

function collect() {
  if (!existsDir(sourceRoot)) return [];
  const rows = [];
  // base.txt at the repo root names the portrait every edit descends from ("sakon/03").
  let repoBase = '';
  try { repoBase = readFileSync(path.join(root, 'base.txt'), 'utf8').trim(); } catch { /* optional */ }
  for (const base of readdirSync(sourceRoot, { withFileTypes: true })) {
    if (!base.isDirectory()) continue;
    const dir = path.join(sourceRoot, base.name);
    let baseStem = repoBase.startsWith(`${base.name}/`) ? repoBase.slice(base.name.length + 1) : '';
    if (!baseStem) {
      try { baseStem = readFileSync(path.join(dir, '.base'), 'utf8').trim(); } catch { /* no marker */ }
    }
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isFile() || !exts.has(path.extname(entry.name).toLowerCase())) continue;
      const stem = path.basename(entry.name, path.extname(entry.name));
      rows.push({
        base: base.name,
        stem,
        input: path.join(dir, entry.name),
        isBase: baseStem !== '' && stem === baseStem,
      });
    }
  }
  rows.sort((a, b) => a.base.localeCompare(b.base, undefined, { numeric: true })
    || Number(b.isBase) - Number(a.isBase)
    || a.stem.localeCompare(b.stem, undefined, { numeric: true }));
  return rows;
}

function existsDir(dir) {
  try { return statSync(dir).isDirectory(); } catch { return false; }
}

function convert(input, output, width, format) {
  const result = spawnSync(ffmpeg, [
    '-y', '-loglevel', 'error', '-i', input,
    '-vf', `scale=${width}:-2`,
    ...format.codec, '-an', output,
  ], { encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(`Failed to convert ${input} to ${path.basename(output)}: ${result.stderr?.trim() || result.error?.message || result.status}`);
  }
}

/** Intrinsic size of the full-size WebP, so the page can reserve space before pixels arrive. */
function probe(file) {
  const result = spawnSync(ffprobe, [
    '-v', 'error', '-select_streams', 'v:0',
    '-show_entries', 'stream=width,height', '-of', 'csv=p=0', file,
  ], { encoding: 'utf8' });
  const [w, h] = (result.stdout || '').trim().split(',').map(Number);
  if (!w || !h) throw new Error(`Cannot read dimensions of ${file}`);
  return { w, h };
}

/** Drop WebP/AVIF files left behind by renamed or removed sources. */
function prune(base, keep) {
  const stale = [];
  const walk = (dir) => {
    const entries = (() => { try { return readdirSync(dir, { withFileTypes: true }); } catch { return []; } })();
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (/\.(webp|avif)$/.test(entry.name) && !keep.has(full)) stale.push(full);
    }
  };
  walk(path.join(imageRoot, base));
  for (const file of stale) {
    rmSync(file, { force: true });
    console.log(`- removed stale ${path.relative(root, file)}`);
  }
}

/** Point the first screen's thumbnails at <link rel="preload"> so they start before app.js runs. */
function injectPreloads(items) {
  let html;
  try { html = readFileSync(indexPath, 'utf8'); } catch { return; }
  const open = '<!-- preload:start -->';
  const close = '<!-- preload:end -->';
  const start = html.indexOf(open);
  const end = html.indexOf(close);
  if (start < 0 || end < start) { console.warn('index.html has no preload markers; skipping.'); return; }
  let base = '';
  try { base = (JSON.parse(readFileSync(sitePath, 'utf8')).imageBase || '').trim().replace(/\/+$/, ''); } catch { /* optional */ }
  const url = (rel) => (base ? `${base}/${rel}` : rel);
  const links = items.slice(0, PRELOADS)
    .map((item) => `  <link rel="preload" as="image" type="image/avif" href="${url(item.thumb[1])}" fetchpriority="high">`)
    .join('\n');
  const next = `${html.slice(0, start + open.length)}\n${links}\n  ${html.slice(end)}`;
  if (next !== html) writeFileSync(indexPath, next, 'utf8');
  console.log(`Preloaded ${Math.min(PRELOADS, items.length)} thumbnails in index.html`);
}

function main() {
  checkTools();
  // sources/ is gitignored, so a fresh clone has derivatives but no inputs. Without this guard
  // the build would happily write an empty manifest over the committed one and prunes nothing
  // back — a destructive no-op that looks like success.
  if (!existsDir(sourceRoot)) {
    throw new Error('sources/ is missing. It is gitignored and never published; restore it before building, or the committed manifest would be erased.');
  }
  const rows = collect();
  if (!rows.length) {
    throw new Error('sources/ contains no images. Refusing to write an empty manifest.');
  }
  const items = [];
  const written = new Map();
  for (const row of rows) {
    const id = `${row.base}/${row.stem}`;
    const dir = path.join(imageRoot, row.base);
    mkdirSync(path.join(dir, 'thumbs'), { recursive: true });
    const outputs = {};
    for (const size of sizes) {
      const outDir = size.key === 'full' ? dir : path.join(dir, 'thumbs');
      outputs[size.key] = formats.map((format) => {
        const out = path.join(outDir, `${row.stem}.${format.ext}`);
        convert(row.input, out, size.width, format);
        if (!written.has(row.base)) written.set(row.base, new Set());
        written.get(row.base).add(out);
        return path.relative(root, out).split(path.sep).join('/');
      });
    }
    const { w, h } = probe(path.join(root, outputs.full[1]));
    const title = row.stem.charAt(0).toUpperCase() + row.stem.slice(1);
    items.push({ id, w, h, title, tags: [row.base], thumb: outputs.thumb, full: outputs.full, ...(row.isBase ? { base: true } : {}) });
    console.log(`✓ ${id} ${w}×${h}${row.isBase ? ' (base)' : ''}`);
  }
  for (const [base, keep] of written) prune(base, keep);
  writeFileSync(manifestPath, `${JSON.stringify({ items }, null, 2)}\n`, 'utf8');
  injectPreloads(items);

  let total = 0;
  for (const item of items) {
    for (const rel of [...item.full, ...item.thumb]) total += statSync(path.join(root, rel)).size;
  }
  const mb = (total / 1024 / 1024).toFixed(1);
  console.log(`Wrote ${items.length} entries to manifest.json (${mb} MB of AVIF+WebP)`);
  if (total > budget) console.warn(`WARNING: images/ is ${mb} MB, above the ${budget / 1024 / 1024} MB soft budget.`);
}

try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
