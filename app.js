import { matches } from './podcasts.js';

const $ = id => document.getElementById(id);
const audio = $('audio');
const getJSON = url => fetch(url).then(r => (r.ok ? r.json() : Promise.reject(new Error(url))));

// Built nightly by scripts/build.mjs from the podcasts' own RSS feeds.
const podcasts = getJSON('data/podcasts.json');
let latest;

let tab = 'kannada', items = [], show = null, current = null;

const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode: just not saved */ } },
};
const isFav = p => store.get('pod-favs', []).some(f => f.id === p.id);

async function load() {
  show = null;
  $('show').hidden = true;
  $('status').textContent = 'ಲೋಡ್ ಆಗುತ್ತಿದೆ… loading';
  $('list').innerHTML = '';
  try {
    if (tab === 'favs') items = store.get('pod-favs', []);
    else if (tab === 'latest') items = await (latest ||= getJSON('data/latest.json'));
    else items = (await podcasts).filter(p => p[tab]);
    render();
  } catch {
    if (tab === 'latest') latest = null;
    $('status').textContent = 'Could not load the podcast list. Check your connection and try again.';
  }
}

function render() {
  const q = $('filter').value.trim();
  const shown = items.filter(p => matches(p, q));
  const episodes = show || tab === 'latest';
  $('status').textContent = tab === 'favs' && !items.length && !show
    ? 'No favourites yet. Tap ♥ on any podcast to save it here.'
    : episodes ? `${shown.length} ಸಂಚಿಕೆಗಳು · ${shown.length} episodes` : `${shown.length} ಪಾಡ್‌ಕಾಸ್ಟ್‌ಗಳು · ${shown.length} podcasts`;
  $('list').replaceChildren(...shown.map(episodes ? episodeItem : podcastItem));
}

function card(img, title, sub, onOpen, label) {
  const li = document.createElement('li');
  li.className = 'st';
  li.tabIndex = 0;
  li.setAttribute('role', 'button');
  li.setAttribute('aria-label', label);
  const im = document.createElement('img');
  im.alt = ''; im.loading = 'lazy';
  if (img?.startsWith('https://')) im.src = img;
  im.onerror = () => im.removeAttribute('src');
  const meta = document.createElement('div');
  meta.className = 'meta';
  const b = document.createElement('b'); b.textContent = title;
  const sp = document.createElement('span'); sp.textContent = sub;
  meta.append(b, sp);
  li.append(im, meta);
  li.onclick = onOpen;
  li.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(); } };
  return li;
}

function podcastItem(p) {
  const li = card(p.image, p.title, [p.author, p.genre, p.updated].filter(Boolean).join(' · '), () => open(p), `Open ${p.title}`);
  const fav = document.createElement('button');
  fav.className = 'fav' + (isFav(p) ? ' on' : '');
  fav.textContent = '♥';
  fav.setAttribute('aria-label', 'Toggle favourite');
  fav.onclick = e => { e.stopPropagation(); toggleFav(p); fav.classList.toggle('on', isFav(p)); };
  li.append(fav);
  return li;
}

function episodeItem(e) {
  const done = store.get('pod-pos', {})[e.audio];
  const sub = [e.podcast, e.date, e.duration, done && 'ಅರ್ಧ ಕೇಳಿದೆ · in progress'].filter(Boolean).join(' · ');
  const li = card(e.image || show?.image, e.title, sub, () => play(e), `Play ${e.title}`);
  li.dataset.audio = e.audio;
  li.classList.toggle('playing', current?.audio === e.audio);
  return li;
}

function toggleFav(p) {
  const f = store.get('pod-favs', []);
  const i = f.findIndex(x => x.id === p.id);
  const { id, title, author, image, genre, updated, description } = p;
  i >= 0 ? f.splice(i, 1) : f.push({ id, title, author, image, genre, updated, description });
  store.set('pod-favs', f);
  if (tab === 'favs' && !show) { items = f; render(); }
}

async function open(p) {
  $('status').textContent = 'ಲೋಡ್ ಆಗುತ್ತಿದೆ… loading episodes';
  try {
    const d = await getJSON(`data/ep/${encodeURIComponent(p.id)}.json`);
    show = p;
    items = d.episodes.map(e => ({ ...e, image: d.image, podcast: d.title }));
    $('show').hidden = false;
    setImg($('sImg'), p.image);
    $('sTitle').textContent = p.title;
    $('sAuthor').textContent = [p.author, p.genre].filter(Boolean).join(' · ');
    $('sDesc').textContent = p.description || '';
    $('filter').value = '';
    render();
    $('show').scrollIntoView({ behavior: 'smooth', block: 'start' });
  } catch {
    $('status').textContent = 'This podcast is not available right now. It may have been removed from the list.';
  }
}

// Remembers where you stopped in each episode, so it resumes there.
function savePos() {
  if (!current || !audio.duration) return;
  const pos = store.get('pod-pos', {});
  if (audio.currentTime > 30 && audio.duration - audio.currentTime > 60) pos[current.audio] = Math.floor(audio.currentTime);
  else delete pos[current.audio];
  store.set('pod-pos', pos);
}

const setImg = (el, src) => (src?.startsWith('https://') ? (el.src = src) : el.removeAttribute('src'));

function play(e) {
  savePos();
  current = e;
  $('player').hidden = false;
  $('pName').textContent = e.title;
  $('pInfo').textContent = 'ಸಂಪರ್ಕಿಸುತ್ತಿದೆ… connecting';
  setImg($('pLogo'), e.image);
  audio.src = e.audio;
  audio.playbackRate = +$('pRate').value;
  const at = store.get('pod-pos', {})[e.audio];
  if (at) audio.currentTime = at;
  audio.play().catch(() => {});
  document.querySelectorAll('.st[data-audio]').forEach(el => el.classList.toggle('playing', el.dataset.audio === e.audio));
  if ('mediaSession' in navigator) navigator.mediaSession.metadata = new MediaMetadata({ title: e.title, artist: e.podcast || '', artwork: e.image ? [{ src: e.image }] : [] });
}

const time = s => { s = Math.floor(s || 0); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return `${h ? h + ':' : ''}${String(m).padStart(h ? 2 : 1, '0')}:${String(s % 60).padStart(2, '0')}`; };
let lastSave = 0;
audio.ontimeupdate = () => {
  $('pSeek').max = Math.floor(audio.duration || 0);
  $('pSeek').value = Math.floor(audio.currentTime);
  $('pInfo').textContent = `${current.podcast || ''} · ${time(audio.currentTime)} / ${time(audio.duration)}`;
  if (Date.now() - lastSave > 5000) { lastSave = Date.now(); savePos(); }
};
audio.onplay = () => { $('pToggle').textContent = '❚❚'; };
audio.onpause = () => { $('pToggle').textContent = '▶'; savePos(); };
audio.onended = () => { savePos(); $('pToggle').textContent = '▶'; };
audio.onerror = () => { if (audio.getAttribute('src')) $('pInfo').textContent = 'ಈ ಸಂಚಿಕೆ ಈಗ ಲಭ್ಯವಿಲ್ಲ · This episode is unavailable right now.'; };
$('pToggle').onclick = () => (audio.paused ? audio.play().catch(() => {}) : audio.pause());
$('pBack').onclick = () => { audio.currentTime = Math.max(0, audio.currentTime - 15); };
$('pFwd').onclick = () => { audio.currentTime += 30; };
$('pSeek').oninput = () => { audio.currentTime = +$('pSeek').value; };
$('pRate').onchange = () => { audio.playbackRate = +$('pRate').value; };
window.addEventListener('pagehide', savePos);

$('back').onclick = load;
document.querySelectorAll('nav.tabs button').forEach(btn => btn.onclick = () => {
  document.querySelectorAll('nav.tabs button').forEach(b => b.classList.toggle('active', b === btn));
  tab = btn.dataset.tab;
  load();
});
$('filter').oninput = render;

load();

if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
