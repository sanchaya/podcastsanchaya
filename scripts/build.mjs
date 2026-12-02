// Nightly build: finds Kannada podcasts (Apple Podcasts search + feeds.json) and India's top podcasts (Apple chart),
// fetches every RSS feed, and writes data/podcasts.json, data/latest.json and data/ep/<id>.json for the page.
// Feeds that fail or have no https audio are left out, which is the link check.
import { createHash } from 'node:crypto';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { parseFeed, https, isKannada, clean } from '../podcasts.js';

const UA = { 'User-Agent': 'podcastsanchaya-build (+https://podcast.sanchaya.net)' };

export async function get(url, type = 'text', ms = 20000) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms);
  try {
    const r = await fetch(url, { signal: ac.signal, headers: UA });
    if (!r.ok) throw new Error(`${r.status} ${url}`);
    const len = +r.headers.get('content-length');
    if (len > 15e6) throw new Error(`too big ${url}`);
    return await r[type]();
  } finally { clearTimeout(t); }
}

export const idOf = feed => createHash('sha1').update(feed).digest('hex').slice(0, 12);

// Kannada candidates from Apple's search, with genre; Apple returns at most 200 per term.
async function search() {
  const found = [];
  for (const term of ['kannada', 'ಕನ್ನಡ', 'karnataka']) {
    try {
      const j = await get(`https://itunes.apple.com/search?media=podcast&country=IN&limit=200&term=${encodeURIComponent(term)}`, 'json');
      found.push(...j.results.map(r => ({ feed: r.feedUrl, genre: r.primaryGenreName })));
    } catch (e) { console.log('search failed', term, e.message); }
  }
  return found;
}

// India's top 100 on Apple Podcasts; the chart has no feed URLs, so look them up.
async function chart() {
  try {
    // The newer chart API often answers GitHub runners with a 504, so fall back to the older iTunes chart feed.
    const ids = await get('https://rss.applemarketingtools.com/api/v2/in/podcasts/top/100/podcasts.json', 'json', 60000).then(j => j.feed.results.map(r => r.id))
      .catch(() => get('https://itunes.apple.com/in/rss/toppodcasts/limit=100/json', 'json', 60000).then(j => j.feed.entry.map(e => e.id.attributes['im:id'])));
    const out = [];
    for (let i = 0; i < ids.length; i += 50) {
      const j = await get(`https://itunes.apple.com/lookup?entity=podcast&id=${ids.slice(i, i + 50).join(',')}`, 'json', 60000);
      out.push(...j.results.map(r => ({ feed: r.feedUrl, genre: r.primaryGenreName, india: true })));
    }
    return out;
  } catch (e) { console.log('chart failed', e.message, e.cause?.message || ''); return []; }
}

async function build() {
  const own = JSON.parse(await readFile('feeds.json', 'utf8'));
  const all = new Map();
  for (const c of [...own, ...await search(), ...await chart()]) {
    const feed = https(c.feed || '');
    if (feed) all.set(feed, { ...all.get(feed), ...c, feed, india: all.get(feed)?.india || c.india });
  }
  console.log(`${all.size} candidate feeds`);

  const podcasts = [], eps = {};
  const list = [...all.values()];
  for (let i = 0; i < list.length; i += 10) { // 10 feeds at a time
    await Promise.all(list.slice(i, i + 10).map(async c => {
      try {
        const p = parseFeed(await get(c.feed));
        if (!p.title || !p.episodes.length) return;
        const kannada = c.kannada ?? isKannada(p);
        if (!kannada && !c.india) return; // Apple's search also returns unrelated shows
        const id = idOf(c.feed);
        eps[id] = { id, title: p.title, image: p.image, episodes: p.episodes };
        podcasts.push({ id, title: p.title, author: p.author, description: p.description, image: p.image, link: p.link,
          genre: clean(c.genre || '', 40), kannada, india: !!c.india || kannada, updated: p.episodes[0].date, count: p.episodes.length, feed: c.feed });
      } catch (e) { console.log('skip', c.feed, e.message); }
    }));
  }

  const before = JSON.parse(await readFile('data/podcasts.json', 'utf8').catch(() => '[]')).length;
  console.log(`${podcasts.length} podcasts (was ${before})`);
  if (podcasts.length < before / 2) { console.log('Too many failures; keeping the old data'); process.exit(0); }

  podcasts.sort((a, b) => b.updated.localeCompare(a.updated));
  const latest = podcasts.filter(p => p.kannada)
    .flatMap(p => eps[p.id].episodes.slice(0, 5).map(e => ({ ...e, id: p.id, podcast: p.title, image: p.image })))
    .sort((a, b) => b.date.localeCompare(a.date)).slice(0, 80);
  await rm('data/ep', { recursive: true, force: true });
  await mkdir('data/ep', { recursive: true });
  await Promise.all(Object.values(eps).map(e => writeFile(`data/ep/${e.id}.json`, JSON.stringify(e))));
  await writeFile('data/podcasts.json', JSON.stringify(podcasts, null, 1) + '\n');
  await writeFile('data/latest.json', JSON.stringify(latest, null, 1) + '\n');
}

if (import.meta.url === `file://${process.argv[1]}`) await build();
