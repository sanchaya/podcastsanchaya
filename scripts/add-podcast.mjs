// Handles an "Add a podcast" issue: validates the form, fetches the RSS feed, and adds it to feeds.json.
// The issue body is untrusted input, read from the ISSUE_BODY env var only.
// Writes the reply for the issue to reply.md and exits 0 when added, 1 when rejected.
import { readFile, writeFile } from 'node:fs/promises';
import { parseFeed, https } from '../podcasts.js';
import { get } from './build.mjs';

// Issue forms render as "### Label\n\nvalue" blocks.
export function parseIssue(body) {
  const f = {};
  for (const [, label, value] of body.replace(/\r/g, '').matchAll(/^### (.+)\n+([\s\S]*?)(?=\n### |$)/gm)) f[label.trim()] = value.trim() === '_No response_' ? '' : value.trim();
  return { feed: f['RSS feed URL'] || '', language: f['Language'] || '' };
}

export function validate(f) {
  const feed = https(f.feed);
  if (!feed || feed.length > 500) return { error: 'The feed URL must be a plain HTTPS link (https://…), under 500 characters.' };
  if (!['Kannada', 'Other'].includes(f.language)) return { error: 'Please pick a language from the list.' };
  return { feed, kannada: f.language === 'Kannada' };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const reply = async (text, ok) => { await writeFile('reply.md', text + '\n'); process.exit(ok ? 0 : 1); };
  const e = validate(parseIssue(process.env.ISSUE_BODY || ''));
  if (e.error) await reply(`❌ ${e.error}\n\nEdit the issue to fix it and the check runs again.`, false);

  const feeds = JSON.parse(await readFile('feeds.json', 'utf8'));
  const listed = JSON.parse(await readFile('data/podcasts.json', 'utf8').catch(() => '[]'));
  if (feeds.some(f => f.feed === e.feed) || listed.some(p => p.feed === e.feed)) await reply('ℹ️ That podcast is already listed. Thank you!', true);

  let p;
  try { p = parseFeed(await get(e.feed)); } catch { p = null; }
  if (!p?.title) await reply('❌ Could not read an RSS feed at that link. Edit the issue to try another link.', false);
  if (!p.episodes.length) await reply('❌ The feed has no episodes with an https:// audio file, so it cannot play on the site.', false);
  if (!e.kannada) await reply('ℹ️ Podcast Sanchaya lists Kannada podcasts, plus India\'s top charts. This one was not added.', false);

  feeds.push({ feed: e.feed, kannada: true });
  await writeFile('feeds.json', JSON.stringify(feeds, null, 1) + '\n');
  await reply(`✅ Added **${p.title.replace(/[*_`[\]<>]/g, '')}**. It shows on the site within a few minutes. Thank you!`, true);
}
