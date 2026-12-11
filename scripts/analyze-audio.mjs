/**
 * 纯 Node + ffmpeg-static 音频包络分析器（零 Python 第三方库依赖）
 * 将 assets/audio/ 下的原曲解码为 48kHz 单声道 PCM，
 * 提取 60FPS 逐帧 RMS / Bass(低频) / Mid(中频) / High(高频) 能量，写入 src/timeline/audio-features.json
 */

import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import ffmpegPath from 'ffmpeg-static';
import { findAudioFile, PROJECT_ROOT } from './dev-server.mjs';

const SAMPLE_RATE = 48000;
const FPS = 60;
const SAMPLES_PER_FRAME = Math.floor(SAMPLE_RATE / FPS); // 800 samples per 60fps frame

async function decodeToFloat32(audioPath) {
  return new Promise((resolve, reject) => {
    const ff = spawn(ffmpegPath, [
      '-i', audioPath,
      '-ac', '1',
      '-ar', String(SAMPLE_RATE),
      '-f', 'f32le',
      'pipe:1',
    ], { stdio: ['ignore', 'pipe', 'pipe'] });

    const chunks = [];
    let errText = '';
    ff.stdout.on('data', (c) => chunks.push(c));
    ff.stderr.on('data', (c) => (errText += c.toString()));
    ff.on('close', (code) => {
      if (code !== 0) return reject(new Error(`FFmpeg 解码失败 (code=${code}): ${errText.slice(-800)}`));
      const merged = Buffer.concat(chunks);
      const samples = new Float32Array(merged.buffer, merged.byteOffset, Math.floor(merged.byteLength / 4));
      resolve(samples);
    });
  });
}

async function main() {
  const audio = findAudioFile();
  if (!audio) {
    console.log('[AUDIO] 未在 assets/audio/ 目录中找到音频文件（支持 mp3/wav/flac/m4a/ogg）。');
    console.log('[AUDIO] 请先将《world.execute(me);》原曲放入 assets/audio/ 后再运行 npm run audio:analyze。');
    process.exit(0);
  }

  console.log(`[AUDIO] 正在解析: ${audio.filename} ...`);
  const pcm = await decodeToFloat32(audio.fullPath);
  const totalFrames = Math.ceil(pcm.length / SAMPLES_PER_FRAME);

  // 一阶低通/高通滤波器系数（用于快速分离 Bass < 200Hz / Mid / High > 3500Hz）
  const lpAlpha = 0.025;
  const hpAlpha = 0.35;
  let lp = 0;
  let hpPrevX = 0;
  let hpPrevY = 0;

  const rawFrames = [];
  let maxRms = 1e-6;
  let maxBass = 1e-6;
  let maxMid = 1e-6;
  let maxHigh = 1e-6;

  for (let f = 0; f < totalFrames; f++) {
    const start = f * SAMPLES_PER_FRAME;
    const end = Math.min(pcm.length, start + SAMPLES_PER_FRAME);
    let sumSq = 0;
    let bassSq = 0;
    let midSq = 0;
    let highSq = 0;

    for (let i = start; i < end; i++) {
      const x = pcm[i];
      lp += lpAlpha * (x - lp);
      const hp = hpAlpha * (hpPrevY + x - hpPrevX);
      hpPrevX = x;
      hpPrevY = hp;
      const mid = x - lp - hp;

      sumSq += x * x;
      bassSq += lp * lp;
      midSq += mid * mid;
      highSq += hp * hp;
    }

    const n = Math.max(1, end - start);
    const rms = Math.sqrt(sumSq / n);
    const bass = Math.sqrt(bassSq / n);
    const mid = Math.sqrt(midSq / n);
    const high = Math.sqrt(highSq / n);

    if (rms > maxRms) maxRms = rms;
    if (bass > maxBass) maxBass = bass;
    if (mid > maxMid) maxMid = mid;
    if (high > maxHigh) maxHigh = high;

    rawFrames.push({ rms, bass, mid, high });
  }

  // 归一化到 [0, 1] 并保留 3 位小数减小 JSON 体积
  const frames = rawFrames.map((v) => ({
    rms: +(v.rms / maxRms).toFixed(3),
    bass: +(v.bass / maxBass).toFixed(3),
    mid: +(v.mid / maxMid).toFixed(3),
    high: +(v.high / maxHigh).toFixed(3),
  }));

  // 自动估计 130 BPM 低频重拍相位偏移（毫秒级卡点同步）
  const spb = 60 / 130.0;
  let bestScore = -1;
  let beatOffsetSec = 0;
  for (let off = 0; off < spb; off += 0.005) {
    let score = 0;
    let cnt = 0;
    for (let t = 15 + off; t < Math.min(192, pcm.length / SAMPLE_RATE - 2); t += spb) {
      const idx = Math.round(t * FPS);
      if (idx > 2 && idx < frames.length - 2) {
        const onset = Math.max(0, frames[idx].bass - frames[idx - 2].bass);
        score += onset + frames[idx].bass * 0.4;
        cnt++;
      }
    }
    if (cnt > 0 && score / cnt > bestScore) {
      bestScore = score / cnt;
      beatOffsetSec = +off.toFixed(3);
    }
  }

  const outPath = path.join(PROJECT_ROOT, 'src', 'timeline', 'audio-features.json');
  const payload = {
    sourceFile: audio.filename,
    sampleRate: SAMPLE_RATE,
    fps: FPS,
    totalFrames,
    durationSec: +(pcm.length / SAMPLE_RATE).toFixed(3),
    beatOffsetSec,
    frames,
  };

  fs.writeFileSync(outPath, JSON.stringify(payload));
  console.log(`[AUDIO] 分析完成！总时长 ${payload.durationSec}s (${totalFrames} 帧 @ 60fps) -> ${outPath}`);
}

main().catch((err) => {
  console.error('[AUDIO ERROR]', err);
  process.exit(1);
});
