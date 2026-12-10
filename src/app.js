/**
 * 本地实时预览工作台 + Headless 确定性渲染桥接入口
 */

import { DeterministicRenderer } from './engine/renderer.js';
import { ACTS } from './timeline/script.js';
import { STAGE } from './engine/theme.js';

const params = new URLSearchParams(window.location.search);
const isHeadless = params.get('headless') === '1';
const reqW = parseInt(params.get('w') || String(STAGE.width), 10);
const reqH = parseInt(params.get('h') || String(STAGE.height), 10);
const reqFps = parseInt(params.get('fps') || String(STAGE.fps), 10);

if (isHeadless) {
  document.body.classList.add('headless');
}

const canvas = document.getElementById('stage');
const renderer = new DeterministicRenderer(canvas, {
  width: reqW,
  height: reqH,
  fps: reqFps,
});

// 暴露给 Playwright 离线渲染与审片脚本的统一控制句柄
window.__MV__ = {
  ready: false,
  renderer,
  getMeta: () => renderer.getMeta(),
  seekFrame: (frame) => {
    const info = renderer.renderFrame(frame);
    updateUi(info);
    return { frame: info.frame, t: info.t, act: info.act.id };
  },
  seekTime: (sec) => {
    const frame = Math.round(sec * renderer.fps);
    return window.__MV__.seekFrame(frame);
  },
};

// Studio UI 绑定
const btnPlay = document.getElementById('btnPlay');
const btnPrev = document.getElementById('btnPrev');
const btnNext = document.getElementById('btnNext');
const scrubber = document.getElementById('scrubber');
const telemetry = document.getElementById('telemetry');
const audioStatus = document.getElementById('audioStatus');
const actsBar = document.getElementById('actsBar');

let playing = false;
let rafId = null;
let playStartWall = 0;
let playStartFrame = 0;
let audioEl = null;

function formatTime(sec) {
  const m = Math.floor(sec / 60);
  const s = (sec % 60).toFixed(2).padStart(5, '0');
  return `${String(m).padStart(2, '0')}:${s}`;
}

function updateUi(info) {
  if (isHeadless) return;
  scrubber.value = String(info.frame);
  telemetry.textContent = `F ${String(info.frame).padStart(5, '0')} / ${renderer.totalFrames} | ${formatTime(info.t)}`;
  const btns = actsBar.querySelectorAll('.act-btn');
  btns.forEach((b) => {
    b.classList.toggle('active', b.dataset.actId === info.act.id);
  });
}

function renderAndSync(frame) {
  const info = renderer.renderFrame(frame);
  updateUi(info);
}

function stopPlayback() {
  playing = false;
  if (rafId) cancelAnimationFrame(rafId);
  rafId = null;
  if (audioEl) audioEl.pause();
  if (btnPlay) btnPlay.textContent = '▶ PLAY';
}

function startPlayback() {
  if (playing) return;
  playing = true;
  if (btnPlay) btnPlay.textContent = '⏸ PAUSE';
  playStartFrame = renderer.currentFrame;
  playStartWall = performance.now();

  if (audioEl) {
    audioEl.currentTime = playStartFrame / renderer.fps;
    audioEl.play().catch(() => {});
  }

  const tick = (now) => {
    if (!playing) return;
    let frame;
    if (audioEl && !audioEl.paused && Number.isFinite(audioEl.currentTime)) {
      frame = Math.floor(audioEl.currentTime * renderer.fps);
    } else {
      const elapsedSec = (now - playStartWall) / 1000;
      frame = playStartFrame + Math.floor(elapsedSec * renderer.fps);
    }

    if (frame >= renderer.totalFrames) {
      renderAndSync(renderer.totalFrames - 1);
      stopPlayback();
      return;
    }

    renderAndSync(frame);
    rafId = requestAnimationFrame(tick);
  };
  rafId = requestAnimationFrame(tick);
}

async function init() {
  await renderer.loadAudioFeatures();

  if (!isHeadless) {
    scrubber.max = String(renderer.totalFrames - 1);

    // 构建 8 幕快捷跳转栏
    for (const act of ACTS) {
      const btn = document.createElement('button');
      btn.className = 'act-btn';
      btn.dataset.actId = act.id;
      btn.textContent = `${act.name.split('//')[0].trim()} · ${act.cnTitle}`;
      btn.onclick = () => {
        stopPlayback();
        renderAndSync(Math.round(act.start * renderer.fps));
      };
      actsBar.appendChild(btn);
    }

    // 尝试探测本地 assets/audio/ 是否有原曲
    try {
      const res = await fetch('/api/audio');
      if (res.ok) {
        const data = await res.json();
        if (data.url) {
          audioEl = new Audio(data.url);
          audioEl.preload = 'auto';
          audioStatus.textContent = `AUDIO: ${data.filename}`;
        }
      }
    } catch {
      // 无音频时保持合成节拍模式
    }

    btnPlay.onclick = () => (playing ? stopPlayback() : startPlayback());
    btnPrev.onclick = () => {
      stopPlayback();
      renderAndSync(renderer.currentFrame - 1);
    };
    btnNext.onclick = () => {
      stopPlayback();
      renderAndSync(renderer.currentFrame + 1);
    };
    scrubber.oninput = (e) => {
      stopPlayback();
      renderAndSync(parseInt(e.target.value, 10));
    };

    window.addEventListener('keydown', (e) => {
      if (e.code === 'Space') {
        e.preventDefault();
        playing ? stopPlayback() : startPlayback();
      } else if (e.code === 'ArrowRight') {
        stopPlayback();
        renderAndSync(renderer.currentFrame + (e.shiftKey ? 10 : 1));
      } else if (e.code === 'ArrowLeft') {
        stopPlayback();
        renderAndSync(renderer.currentFrame - (e.shiftKey ? 10 : 1));
      }
    });
  }

  const initTime = parseFloat(params.get('t') || '0');
  renderAndSync(Math.round(initTime * renderer.fps));
  window.__MV__.ready = true;
}

init();
