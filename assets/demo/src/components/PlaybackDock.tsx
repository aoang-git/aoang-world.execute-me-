import React, { useRef } from 'react';
import {
  Mic,
  Pause,
  Play,
  SkipBack,
  SkipForward,
  Upload,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { FLAT_EFFECT_MODES } from '../data/presets';
import {
  AudioSourceMode,
  BrushMode,
  FlatEffectMode,
  MaskPresetId,
  NeonTheme,
  SymmetryMode,
} from '../types/visualizer';
import { MASK_PRESET_LIST } from '../utils/hexMatrix';

interface PlaybackDockProps {
  isPlaying: boolean;
  isImmersive: boolean;
  isEditingMask: boolean;
  brushMode: BrushMode;
  symmetry: SymmetryMode;
  audioMode: AudioSourceMode;
  effectMode: FlatEffectMode;
  trackTitle: string;
  coverUrl: string;
  activePreset: MaskPresetId;
  currentTime: number;
  duration: number;
  volume: number;
  theme: NeonTheme;
  onTogglePlay: () => void;
  onPrevTrack: () => void;
  onNextTrack: () => void;
  onSeek: (time: number) => void;
  onVolumeChange: (v: number) => void;
  onQuickUploadAudio: (file: File) => void;
  onToggleMic: () => void;
  onOpenAudioTab: () => void;
  onCycleEffectMode: () => void;
}

function formatTime(sec: number): string {
  if (!Number.isFinite(sec) || sec < 0) return '00:00';
  const mins = Math.floor(sec / 60);
  const secs = Math.floor(sec % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const PlaybackDock: React.FC<PlaybackDockProps> = ({
  isPlaying,
  isImmersive,
  isEditingMask,
  brushMode,
  symmetry,
  audioMode,
  effectMode,
  trackTitle,
  coverUrl,
  activePreset,
  currentTime,
  duration,
  volume,
  theme,
  onTogglePlay,
  onPrevTrack,
  onNextTrack,
  onSeek,
  onVolumeChange,
  onQuickUploadAudio,
  onToggleMic,
  onOpenAudioTab,
  onCycleEffectMode,
}) => {
  const fileRef = useRef<HTMLInputElement | null>(null);

  if (isImmersive) return null;

  const presetLabel =
    activePreset === 'custom'
      ? '自定义区域'
      : MASK_PRESET_LIST.find((p) => p.id === activePreset)?.label ?? '全矩阵';

  const effectLabel =
    FLAT_EFFECT_MODES.find((m) => m.id === effectMode)?.name ?? '嵌套几何缩放';

  const symmetryLabel =
    symmetry === 'none' ? '自由' : symmetry === 'mirrorX' ? '左右镜像' : '六向对称';

  const sliderStyle = {
    '--slider-accent': theme.primary,
    '--slider-glow': `rgba(${theme.glowRgb.join(',')}, 0.55)`,
  } as React.CSSProperties;

  return (
    <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-20 w-[min(720px,calc(100vw-2rem))] flex flex-col items-center gap-2 pointer-events-none">
      {/* Subtle Mask Edit Guidance Banner (only when editing) */}
      {isEditingMask && (
        <div className="pointer-events-auto px-3.5 py-1.5 rounded-lg bg-[#0B0F1A]/88 backdrop-blur-md border border-white/12 text-xs text-slate-300 whitespace-nowrap">
          在蜂窝矩阵上点击或拖拽绘制 · 模式：{brushMode === 'paint' ? '涂抹选区' : '橡皮擦除'} · 对称：{symmetryLabel}
        </div>
      )}

      {/* Main Translucent Flat Playback Dock */}
      <div
        className="pointer-events-auto w-full flex items-center gap-3 md:gap-4 px-4 py-2.5 rounded-xl bg-[#0B0F1A]/86 backdrop-blur-xl border border-white/10 shadow-2xl"
        style={sliderStyle}
      >
        {/* Cover Thumbnail & Track Metadata */}
        <div className="flex items-center gap-3 min-w-0 max-w-[205px] md:max-w-[235px] shrink-0">
          <button
            type="button"
            onClick={onOpenAudioTab}
            className="shrink-0 cursor-pointer"
            title="切换音源或封面"
          >
            <img
              src={coverUrl}
              alt={trackTitle}
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full object-cover border border-white/16 bg-slate-900"
            />
          </button>
          <div className="min-w-0">
            <button
              type="button"
              onClick={onOpenAudioTab}
              className="block w-full text-left text-xs font-semibold text-white truncate hover:text-cyan-200 transition-colors cursor-pointer"
            >
              {trackTitle}
            </button>
            <button
              type="button"
              onClick={onCycleEffectMode}
              className="block w-full text-left text-[11px] text-slate-400 hover:text-slate-200 truncate mt-0.5 transition-colors cursor-pointer"
              title="点击快速切换下一个 2D 扁平动效"
            >
              {effectLabel} · {presetLabel}
            </button>
          </div>
        </div>

        {/* Transport Controls & Scrubber */}
        <div className="flex-1 min-w-0 flex flex-col gap-1">
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={onPrevTrack}
              disabled={audioMode !== 'synth'}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/8 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
              aria-label="上一首演示曲"
            >
              <SkipBack className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              className="w-9 h-9 rounded-full flex items-center justify-center transition-transform active:scale-95 cursor-pointer shrink-0"
              style={{
                backgroundColor: theme.primary,
                color: '#060911',
              }}
              aria-label={isPlaying ? '暂停' : '播放'}
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>

            <button
              type="button"
              onClick={onNextTrack}
              disabled={audioMode !== 'synth'}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/8 disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
              aria-label="下一首演示曲"
            >
              <SkipForward className="w-4 h-4" />
            </button>
          </div>

          {audioMode !== 'mic' ? (
            <div className="flex items-center gap-2">
              <span className="font-mono text-[10px] text-slate-400 tabular-nums w-9 text-right shrink-0">
                {formatTime(currentTime)}
              </span>
              <input
                type="range"
                min={0}
                max={Math.max(1, duration)}
                step={0.5}
                value={Math.min(currentTime, duration || 1)}
                onChange={(e) => onSeek(parseFloat(e.target.value))}
                className="hex-slider flex-1 min-w-0"
                aria-label="播放进度"
              />
              <span className="font-mono text-[10px] text-slate-400 tabular-nums w-9 shrink-0">
                {formatTime(duration)}
              </span>
            </div>
          ) : (
            <div className="text-center text-[11px] text-slate-400">
              麦克风实时频谱采集{isPlaying ? '运行中' : '已暂停'}
            </div>
          )}
        </div>

        {/* Quick Actions: Upload, Mic & Volume */}
        <div className="hidden sm:flex items-center gap-1.5 shrink-0">
          <input
            ref={fileRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onQuickUploadAudio(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
            title="上传本地音频"
            aria-label="上传本地音频"
          >
            <Upload className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onToggleMic}
            className={`p-2 rounded-lg transition-colors cursor-pointer ${
              audioMode === 'mic' && isPlaying
                ? 'bg-rose-500/20 text-rose-300'
                : 'text-slate-300 hover:text-white hover:bg-white/8'
            }`}
            title="麦克风实时输入"
            aria-label="麦克风实时输入"
          >
            <Mic className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1.5 pl-1">
            <button
              type="button"
              onClick={() => onVolumeChange(volume > 0 ? 0 : 0.78)}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white transition-colors cursor-pointer"
              aria-label={volume === 0 ? '取消静音' : '静音'}
            >
              {volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={volume}
              onChange={(e) => onVolumeChange(parseFloat(e.target.value))}
              className="hex-slider w-16"
              aria-label="音量"
            />
          </div>
        </div>
      </div>
    </div>
  );
};
