const gallery = document.querySelector('#gallery');
const filters = document.querySelector('#filters');
const dialog = document.querySelector('#lightbox');
const viewerSource = document.querySelector('#viewer-source');
const viewerImage = document.querySelector('#viewer-image');
const viewerCaption = document.querySelector('#viewer-caption');

let items = [];
let visible = [];
let current = -1;
let imageBase = '';

const pad = (n) => String(n).padStart(2, '0');
const label = (tag) => tag.charAt(0).toUpperCase() + tag.slice(1);
/** Absolute CDN origin when site.json sets imageBase; otherwise the paths stay local. */
const asset = (path) => (imageBase ? `${imageBase.replace(/\/+$/, '')}/${path}` : path);

/** AVIF first (smaller), WebP as the <img> fallback, with the thumb's intrinsic size reserved. */
function picture(paths, width, height, eager = false) {
  const wrapper = document.createElement('picture');
  const source = document.createElement('source');
  source.type = 'image/avif';
  source.srcset = asset(paths[1]);
  const image = document.createElement('img');
  image.src = asset(paths[0]);
  image.width = width;
  image.height = height;
  image.decoding = 'async';
  if (eager) image.fetchPriority = 'high';
  else image.loading = 'lazy';
  wrapper.append(source, image);
  return wrapper;
}

async function load() {
  const [manifestResponse, siteResponse] = await Promise.all([
    fetch('./manifest.json'),
    fetch('./site.json').catch(() => null),
  ]);
  if (!manifestResponse.ok) throw new Error('Cannot load manifest.json');
  if (siteResponse?.ok) {
    const site = await siteResponse.json().catch(() => ({}));
    imageBase = typeof site.imageBase === 'string' ? site.imageBase.trim() : '';
  }
  const manifest = await manifestResponse.json();
  items = manifest.items ?? [];
  renderFilters();
  applyFilter('all');
  await syncFromHash();
}

function renderFilters() {
  const tags = [...new Set(items.flatMap((item) => item.tags))].sort();
  const all = filterButton('all', 'All', items.length);
  filters.replaceChildren(all, ...tags.map((tag) => filterButton(
    tag,
    label(tag),
    items.filter((item) => item.tags.includes(tag)).length,
  )));
}

function filterButton(value, text, count) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'filter';
  button.textContent = `${text} ${count}`;
  button.dataset.tag = value;
  button.addEventListener('click', () => {
    location.hash = '';
    applyFilter(value);
  });
  return button;
}

function applyFilter(tag) {
  visible = tag === 'all' ? [...items] : items.filter((item) => item.tags.includes(tag));
  for (const button of filters.children) {
    button.setAttribute('aria-pressed', String(button.dataset.tag === tag));
  }
  renderGallery();
}

function renderGallery() {
  if (!visible.length) {
    const empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = 'No images yet.';
    gallery.replaceChildren(empty);
    return;
  }
  const cards = visible.map((item, index) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'card';
    card.setAttribute('aria-label', `Open ${item.id}`);
    if (item.base) card.dataset.base = 'true';

    const photo = document.createElement('span');
    photo.className = 'puppet-photo';
    const art = picture(item.thumb, 480, Math.round(480 * item.h / item.w), index < 4);
    art.querySelector('img').alt = item.title || item.id;
    photo.append(art);
    card.append(photo);

    if (item.base) {
      const badge = document.createElement('span');
      badge.className = 'base-badge';
      badge.textContent = 'base';
      card.append(badge);
    }

    card.addEventListener('click', () => open(index));
    return card;
  });
  gallery.replaceChildren(...cards);
}

function open(index) {
  current = index;
  showCurrent();
  if (!dialog.open) dialog.showModal();
  const id = visible[current]?.id ?? '';
  if (location.hash !== `#/${id}`) location.hash = `/${id}`;
}

function showCurrent() {
  const item = visible[current];
  if (!item) return;
  viewerSource.srcset = asset(item.full[1]);
  viewerImage.src = asset(item.full[0]);
  viewerImage.width = item.w;
  viewerImage.height = item.h;
  viewerImage.alt = item.title || item.id;
  viewerCaption.textContent = `${pad(current + 1)} / ${pad(visible.length)} · ${item.title || item.id}`;
}

function close() {
  if (dialog.open) dialog.close();
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  current = -1;
}

function step(delta) {
  if (!visible.length) return;
  current = (current + delta + visible.length) % visible.length;
  showCurrent();
  const id = visible[current].id;
  if (location.hash !== `#/${id}`) history.replaceState(null, '', `${location.pathname}${location.search}#/${id}`);
}

async function syncFromHash() {
  const id = decodeURIComponent(location.hash.replace(/^#\/?/, ''));
  if (!id) {
    if (dialog.open) close();
    return;
  }
  const index = visible.findIndex((item) => item.id === id);
  if (index >= 0) open(index);
}

document.querySelector('#close').addEventListener('click', close);
document.querySelector('#prev').addEventListener('click', () => step(-1));
document.querySelector('#next').addEventListener('click', () => step(1));
dialog.addEventListener('click', (event) => {
  if (event.target === dialog) close();
});
dialog.addEventListener('close', () => {
  if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  current = -1;
});
window.addEventListener('hashchange', syncFromHash);
window.addEventListener('keydown', (event) => {
  if (!dialog.open) return;
  if (event.key === 'Escape') { event.preventDefault(); close(); }
  if (event.key === 'ArrowLeft') { event.preventDefault(); step(-1); }
  if (event.key === 'ArrowRight') { event.preventDefault(); step(1); }
});

load().catch((error) => {
  const empty = document.createElement('p');
  empty.className = 'empty';
  empty.textContent = error.message;
  gallery.replaceChildren(empty);
});
