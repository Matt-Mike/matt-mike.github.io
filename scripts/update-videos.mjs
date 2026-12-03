// Refreshes data/site.json from two public feeds, no API keys needed:
//   1. YouTube's feed of long-form uploads  -> youtube.videos (latest 4)
//   2. The newsletter's RSS feed            -> newsletter.posts (latest 3)
// Run every 6 hours by .github/workflows/update.yml. Each feed is independent:
// if one fails, the other still updates and the old values are kept.
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

const decode = s => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&').trim();
const tag = (xml, name) => { const m = xml.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`)); return m ? decode(m[1]) : ''; };

export function parseVideos(xml) {
  return [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => ({
    id: tag(e, 'yt:videoId'), title: tag(e, 'title'), published: tag(e, 'published').slice(0, 10),
  })).filter(v => v.id && v.title && v.published).sort((a, b) => b.published.localeCompare(a.published)).slice(0, 4);
}

export function parsePosts(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, e]) => {
    const when = new Date(tag(e, 'pubDate'));
    const sub = tag(e, 'description').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
    return { title: tag(e, 'title'), sub: sub.length > 140 ? '' : sub, url: tag(e, 'link'), date: isNaN(when) ? '' : when.toISOString().slice(0, 10) };
  }).filter(p => p.title && p.date && /^https:\/\//.test(p.url)).sort((a, b) => b.date.localeCompare(a.date)).slice(0, 3);
}

async function get(url) {
  const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (site refresh)', accept: 'application/rss+xml, application/atom+xml, text/xml' } });
  if (!res.ok) throw new Error(`${url} returned ${res.status}`);
  return res.text();
}

async function main() {
  const file = new URL('../data/site.json', import.meta.url);
  const site = JSON.parse(await readFile(file, 'utf8'));
  let changed = false;
  try {
    const videos = parseVideos(await get(`https://www.youtube.com/feeds/videos.xml?playlist_id=${site.youtube.longformPlaylist}`));
    if (videos.length && JSON.stringify(videos) !== JSON.stringify(site.youtube.videos)) { site.youtube.videos = videos; changed = true; console.log('Videos:', videos[0].title); }
  } catch (e) { console.warn('Videos not refreshed:', e.message); }
  try {
    const feed = site.newsletter && site.newsletter.feed;
    if (feed) {
      const posts = parsePosts(await get(feed));
      if (posts.length && JSON.stringify(posts) !== JSON.stringify(site.newsletter.posts)) { site.newsletter.posts = posts; changed = true; console.log('Newsletter:', posts[0].title); }
    }
  } catch (e) { console.warn('Newsletter not refreshed:', e.message); }
  if (changed) await writeFile(file, JSON.stringify(site, null, 2) + '\n'); else console.log('No change');
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
