import assert from 'node:assert/strict';
import { parseFeed, clean, https, isKannada, matches } from '../podcasts.js';
import { parseIssue, validate } from '../scripts/add-podcast.mjs';

const rss = `<?xml version="1.0"?><rss xmlns:itunes="http://www.itunes.com/dtds/podcast-1.0.dtd"><channel>
<title><![CDATA[ಕಥೆ ಕೇಳೋಣ <b>Stories</b>]]></title><language>kn-IN</language>
<itunes:author>Om &amp; friends</itunes:author>
<description>&lt;p&gt;Kannada stories&lt;/p&gt;<script>x</script></description>
<itunes:image href="https://img/a.jpg"/><link>javascript:alert(1)</link>
<item><title>Old</title><pubDate>Mon, 01 Jan 2024 10:00:00 GMT</pubDate><enclosure url="https://a/old.mp3" type="audio/mpeg"/><itunes:duration>12:30</itunes:duration></item>
<item><title>New &#x0C95;</title><pubDate>Tue, 02 Jan 2024 10:00:00 GMT</pubDate><enclosure type="audio/mpeg" url="https://a/new.mp3"/></item>
<item><title>Plain http</title><enclosure url="http://a/x.mp3"/></item>
<item><title>No audio</title></item>
</channel></rss>`;
const p = parseFeed(rss);
assert.equal(p.title, 'ಕಥೆ ಕೇಳೋಣ Stories');
assert.equal(p.author, 'Om & friends');
assert.ok(!/[<>]/.test(p.description), 'no markup survives');
assert.equal(p.language, 'kn-in');
assert.equal(p.image, 'https://img/a.jpg');
assert.equal(p.link, '', 'non-https link dropped');
assert.deepEqual(p.episodes.map(e => e.title), ['New ಕ', 'Old'], 'newest first, http and audio-less dropped');
assert.equal(p.episodes[1].duration, '12:30');
assert.equal(p.episodes[0].date, '2024-01-02');
assert.ok(isKannada(p));
assert.ok(isKannada({ title: 'Learn Kannada', language: 'en' }));
assert.ok(!isKannada({ title: 'Cricket talk', author: 'X', language: 'en' }));
assert.ok(matches({ title: 'ಕಥೆ', author: 'Om' }, 'om'));
assert.equal(clean('a'.repeat(10), 5), 'aaaa…');
assert.equal(https('https://user:pw@x/'), '');

const body = '### RSS feed URL\n\nhttps://anchor.fm/s/1/podcast/rss\n\n### Language\n\nKannada';
assert.deepEqual(validate(parseIssue(body)), { feed: 'https://anchor.fm/s/1/podcast/rss', kannada: true });
assert.ok(validate({ feed: 'http://x/rss', language: 'Kannada' }).error);
assert.ok(validate({ feed: 'https://x/rss', language: 'Tamil' }).error);
console.log('ok');
