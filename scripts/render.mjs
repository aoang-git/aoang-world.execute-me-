/**
 * 确定性离线步进渲染管线：Playwright (本机 Chrome) -> PNG 管道 -> FFmpeg (ffmpeg-static)
 * 用法示例：
 *   npm run render:preview -- --start 0 --duration 4
 *   npm run render:1080p
 *   npm run render:4k
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import ffmpegPath from 'ffmpeg-static';
import { chromium } from 'playwright-core';
import { startServer, findAudioFile, PROJECT_ROOT } from './dev-server.mjs';
import { findLocalBrowser } from './chrome-finder.mjs';

const PRESETS = {
  preview: { width: 1280, height: 720, fps: 30, crf: 20, preset: 'veryfast' },
  '1080p60': { width: 1920, height: 1080, fps: 60, crf: 16, preset: 'medium' },
  '4k60': { width: 3840, height: 2160, fps: 60, crf: 14, preset: 'slow' },
};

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
  return {
    presetName,
    width: raw.w ? parseInt(raw.w, 10) : base.width,
    height: raw.h ? parseInt(raw.h, 10) : base.height,
    fps: raw.fps ? parseInt(raw.fps, 10) : base.fps,
    crf: raw.crf ? parseInt(raw.crf, 10) : base.crf,
    x264Preset: base.preset,
    startSec: raw.start ? parseFloat(raw.start) : 0,
    durationSec: raw.duration ? parseFloat(raw.duration) : null,
    outFile: raw.out
      ? path.resolve(raw.out)
      : path.join(PROJECT_ROOT, 'output', 'renders', `world_execute_me_${presetName}.mp4`),
  };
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
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars'],
  });

  try {
    const page = await browser.newPage({
      viewport: { width: opts.width, height: opts.height },
      deviceScaleFactor: 1,
    });

    const targetUrl = `${url}/?headless=1&w=${opts.width}&h=${opts.height}&fps=${opts.fps}`;
    await page.goto(targetUrl, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => window.__MV__ && window.__MV__.ready === true, null, { timeout: 15000 });

    const meta = await page.evaluate(() => window.__MV__.getMeta());
    const startFrame = Math.max(0, Math.round(opts.startSec * opts.fps));
    const totalRenderFrames = opts.durationSec != null
      ? Math.max(1, Math.round(opts.durationSec * opts.fps))
      : Math.max(1, meta.totalFrames - startFrame);
    const endFrame = Math.min(meta.totalFrames, startFrame + totalRenderFrames);

    console.log(`\n[RENDER] Preset     : ${opts.presetName} (${opts.width}x${opts.height} @ ${opts.fps}fps)`);
    console.log(`[RENDER] FrameRange : ${startFrame} -> ${endFrame - 1} (${endFrame - startFrame} frames)`);
    console.log(`[RENDER] Audio      : ${audio ? audio.filename : 'None (Silent Video)'}`);
    console.log(`[RENDER] Output     : ${opts.outFile}\n`);

    const ffArgs = [
      '-y',
      '-f', 'image2pipe',
      '-vcodec', 'png',
      '-r', String(opts.fps),
      '-i', 'pipe:0',
    ];

    if (audio) {
      ffArgs.push('-ss', String(opts.startSec), '-i', audio.fullPath);
    }

    ffArgs.push(
      '-c:v', 'libx264',
      '-preset', opts.x264Preset,
      '-crf', String(opts.crf),
      '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart',
    );

    if (audio) {
      ffArgs.push('-c:a', 'aac', '-b:a', '256k', '-shortest');
    }

    ffArgs.push(opts.outFile);

    const ff = spawn(ffmpegPath, ffArgs, { stdio: ['pipe', 'ignore', 'pipe'] });
    let ffErr = '';
    ff.stderr.on('data', (chunk) => {
      ffErr += chunk.toString();
      if (ffErr.length > 4000) ffErr = ffErr.slice(-4000);
    });

    const t0 = Date.now();
    const count = endFrame - startFrame;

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

    if (exitCode !== 0) {
      throw new Error(`FFmpeg 退出异常 (code=${exitCode}):\n${ffErr}`);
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
