// Refreshes youtube.videos in data/site.json (latest 4 long-form uploads) from
// YouTube's public feed. No API key needed. Run weekly by .github/workflows/update.yml.
// Follower counts, reach numbers and newsletter issues come from the Social Media
// Tracker instead: see scripts/update-from-tracker.py.
import { readFile, writeFile } from 'node:fs/promises';

const decode = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim();
const tag = (xml, name) => { const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`)); return m ? decode(m[1]) : ''; };

const file = new URL('../data/site.json', import.meta.url);
const site = JSON.parse(await readFile(file, 'utf8'));
// YouTube's feed sometimes refuses or errors for a moment, so try a few times. If it still
// can't be read, leave the list as it is: the weekly tracker update adds any video this misses.
let xml = '';
for (let attempt = 1; attempt <= 4 && !xml; attempt++) {
  try {
    const res = await fetch(`https://www.youtube.com/feeds/videos.xml?playlist_id=${site.youtube.longformPlaylist}`);
    if (res.ok) xml = await res.text(); else console.warn(`Attempt ${attempt}: YouTube feed returned ${res.status}`);
  } catch (e) { console.warn(`Attempt ${attempt}: ${e.message}`); }
  if (!xml && attempt < 4) await new Promise(r => setTimeout(r, 30000));
}
if (!xml) { console.warn('YouTube feed could not be read. Nothing changed.'); process.exit(0); }
const videos = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => ({
  id: tag(e, 'yt:videoId'), title: tag(e, 'title'), published: tag(e, 'published').slice(0, 10),
})).filter(v => v.id && v.title && v.published).sort((a, b) => b.published.localeCompare(a.published)).slice(0, 4);
if (videos.length && JSON.stringify(videos) !== JSON.stringify(site.youtube.videos)) {
  site.youtube.videos = videos;
  await writeFile(file, JSON.stringify(site, null, 2) + '\n');
  console.log('Videos:', videos[0].title);
} else console.log('No change');
