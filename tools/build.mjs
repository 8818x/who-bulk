import { spawnSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const sourceRoot = path.join(root, 'sources');
const imageRoot = path.join(root, 'images');
const manifestPath = path.join(root, 'manifest.json');
const ffmpeg = process.env.FFMPEG || 'ffmpeg';
const exts = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif']);
const budget = 90 * 1024 * 1024;

function checkFfmpeg() {
  const probe = spawnSync(ffmpeg, ['-version'], { encoding: 'utf8' });
  if (probe.error || probe.status !== 0) {
    throw new Error(`ffmpeg not available. Install it or set FFMPEG=<path>. ${probe.error?.message || ''}`);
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

function convert(input, output, width) {
  const result = spawnSync(ffmpeg, [
    '-y', '-loglevel', 'error', '-i', input,
    '-vf', `scale=${width}:-2`,
    '-c:v', 'libwebp', '-quality', '82', '-an', output,
  ], { encoding: 'utf8' });
  if (result.status !== 0) {
    throw new Error(`Failed to convert ${input}: ${result.stderr?.trim() || result.error?.message || result.status}`);
  }
}

/** Drop WebP files left behind by renamed or removed sources. */
function prune(base, keep) {
  const stale = [];
  const walk = (dir) => {
    let entries;
    try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith('.webp') && !keep.has(full)) stale.push(full);
    }
  };
  walk(path.join(imageRoot, base));
  for (const file of stale) {
    rmSync(file, { force: true });
    console.log(`- removed stale ${path.relative(root, file)}`);
  }
}

function main() {
  checkFfmpeg();
  const rows = collect();
  const items = [];
  const written = new Map();
  for (const row of rows) {
    const id = `${row.base}/${row.stem}`;
    const fullRel = `images/${row.base}/${row.stem}.webp`;
    const thumbRel = `images/${row.base}/thumbs/${row.stem}.webp`;
    const fullOut = path.join(imageRoot, row.base, `${row.stem}.webp`);
    const thumbOut = path.join(imageRoot, row.base, 'thumbs', `${row.stem}.webp`);
    mkdirSync(path.dirname(fullOut), { recursive: true });
    mkdirSync(path.dirname(thumbOut), { recursive: true });
    convert(row.input, fullOut, 1400);
    convert(row.input, thumbOut, 480);
    if (!written.has(row.base)) written.set(row.base, new Set());
    written.get(row.base).add(fullOut);
    written.get(row.base).add(thumbOut);
    const title = row.stem.charAt(0).toUpperCase() + row.stem.slice(1);
    items.push({ id, file: fullRel, thumb: thumbRel, title, tags: [row.base], ...(row.isBase ? { base: true } : {}) });
    console.log(`✓ ${id}${row.isBase ? ' (base)' : ''}`);
  }
  for (const [base, keep] of written) prune(base, keep);
  writeFileSync(manifestPath, `${JSON.stringify({ items }, null, 2)}\n`, 'utf8');

  let total = 0;
  for (const item of items) {
    total += statSync(path.join(root, item.file)).size;
    total += statSync(path.join(root, item.thumb)).size;
  }
  const mb = (total / 1024 / 1024).toFixed(1);
  console.log(`Wrote ${items.length} entries to manifest.json (${mb} MB of WebP)`);
  if (total > budget) console.warn(`WARNING: images/ is ${mb} MB, above the ${budget / 1024 / 1024} MB soft budget.`);
}

try { main(); } catch (error) { console.error(error.message); process.exitCode = 1; }
