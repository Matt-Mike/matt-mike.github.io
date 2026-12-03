// Refreshes the video list in data/site.json from YouTube's public feed of
// long-form uploads. No API key needed. Run daily by .github/workflows/update.yml.
import { readFile, writeFile } from 'node:fs/promises';
const file = new URL('../data/site.json', import.meta.url);
const site = JSON.parse(await readFile(file, 'utf8'));
const res = await fetch(`https://www.youtube.com/feeds/videos.xml?playlist_id=${site.youtube.longformPlaylist}`);
if (!res.ok) throw new Error(`YouTube feed returned ${res.status}`);
const xml = await res.text();
const decode = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const videos = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].map(([, e]) => ({
  id: e.match(/<yt:videoId>(.*?)<\/yt:videoId>/)[1],
  title: decode(e.match(/<title>(.*?)<\/title>/)[1]),
  published: e.match(/<published>(.*?)<\/published>/)[1].slice(0, 10),
})).sort((a, b) => b.published.localeCompare(a.published)).slice(0, 4);
if (videos.length && JSON.stringify(videos) !== JSON.stringify(site.youtube.videos)) {
  site.youtube.videos = videos;
  await writeFile(file, JSON.stringify(site, null, 2) + '\n');
  console.log('Updated videos:', videos[0].title);
} else console.log('No change');
