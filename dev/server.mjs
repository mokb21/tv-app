import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const root = join(import.meta.dirname, '..');
const app = join(root, 'app');
const media = join(import.meta.dirname, 'media');
const port = Number(process.env.PORT ?? 5599);
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.m3u8': 'application/vnd.apple.mpegurl', '.ts': 'video/mp2t', '.mp4': 'video/mp4' };

if (!existsSync(join(media, 'clip.m3u8'))) {
  mkdirSync(media, { recursive: true });
  execFileSync('ffmpeg', ['-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=size=1280x720:rate=25', '-f', 'lavfi', '-i', 'anullsrc', '-t', '120',
    '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-g', '50', '-c:a', 'aac', '-f', 'hls', '-hls_time', '4', '-hls_playlist_type', 'vod', join(media, 'clip.m3u8')]);
}

if (!existsSync(join(media, 'movie.mp4'))) {
  execFileSync('ffmpeg', ['-loglevel', 'error', '-i', join(media, 'clip.m3u8'), '-c', 'copy', '-movflags', '+faststart', join(media, 'movie.mp4')]);
}

const channel = (id, name) => ({ stream_id: id, name, stream_icon: id % 5 === 0 ? '' : `http://localhost:${port}/logo/${id}.svg` });
const streams = {
  1: [{ ...channel(1, 'Test News'), epg_channel_id: 'news' }, channel(2, 'قناة الاختبار'), channel(404, 'Broken channel'), channel(4, 'Test Sport'), channel(5, 'Without a logo'),
    ...['Nature HD', 'أفلام الاختبار', 'Kids Test', 'Music Test', 'A channel with a very long name that does not fit on one line of the list, even on a wide TV', 'Drama Test', 'Documentary Test'].map((name, i) => channel(11 + i, name))],
  2: Array.from({ length: 5000 }, (_, i) => channel(1000 + i, `Channel ${i + 1}`)),
  3: [],
  4: [{ ...channel(21, 'إذاعة الاختبار'), stream_type: 'radio_streams' }, { ...channel(22, 'Jazz FM'), stream_type: 'live' }, { ...channel(404, 'Offline station'), stream_type: 'radio_streams' }],
  5: [23, 24, 25].map((id) => ({ ...channel(id, `Reader ${id - 22}`), stream_type: 'radio_streams' })),
};
const categories = [['1', 'General'], ['2', 'Five thousand channels'], ['3', 'Empty'], ['4', 'Radio FM - راديو'], ['5', 'Readers']].map(([category_id, category_name]) => ({ category_id, category_name }));

const poster = (id) => (id % 7 === 0 ? '' : `http://localhost:${port}/poster/${id}.svg`);
const movieNames = ['The Test', 'فيلم الاختبار', 'Night Signal', 'A film with a very long name that needs two lines', 'No Poster Here', 'Blue Harbour', 'The Last Frame'];
const movies = Array.from({ length: 48 }, (_, i) => ({ stream_id: 503 + i, name: i < 7 ? movieNames[i] : `Movie ${i + 1}`, stream_icon: poster(503 + i), container_extension: 'mp4' }));
const series = Array.from({ length: 12 }, (_, i) => ({ series_id: 701 + i, name: i ? `Series ${i + 1}` : 'Test Stories', cover: poster(701 + i) }));
const plot = 'A made-up story used to test this screen. Two friends find an old television that only shows tomorrow, and they have one night to decide what to do about it.';
const episodes = Object.fromEntries([1, 2, 3].map((season) => [season, Array.from({ length: 12 - season * 2 }, (_, i) => ({ id: String(season * 100 + i + 1), season, episode_num: i + 1, title: `Test part ${i + 1}`, container_extension: 'mp4' }))]));
const programme = (title, from, to) => ({ title: Buffer.from(title).toString('base64'), start_timestamp: String(Math.floor(Date.now() / 1000) + from * 60), stop_timestamp: String(Math.floor(Date.now() / 1000) + to * 60) });
const extra = {
  get_short_epg: (query) => ({ epg_listings: query.get('stream_id') === '1' ? [programme('Evening news', -20, 10), programme('فيلم السهرة', 10, 120)] : [] }),
  get_vod_categories: () => [{ category_id: '10', category_name: 'Drama' }, { category_id: '11', category_name: 'أفلام عربية' }],
  get_vod_streams: (query) => (query.get('category_id') === '11' ? movies.slice(0, 3) : movies),
  get_vod_info: () => ({ info: { plot, genre: 'Drama', releasedate: '2024-03-01', duration: '00:02:00', rating: '7.8' }, movie_data: { name: 'Old movie', container_extension: 'mp4' } }),
  get_series_categories: () => [{ category_id: '20', category_name: 'Drama' }],
  get_series: () => series,
  get_series_info: () => ({ info: { plot, name: 'Test Stories', genre: 'Mystery', releaseDate: '2023-09-12', rating: '8.1' }, episodes }),
};

function api(query) {
  if (query.get('username') !== 'demo' || query.get('password') !== 'demo') return { user_info: { auth: 0 } };
  if (query.get('action') === 'get_live_categories') return categories;
  if (query.get('action') === 'get_live_streams') return query.has('category_id') ? (streams[query.get('category_id')] ?? []) : Object.entries(streams).flatMap(([category_id, list]) => list.map((item) => ({ ...item, category_id })));
  if (extra[query.get('action')]) return extra[query.get('action')](query);
  return { user_info: { auth: 1, status: 'Active', exp_date: String(Math.floor(Date.now() / 1000) + (process.env.DAYS_LEFT ?? 45) * 86400 - 3600), allowed_output_formats: ['m3u8', 'ts'] } };
}

function sendFile(response, base, path) {
  const file = normalize(join(base, path));
  if (!file.startsWith(base) || !existsSync(file)) return response.writeHead(404).end();
  response.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
}

function sendVideo(request, response, path) {
  const file = readFileSync(path);
  const range = /bytes=(\d+)-(\d*)/.exec(request.headers.range ?? '');
  const start = range ? Number(range[1]) : 0;
  const end = range?.[2] ? Number(range[2]) : file.length - 1;
  response.writeHead(range ? 206 : 200, { 'Content-Type': 'video/mp4', 'Accept-Ranges': 'bytes', 'Content-Length': end - start + 1, ...(range && { 'Content-Range': `bytes ${start}-${end}/${file.length}` }) });
  response.end(file.subarray(start, end + 1));
}

createServer((request, response) => {
  const url = new URL(request.url, `http://localhost:${port}`);
  if (url.pathname === '/player_api.php') return response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(api(url.searchParams)));
  const logo = /^\/logo\/(\d+)\.svg$/.exec(url.pathname);
  if (logo) return response.writeHead(200, { 'Content-Type': 'image/svg+xml' }).end(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 84 48" width="84" height="48"><circle cx="24" cy="24" r="20" fill="hsl(${(logo[1] * 67) % 360} 75% 60%)"/><rect x="38" y="10" width="40" height="28" rx="8" fill="hsl(${(logo[1] * 67 + 40) % 360} 80% 70%)"/></svg>`);
  if (/^\/(movie|series)\/demo\/demo\/\d+\.mp4$/.test(url.pathname)) return sendVideo(request, response, join(media, 'movie.mp4'));
  const art = /^\/poster\/(\d+)\.svg$/.exec(url.pathname);
  if (art) return response.writeHead(200, { 'Content-Type': 'image/svg+xml' }).end(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 300" width="200" height="300"><rect width="200" height="300" fill="hsl(${(art[1] * 47) % 360} 45% 32%)"/><circle cx="${60 + (art[1] * 13) % 90}" cy="110" r="58" fill="hsl(${(art[1] * 47 + 50) % 360} 70% 62%)"/><path d="M0 230l70-60 60 50 70-70v150H0z" fill="hsl(${(art[1] * 47 + 180) % 360} 40% 20%)"/></svg>`);
  const live = /^\/live\/demo\/demo\/(.+)$/.exec(url.pathname);
  if (live) return /^404\./.test(live[1]) ? response.writeHead(404).end() : sendFile(response, media, /^\d+\.m3u8$/.test(live[1]) ? 'clip.m3u8' : live[1]);
  sendFile(response, app, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}  (server: localhost:${port}, demo / demo)`));
