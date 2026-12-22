/**
 * 确定性离线步进渲染管线：Playwright (本机 Chrome) -> 零压缩无损 Raw-RGBA 本地流 / PNG -> FFmpeg (ffmpeg-static)
 * 支持多进程并行切片编码（--workers N）与无损拼接混流，1080p60 速度较逐帧 PNG 截图提升 15x~30x！
 *
 * 用法示例：
 *   npm run render:preview -- --start 0 --duration 4
 *   npm run render:1080p
 *   npm run render:1080p -- --workers 4
 *   npm run render:4k
 */

import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import ffmpegPath from 'ffmpeg-static';
import { chromium } from 'playwright-core';
import { startServer, findAudioFile, PROJECT_ROOT } from './dev-server.mjs';
import { findLocalBrowser } from './chrome-finder.mjs';

const PRESETS = {
  preview: { width: 1280, height: 720, fps: 30, crf: 20, cq: 22, preset: 'veryfast' },
  '1080p60': { width: 1920, height: 1080, fps: 60, crf: 16, cq: 17, preset: 'medium' },
  '4k60': { width: 3840, height: 2160, fps: 60, crf: 14, cq: 15, preset: 'slow' },
};

function buildVideoCodecArgs(opts, threads = 2) {
  if (opts.hw === 'nvenc') {
    return [
      '-c:v', 'h264_nvenc',
      '-preset', 'p7',
      '-rc', 'vbr',
      '-cq', String(opts.cq),
      '-b:v', '0',
      '-pix_fmt', 'yuv420p',
      '-colorspace', 'bt709',
      '-color_primaries', 'bt709',
      '-color_trc', 'bt709',
      '-color_range', 'tv',
    ];
  }
  return [
    '-c:v', 'libx264',
    '-preset', opts.x264Preset,
    '-crf', String(opts.crf),
    ...(threads > 0 ? ['-threads', String(threads)] : []),
    '-pix_fmt', 'yuv420p',
    '-colorspace', 'bt709',
    '-color_primaries', 'bt709',
    '-color_trc', 'bt709',
    '-color_range', 'tv',
  ];
}

function parseArgs(argv) {
  const raw = {};
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    if (k.startsWith('--')) {
      const key = k.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('--')) {
        raw[key] = next;
        i++;
      } else {
        raw[key] = true;
      }
    }
  }
  const presetName = raw.preset || 'preview';
  const base = PRESETS[presetName] || PRESETS.preview;
  const cpuCount = Math.max(1, os.cpus()?.length || 4);
  const defaultWorkers = Math.min(6, Math.max(1, Math.floor(cpuCount / 2)));

  return {
    presetName,
    width: raw.w ? parseInt(raw.w, 10) : base.width,
    height: raw.h ? parseInt(raw.h, 10) : base.height,
    fps: raw.fps ? parseInt(raw.fps, 10) : base.fps,
    crf: raw.crf ? parseInt(raw.crf, 10) : base.crf,
    cq: raw.cq ? parseInt(raw.cq, 10) : base.cq,
    hw: raw.hw === 'nvenc' ? 'nvenc' : 'cpu',
    x264Preset: raw['x264-preset'] || base.preset,
    mode: raw.mode === 'png' ? 'png' : 'raw',
    workers: raw.workers ? Math.max(1, parseInt(raw.workers, 10)) : defaultWorkers,
    startSec: raw.start ? parseFloat(raw.start) : 0,
    durationSec: raw.duration ? parseFloat(raw.duration) : null,
    outFile: raw.out
      ? path.resolve(raw.out)
      : path.join(PROJECT_ROOT, 'output', 'renders', `world_execute_me_${presetName}.mp4`),
  };
}

/**
 * 启动本地 Raw-RGBA 接收端直通 FFmpeg stdin（支持背压流控，零内存堆积）
 */
function createRawIngestServer(ffStdin, expectedBytes, onFrame) {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      if (req.method !== 'POST') {
        res.writeHead(405);
        res.end();
        return;
      }
      const chunks = [];
      let total = 0;
      req.on('data', (c) => {
        chunks.push(c);
        total += c.length;
      });
      req.on('end', () => {
        const buf = Buffer.concat(chunks, total);
        if (buf.length !== expectedBytes) {
          res.writeHead(400);
          res.end(`Expected ${expectedBytes} bytes, got ${buf.length}`);
          return;
        }
        const ok = ffStdin.write(buf);
        onFrame();
        if (ok) {
          res.writeHead(200);
          res.end('ok');
        } else {
          ffStdin.once('drain', () => {
            res.writeHead(200);
            res.end('ok');
          });
        }
      });
    });
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      resolve({ server: srv, pushUrl: `http://127.0.0.1:${addr.port}/frame` });
    });
  });
}

async function runFfmpeg(args) {
  return new Promise((resolve, reject) => {
    const ff = spawn(ffmpegPath, args, { stdio: ['ignore', 'ignore', 'pipe'] });
    let errText = '';
    ff.stderr.on('data', (c) => {
      errText += c.toString();
      if (errText.length > 4000) errText = errText.slice(-4000);
    });
    ff.on('close', (code) => {
      if (code !== 0) reject(new Error(`FFmpeg 退出异常 (code=${code}):\n${errText}`));
      else resolve();
    });
  });
}

async function renderChunkRaw({ executablePath, baseUrl, opts, startFrame, endFrame, outPath, onProgress }) {
  // 每个工作分片独立拉起无头 Chromium 进程，充分利用多核 CPU 避免单 Renderer 进程抢锁
  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--hide-scrollbars',
      '--disable-web-security',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
    ],
  });
  const page = await browser.newPage({
    viewport: { width: opts.width, height: opts.height },
    deviceScaleFactor: 1,
  });

  const targetUrl = `${baseUrl}/?headless=1&raw=1&w=${opts.width}&h=${opts.height}&fps=${opts.fps}`;
  await page.goto(targetUrl, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__MV__ && window.__MV__.ready === true, null, { timeout: 25000 });

  const ffArgs = [
    '-y',
    '-f', 'rawvideo',
    '-pix_fmt', 'rgba',
    '-s', `${opts.width}x${opts.height}`,
    '-r', String(opts.fps),
    '-i', 'pipe:0',
    '-c:v', 'libx264',
    '-preset', opts.x264Preset,
    '-crf', String(opts.crf),
    '-threads', '2',
    '-pix_fmt', 'yuv420p',
    '-an',
    outPath,
  ];

  const ff = spawn(ffmpegPath, ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
  let ffErr = '';
  ff.stderr.on('data', (chunk) => {
    ffErr += chunk.toString();
    if (ffErr.length > 4000) ffErr = ffErr.slice(-4000);
  });

  const expectedBytes = opts.width * opts.height * 4;
  const { server: ingestServer, pushUrl } = await createRawIngestServer(ff.stdin, expectedBytes, onProgress);

  try {
    await page.evaluate(
      ({ s, e, u }) => window.__MV__.streamRawRange(s, e, u),
      { s: startFrame, e: endFrame, u: pushUrl }
    );
    ff.stdin.end();
    const exitCode = await new Promise((resolve) => ff.on('close', resolve));
    if (exitCode !== 0) {
      throw new Error(`Chunk FFmpeg 退出异常 (code=${exitCode}):\n${ffErr}`);
    }
  } finally {
    ingestServer.close();
    await page.close();
    await browser.close();
  }
}

async function renderSinglePng({ browser, baseUrl, opts, audio, startFrame, endFrame }) {
  const page = await browser.newPage({
    viewport: { width: opts.width, height: opts.height },
    deviceScaleFactor: 1,
  });

  const targetUrl = `${baseUrl}/?headless=1&w=${opts.width}&h=${opts.height}&fps=${opts.fps}`;
  await page.goto(targetUrl, { waitUntil: 'networkidle' });
  await page.waitForFunction(() => window.__MV__ && window.__MV__.ready === true, null, { timeout: 15000 });

  const ffArgs = [
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'png',
    '-r', String(opts.fps),
    '-i', 'pipe:0',
  ];
  if (audio) ffArgs.push('-ss', String(opts.startSec), '-i', audio.fullPath);
  ffArgs.push(
    '-vf', 'scale=in_range=full:out_color_matrix=bt709:out_range=tv',
    ...buildVideoCodecArgs(opts, 0),
    '-movflags', '+faststart',
  );
  if (audio) ffArgs.push('-c:a', 'aac', '-b:a', '320k', '-ar', '48000', '-shortest');
  ffArgs.push(opts.outFile);

  const ff = spawn(ffmpegPath, ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
  let ffErr = '';
  ff.stderr.on('data', (chunk) => {
    ffErr += chunk.toString();
    if (ffErr.length > 4000) ffErr = ffErr.slice(-4000);
  });

  const t0 = Date.now();
  const count = endFrame - startFrame;
  try {
    for (let f = startFrame; f < endFrame; f++) {
      await page.evaluate((frameIdx) => window.__MV__.seekFrame(frameIdx), f);
      const buf = await page.screenshot({ type: 'png' });
      if (!ff.stdin.write(buf)) {
        await new Promise((resolve) => ff.stdin.once('drain', resolve));
      }
      const done = f - startFrame + 1;
      if (done % Math.max(1, Math.floor(opts.fps / 2)) === 0 || done === count) {
        const elapsed = (Date.now() - t0) / 1000;
        const speed = done / Math.max(0.01, elapsed);
        const pct = ((done / count) * 100).toFixed(1);
        process.stdout.write(`\r[RENDER] ${done}/${count} (${pct}%) | ${speed.toFixed(1)} fps | ${elapsed.toFixed(1)}s`);
      }
    }
    ff.stdin.end();
    const exitCode = await new Promise((resolve) => ff.on('close', resolve));
    process.stdout.write('\n');
    if (exitCode !== 0) throw new Error(`FFmpeg 退出异常 (code=${exitCode}):\n${ffErr}`);
  } finally {
    await page.close();
  }
}

async function main() {
  const opts = parseArgs(process.argv);
  if (!ffmpegPath || !fs.existsSync(ffmpegPath)) {
    throw new Error(`未找到 ffmpeg 二进制文件: ${ffmpegPath}`);
  }

  fs.mkdirSync(path.dirname(opts.outFile), { recursive: true });
  const audio = findAudioFile();
  const { server, url } = await startServer(0);
  const executablePath = findLocalBrowser();

  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-dev-shm-usage',
      '--hide-scrollbars',
      '--disable-web-security',
    ],
  });

  try {
    // 探测总帧数
    const probePage = await browser.newPage({ viewport: { width: opts.width, height: opts.height } });
    await probePage.goto(`${url}/?headless=1&w=${opts.width}&h=${opts.height}&fps=${opts.fps}`, { waitUntil: 'networkidle' });
    await probePage.waitForFunction(() => window.__MV__ && window.__MV__.ready === true, null, { timeout: 20000 });
    const meta = await probePage.evaluate(() => window.__MV__.getMeta());
    await probePage.close();

    const startFrame = Math.max(0, Math.round(opts.startSec * opts.fps));
    const totalRenderFrames = opts.durationSec != null
      ? Math.max(1, Math.round(opts.durationSec * opts.fps))
      : Math.max(1, meta.totalFrames - startFrame);
    const endFrame = Math.min(meta.totalFrames, startFrame + totalRenderFrames);
    const count = endFrame - startFrame;
    const workerCount = opts.mode === 'raw' ? Math.min(opts.workers, Math.max(1, Math.floor(count / 60))) : 1;

    console.log(`\n[RENDER] Preset     : ${opts.presetName} (${opts.width}x${opts.height} @ ${opts.fps}fps)`);
    console.log(`[RENDER] Pipeline   : ${opts.mode.toUpperCase()} (${workerCount} worker${workerCount > 1 ? 's' : ''}) | CRF ${opts.crf} (${opts.x264Preset})`);
    console.log(`[RENDER] FrameRange : ${startFrame} -> ${endFrame - 1} (${count} frames)`);
    console.log(`[RENDER] Audio      : ${audio ? audio.filename : 'None (Silent Video)'}`);
    console.log(`[RENDER] Output     : ${opts.outFile}\n`);

    if (opts.mode === 'png') {
      await renderSinglePng({ browser, baseUrl: url, opts, audio, startFrame, endFrame });
    } else {
      const tmpDir = path.join(path.dirname(opts.outFile), `.chunks_${Date.now()}`);
      fs.mkdirSync(tmpDir, { recursive: true });
      const t0 = Date.now();
      let completed = 0;

      const onProgress = () => {
        completed++;
        if (completed % Math.max(1, Math.floor(opts.fps / 2)) === 0 || completed === count) {
          const elapsed = (Date.now() - t0) / 1000;
          const speed = completed / Math.max(0.01, elapsed);
          const pct = ((completed / count) * 100).toFixed(1);
          const eta = ((count - completed) / Math.max(0.1, speed)).toFixed(0);
          process.stdout.write(
            `\r[RENDER] ${completed}/${count} (${pct}%) | ${speed.toFixed(1)} fps | elapsed ${elapsed.toFixed(1)}s | ETA ${eta}s   `
          );
        }
      };

      const chunkPaths = [];
      const jobs = [];
      for (let wi = 0; wi < workerCount; wi++) {
        const cs = startFrame + Math.floor((wi * count) / workerCount);
        const ce = startFrame + Math.floor(((wi + 1) * count) / workerCount);
        if (ce <= cs) continue;
        const cPath = path.join(tmpDir, `chunk_${String(wi).padStart(2, '0')}.mp4`);
        chunkPaths.push(cPath);
        jobs.push(
          renderChunkRaw({
            executablePath,
            baseUrl: url,
            opts,
            startFrame: cs,
            endFrame: ce,
            outPath: cPath,
            onProgress,
          })
        );
      }

      try {
        await Promise.all(jobs);
        process.stdout.write('\n[RENDER] 正在无损拼接视频分片并混流原曲音频...\n');

        const concatListPath = path.join(tmpDir, 'concat.txt');
        const concatBody = chunkPaths.map((p) => `file '${p.replace(/\\/g, '/').replace(/'/g, "'\\''")}'`).join('\n');
        fs.writeFileSync(concatListPath, `${concatBody}\n`);

        const muxArgs = ['-y', '-f', 'concat', '-safe', '0', '-i', concatListPath];
        if (audio) {
          muxArgs.push('-ss', String(opts.startSec), '-i', audio.fullPath);
        }
        muxArgs.push('-c:v', 'copy', '-movflags', '+faststart');
        if (audio) {
          muxArgs.push('-c:a', 'aac', '-b:a', '320k', '-shortest');
        }
        muxArgs.push(opts.outFile);

        await runFfmpeg(muxArgs);
      } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
      }
    }

    const sizeMb = (fs.statSync(opts.outFile).size / (1024 * 1024)).toFixed(2);
    console.log(`[RENDER] 完成！文件大小: ${sizeMb} MB -> ${opts.outFile}`);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error('\n[RENDER ERROR]', err);
  process.exit(1);
});
