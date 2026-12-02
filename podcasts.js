// Shared by the page and the build scripts: RSS parsing and the Kannada test.

// Feed text is untrusted: everything comes out as plain text (no tags), and the page only ever shows it with textContent.
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export function clean(s = '', max = 300) {
  const t = s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e) => e[0] === '#'
      ? String.fromCodePoint(parseInt(e[1].toLowerCase() === 'x' ? e.slice(2) : e.slice(1), e[1].toLowerCase() === 'x' ? 16 : 10) || 32)
      : ENT[e.toLowerCase()] ?? m)
    .replace(/[<>\u0000-\u0008\u000b-\u001f]/g, '')
    .replace(/\s+/g, ' ').trim();
  return t.length > max ? t.slice(0, max - 1).trimEnd() + '…' : t;
}

const tag = (xml, name) => new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i').exec(xml)?.[1] ?? '';
const attr = (xml, name, a) => new RegExp(`<${name}\\b[^>]*\\b${a}\\s*=\\s*["']([^"']+)["']`, 'i').exec(xml)?.[1] ?? '';

// Returns the URL only if it is a plain https link, else ''.
export function https(u) {
  try {
    const url = new URL(clean(u, 1000));
    return url.protocol === 'https:' && !url.username && !url.password && url.href.length <= 1000 ? url.href : '';
  } catch { return ''; }
}

const isoDate = s => { const d = new Date(clean(s)); return isNaN(d) ? '' : d.toISOString().slice(0, 10); };

export function parseFeed(xml, maxEpisodes = 50) {
  const head = xml.split(/<item[\s>]/i)[0];
  const episodes = [...xml.matchAll(/<item[\s>][\s\S]*?<\/item>/gi)].map(([it]) => ({
    title: clean(tag(it, 'title'), 200),
    date: isoDate(tag(it, 'pubDate')),
    audio: https(attr(it, 'enclosure', 'url')),
    duration: clean(tag(it, 'itunes:duration'), 12),
  })).filter(e => e.audio && e.title) // only episodes a browser on an https page can play
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, maxEpisodes);
  return {
    title: clean(tag(head, 'title'), 120),
    author: clean(tag(head, 'itunes:author'), 120),
    description: clean(tag(head, 'itunes:summary') || tag(head, 'description')),
    language: clean(tag(head, 'language'), 10).toLowerCase(),
    image: https(attr(head, 'itunes:image', 'href') || tag(tag(head, 'image'), 'url')),
    link: https(tag(head, 'link')),
    episodes,
  };
}

export const isKannada = p => /^kn\b/.test(p.language || '') || /[ಀ-೿]/.test(`${p.title} ${p.author}`) || /kannada/i.test(`${p.title} ${p.author}`);

export const matches = (p, q) => !q || `${p.title} ${p.author} ${p.genre || ''} ${p.podcast || ''}`.toLowerCase().includes(q.toLowerCase());
