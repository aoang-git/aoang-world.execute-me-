/**
 * 确定性 MV 渲染核心控制器
 * 无论是在浏览器交互预览还是 Playwright 离线步进导出，都走完全同一条渲染管线
 */

import { STAGE } from './theme.js';
import { computeBeatState, clamp } from './math.js';
import { loadExtractedAssets as fetchExtractedAssets, getExtractedAssets } from './assets.js';
import { getActAt, getLyricAt } from '../timeline/script.js';
import { renderMasterFrame } from '../scenes/index.js';

export class DeterministicRenderer {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', {
      alpha: false,
      willReadFrequently: Boolean(options.willReadFrequently),
    });
    this.fps = Number.isFinite(options.fps) && options.fps > 0 ? options.fps : STAGE.fps;
    const baseDurationSec = STAGE.totalFrames / STAGE.fps;
    this.totalFrames =
      Number.isFinite(options.totalFrames) && options.totalFrames > 0
        ? Math.round(options.totalFrames)
        : Math.max(1, Math.round(baseDurationSec * this.fps));
    this.bpm = options.bpm || STAGE.bpm;
    this.audioFeatures = null;
    this.audioWaveform = null;
    this.extractedAssets = getExtractedAssets();
    this.currentFrame = 0;

    this.setResolution(options.width || STAGE.width, options.height || STAGE.height);
  }

  /**
   * 设置实际输出分辨率（逻辑坐标系始终保持 1920x1080，4K 自动 2x 矢量超采样）
   */
  setResolution(pixelWidth, pixelHeight) {
    this.pixelWidth = pixelWidth;
    this.pixelHeight = pixelHeight;
    this.canvas.width = pixelWidth;
    this.canvas.height = pixelHeight;
    this.scaleX = pixelWidth / STAGE.width;
    this.scaleY = pixelHeight / STAGE.height;
  }

  /**
   * 可选加载音频分析特征 JSON（由 npm run audio:analyze 生成；未分析时避免产生多余 404 控制台报错）
   */
  async loadAudioFeatures(url = '/src/timeline/audio-features.json') {
    try {
      if (url === '/src/timeline/audio-features.json') {
        const probe = await fetch('/api/audio', { cache: 'no-store' }).catch(() => null);
        if (probe && probe.ok) {
          const info = await probe.json().catch(() => null);
          if (info && info.hasAudioFeatures === false) {
            return false;
          }
        }
      }
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) return false;
      const data = await res.json();
      this.audioFeatures = data;
      // 预降采样 180 条实时波形条，供顶部极细暗室波形进度条零开销渲染
      if (Array.isArray(data.frames) && data.frames.length > 0) {
        const bins = 180;
        const wf = new Float32Array(bins);
        const step = data.frames.length / bins;
        for (let b = 0; b < bins; b++) {
          const s = Math.floor(b * step);
          const e = Math.min(data.frames.length, Math.max(s + 1, Math.floor((b + 1) * step)));
          let peak = 0;
          for (let i = s; i < e; i++) {
            const v = data.frames[i]?.rms || 0;
            if (v > peak) peak = v;
          }
          wf[b] = peak;
        }
        this.audioWaveform = wf;
      }
      const audioFps = Number.isFinite(data.fps) && data.fps > 0 ? data.fps : STAGE.fps;
      const audioDurationSec =
        Number.isFinite(data.durationSec) && data.durationSec > 0
          ? data.durationSec
          : Number.isFinite(data.totalFrames) && data.totalFrames > 0
            ? data.totalFrames / audioFps
            : null;
      if (audioDurationSec) {
        this.totalFrames = Math.max(1, Math.round(audioDurationSec * this.fps));
      }
      return true;
    } catch {
      return false;
    }
  }

  /**
   * 按清单加载已提取的纯数学点云 / 傅里叶轮廓资产（由 npm run assets:extract 生成）
   */
  async loadExtractedAssets(manifestUrl = '/src/assets/extracted/manifest.json') {
    this.extractedAssets = await fetchExtractedAssets(manifestUrl);
    return this.extractedAssets;
  }

  getMeta() {
    const loadedAssets = this.extractedAssets
      ? Object.keys(this.extractedAssets).filter((k) => Boolean(this.extractedAssets[k]))
      : [];
    return {
      width: this.pixelWidth,
      height: this.pixelHeight,
      logicalWidth: STAGE.width,
      logicalHeight: STAGE.height,
      fps: this.fps,
      totalFrames: this.totalFrames,
      durationSec: this.totalFrames / this.fps,
      hasAudioFeatures: Boolean(this.audioFeatures),
      loadedAssets,
    };
  }

  /**
   * 渲染指定帧号（绝对确定性入口）
   */
  renderFrame(frameIndex) {
    const safeIdx = Number.isFinite(frameIndex)
      ? Math.floor(frameIndex)
      : frameIndex === Infinity
        ? this.totalFrames - 1
        : 0;
    const frame = clamp(safeIdx, 0, Math.max(0, this.totalFrames - 1));
    this.currentFrame = frame;
    const t = frame / this.fps;

    let audioFrame = null;
    if (this.audioFeatures?.frames?.length) {
      const audioFps = Number.isFinite(this.audioFeatures.fps) && this.audioFeatures.fps > 0 ? this.audioFeatures.fps : STAGE.fps;
      const afIdx = clamp(Math.round(t * audioFps), 0, this.audioFeatures.frames.length - 1);
      audioFrame = this.audioFeatures.frames[afIdx] || null;
    }
    const beat = computeBeatState(t, this.bpm, this.audioFeatures?.beatOffsetSec || 0, audioFrame);
    const act = getActAt(t);
    const localT = Math.max(0, t - act.start);
    const actProgress = clamp(localT / Math.max(0.001, act.end - act.start));
    const lyric = getLyricAt(t);

    const ctx = this.ctx;
    ctx.save();
    ctx.setTransform(this.scaleX, 0, 0, this.scaleY, 0, 0);

    renderMasterFrame(ctx, {
      w: STAGE.width,
      h: STAGE.height,
      frame,
      fps: this.fps,
      t,
      durationSec: this.totalFrames / this.fps,
      beat,
      act,
      localT,
      actProgress,
      lyric,
      audioWaveform: this.audioWaveform,
      audioFeatures: this.audioFeatures,
      assets: this.extractedAssets,
    });

    ctx.restore();

    return { frame, t, act, beat };
  }
}
