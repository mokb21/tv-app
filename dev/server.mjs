import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const root = join(import.meta.dirname, '..');
const app = join(root, 'app');
const media = join(import.meta.dirname, 'media');
const port = Number(process.env.PORT ?? 5599);
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.png': 'image/png', '.m3u8': 'application/vnd.apple.mpegurl', '.ts': 'video/mp2t' };

if (!existsSync(join(media, 'clip.m3u8'))) {
  mkdirSync(media, { recursive: true });
  execFileSync('ffmpeg', ['-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=size=1280x720:rate=25', '-f', 'lavfi', '-i', 'anullsrc', '-t', '120',
    '-c:v', 'libx264', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-g', '50', '-c:a', 'aac', '-f', 'hls', '-hls_time', '4', '-hls_playlist_type', 'vod', join(media, 'clip.m3u8')]);
}

const channel = (id, name) => ({ stream_id: id, name, stream_icon: id % 5 === 0 ? '' : `http://localhost:${port}/logo/${id}.svg` });
const streams = {
  1: [channel(1, 'Test News'), channel(2, 'قناة الاختبار'), channel(404, 'Broken channel'), channel(4, 'Test Sport'), channel(5, 'Without a logo'),
    ...['Nature HD', 'أفلام الاختبار', 'Kids Test', 'Music Test', 'A channel with a very long name that does not fit on one line of the list, even on a wide TV', 'Drama Test', 'Documentary Test'].map((name, i) => channel(11 + i, name))],
  2: Array.from({ length: 5000 }, (_, i) => channel(1000 + i, `Channel ${i + 1}`)),
  3: [],
};
const categories = [['1', 'General'], ['2', 'Five thousand channels'], ['3', 'Empty']].map(([category_id, category_name]) => ({ category_id, category_name }));

function api(query) {
  if (query.get('username') !== 'demo' || query.get('password') !== 'demo') return { user_info: { auth: 0 } };
  if (query.get('action') === 'get_live_categories') return categories;
  if (query.get('action') === 'get_live_streams') return streams[query.get('category_id')] ?? [];
  return { user_info: { auth: 1, status: 'Active', allowed_output_formats: ['m3u8', 'ts'] } };
}

function sendFile(response, base, path) {
  const file = normalize(join(base, path));
  if (!file.startsWith(base) || !existsSync(file)) return response.writeHead(404).end();
  response.writeHead(200, { 'Content-Type': types[extname(file)] ?? 'application/octet-stream' }).end(readFileSync(file));
}

createServer((request, response) => {
  const url = new URL(request.url, `http://localhost:${port}`);
  if (url.pathname === '/player_api.php') return response.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify(api(url.searchParams)));
  const logo = /^\/logo\/(\d+)\.svg$/.exec(url.pathname);
  if (logo) return response.writeHead(200, { 'Content-Type': 'image/svg+xml' }).end(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 84 48" width="84" height="48"><circle cx="24" cy="24" r="20" fill="hsl(${(logo[1] * 67) % 360} 75% 60%)"/><rect x="38" y="10" width="40" height="28" rx="8" fill="hsl(${(logo[1] * 67 + 40) % 360} 80% 70%)"/></svg>`);
  const live = /^\/live\/demo\/demo\/(.+)$/.exec(url.pathname);
  if (live) return /^404\./.test(live[1]) ? response.writeHead(404).end() : sendFile(response, media, /^\d+\.m3u8$/.test(live[1]) ? 'clip.m3u8' : live[1]);
  sendFile(response, app, url.pathname === '/' ? 'index.html' : decodeURIComponent(url.pathname));
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}  (server: localhost:${port}, demo / demo)`));
