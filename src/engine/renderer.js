/**
 * 确定性 MV 渲染核心控制器
 * 无论是在浏览器交互预览还是 Playwright 离线步进导出，都走完全同一条渲染管线
 */

import { STAGE } from './theme.js';
import { computeBeatState, clamp } from './math.js';
import { getActAt, getLyricAt } from '../timeline/script.js';
import { renderMasterFrame } from '../scenes/index.js';

export class DeterministicRenderer {
  constructor(canvas, options = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.fps = options.fps || STAGE.fps;
    this.totalFrames = options.totalFrames || STAGE.totalFrames;
    this.bpm = options.bpm || STAGE.bpm;
    this.audioFeatures = null;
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
   * 可选加载音频分析特征 JSON（由 npm run audio:analyze 生成）
   */
  async loadAudioFeatures(url = '/src/timeline/audio-features.json') {
    try {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) return false;
      const data = await res.json();
      this.audioFeatures = data;
      if (data.fps) this.fps = data.fps;
      if (data.totalFrames) this.totalFrames = data.totalFrames;
      return true;
    } catch {
      return false;
    }
  }

  getMeta() {
    return {
      width: this.pixelWidth,
      height: this.pixelHeight,
      logicalWidth: STAGE.width,
      logicalHeight: STAGE.height,
      fps: this.fps,
      totalFrames: this.totalFrames,
      durationSec: this.totalFrames / this.fps,
      hasAudioFeatures: Boolean(this.audioFeatures),
    };
  }

  /**
   * 渲染指定帧号（绝对确定性入口）
   */
  renderFrame(frameIndex) {
    const frame = clamp(Math.floor(frameIndex), 0, this.totalFrames - 1);
    this.currentFrame = frame;
    const t = frame / this.fps;

    const audioFrame = this.audioFeatures?.frames?.[frame] || null;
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
      beat,
      act,
      localT,
      actProgress,
      lyric,
    });

    ctx.restore();

    return { frame, t, act, beat };
  }
}
