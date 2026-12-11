/**
 * 零依赖本地静态开发服务器（支持原生 ESM、音频 Range 拖拽、自动发现 assets/audio 原曲）
 */

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const PROJECT_ROOT = path.resolve(__dirname, '..');

const MIME_MAP = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.flac': 'audio/flac',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
};

const AUDIO_EXTS = new Set(['.mp3', '.wav', '.flac', '.m4a', '.ogg']);

export function findAudioFile() {
  const dir = path.join(PROJECT_ROOT, 'assets', 'audio');
  if (!fs.existsSync(dir)) return null;
  const files = fs.readdirSync(dir).sort();
  for (const name of files) {
    const ext = path.extname(name).toLowerCase();
    if (AUDIO_EXTS.has(ext)) {
      return {
        filename: name,
        fullPath: path.join(dir, name),
        url: `/assets/audio/${encodeURIComponent(name)}`,
      };
    }
  }
  return null;
}

export function createStaticServer() {
  return http.createServer((req, res) => {
    const urlObj = new URL(req.url || '/', 'http://127.0.0.1');
    const pathname = decodeURIComponent(urlObj.pathname);

    if (pathname === '/api/audio') {
      const audio = findAudioFile();
      const hasAudioFeatures = fs.existsSync(path.join(PROJECT_ROOT, 'src', 'timeline', 'audio-features.json'));
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify({ ...(audio || { url: null, filename: null }), hasAudioFeatures }));
      return;
    }

    const relPath = pathname === '/' ? 'index.html' : pathname.replace(/^\/+/, '');
    const filePath = path.resolve(PROJECT_ROOT, relPath);

    // 防止越界读取
    if (!filePath.startsWith(PROJECT_ROOT)) {
      res.writeHead(403);
      res.end('Forbidden');
      return;
    }

    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      res.writeHead(404);
      res.end(`Not Found: ${pathname}`);
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_MAP[ext] || 'application/octet-stream';
    const stat = fs.statSync(filePath);

    // 支持 Range 请求（保证 <audio> 进度条无缝拖拽）
    const range = req.headers.range;
    if (range) {
      const m = range.match(/bytes=(\d*)-(\d*)/);
      const start = m && m[1] ? parseInt(m[1], 10) : 0;
      const end = m && m[2] ? Math.min(parseInt(m[2], 10), stat.size - 1) : stat.size - 1;
      res.writeHead(206, {
        'Content-Range': `bytes ${start}-${end}/${stat.size}`,
        'Accept-Ranges': 'bytes',
        'Content-Length': end - start + 1,
        'Content-Type': contentType,
      });
      fs.createReadStream(filePath, { start, end }).pipe(res);
      return;
    }

    res.writeHead(200, {
      'Content-Type': contentType,
      'Content-Length': stat.size,
      'Cache-Control': 'no-store',
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

export async function startServer(port = 4173) {
  const server = createStaticServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolve);
  });
  const addr = server.address();
  return {
    server,
    port: addr.port,
    url: `http://127.0.0.1:${addr.port}`,
  };
}

// 直接运行时启动本地预览服务
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = parseInt(process.env.PORT || '4173', 10);
  const { url } = await startServer(port);
  const audio = findAudioFile();
  console.log(`\n[Embedded Romance Studio] 本地预览服务已启动:`);
  console.log(`  URL   : ${url}`);
  console.log(`  AUDIO : ${audio ? audio.filename : '未检测到原曲（将使用 130 BPM 确定性节拍驱动）'}`);
  console.log(`  TIP   : 放入原曲到 assets/audio/ 后刷新即可音画同步。\n`);
}
