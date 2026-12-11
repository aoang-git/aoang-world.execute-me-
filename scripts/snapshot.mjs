/**
 * 关键帧审片截图工具（供人工与 AI Agent 闭环视觉验收）
 * 用法：
 *   npm run snapshot
 *   node scripts/snapshot.mjs --times 3,24,52,112,142,204 --w 1920 --h 1080
 */

import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';
import { startServer, PROJECT_ROOT } from './dev-server.mjs';
import { findLocalBrowser } from './chrome-finder.mjs';

function parseArgs(argv) {
  const args = {
    times: [2.8, 4.0, 7.2, 10.0, 17.5, 24.0, 42.5, 46.0, 57.0, 59.35, 86.8, 92.5, 118.05, 130.5, 136.0, 156.5, 162.1, 171.0, 186.5, 202.2, 205.8],
    width: 1280,
    height: 720,
    fps: 60,
    outDir: path.join(PROJECT_ROOT, 'output', 'snapshots'),
  };
  for (let i = 2; i < argv.length; i++) {
    const k = argv[i];
    const v = argv[i + 1];
    if (k === '--times' && v) {
      args.times = v.split(',').map((s) => parseFloat(s.trim())).filter(Number.isFinite);
      i++;
    } else if (k === '--w' && v) {
      args.width = parseInt(v, 10);
      i++;
    } else if (k === '--h' && v) {
      args.height = parseInt(v, 10);
      i++;
    } else if (k === '--out' && v) {
      args.outDir = path.resolve(v);
      i++;
    }
  }
  return args;
}

async function main() {
  const opts = parseArgs(process.argv);
  fs.mkdirSync(opts.outDir, { recursive: true });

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

    const saved = [];
    for (const sec of opts.times) {
      const info = await page.evaluate((t) => window.__MV__.seekTime(t), sec);
      const tag = `t${sec.toFixed(1).replace('.', 'p')}s_${info.act}.png`;
      const outPath = path.join(opts.outDir, tag);
      await page.screenshot({ path: outPath, type: 'png' });
      saved.push(outPath);
      console.log(`[SNAPSHOT] t=${sec.toFixed(2)}s (frame ${info.frame}) -> ${outPath}`);
    }

    console.log(`\nDone: captured ${saved.length} keyframe(s).`);
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error('[SNAPSHOT ERROR]', err);
  process.exit(1);
});
