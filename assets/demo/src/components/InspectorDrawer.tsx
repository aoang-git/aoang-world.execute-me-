import React, { useRef, useState } from 'react';
import {
  BookmarkPlus,
  Eraser,
  Image as ImageIcon,
  Mic,
  MicOff,
  Paintbrush,
  RotateCcw,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  AUTO_COLOR_PRESETS,
  COVER_BORDER_STYLES,
  DEMO_TRACKS,
  FLAT_EFFECT_MODES,
  STATIC_NEON_THEMES,
} from '../data/presets';
import {
  AudioSourceMode,
  BrushMode,
  CoverBorderStyle,
  DemoTrack,
  FlatEffectMode,
  InspectorTab,
  MaskPresetId,
  NeonTheme,
  NeonThemeId,
  SavedMaskPreset,
  SymmetryMode,
  VisualizerSettings,
} from '../types/visualizer';
import { MASK_PRESET_LIST } from '../utils/hexMatrix';

interface InspectorDrawerProps {
  activeTab: InspectorTab;
  theme: NeonTheme;
  coverTheme: NeonTheme;
  themeId: NeonThemeId;
  activePreset: MaskPresetId;
  activeCellCount: number;
  totalCellCount: number;
  isEditingMask: boolean;
  brushMode: BrushMode;
  brushRadius: number;
  symmetry: SymmetryMode;
  savedMasks: SavedMaskPreset[];
  settings: VisualizerSettings;
  audioMode: AudioSourceMode;
  currentDemoTrack: DemoTrack;
  localFileName: string | null;
  customCoverUrl: string | null;
  isPlaying: boolean;
  micError: string | null;
  onClose: () => void;
  onSelectPreset: (preset: Exclude<MaskPresetId, 'custom'>) => void;
  onSetEditingMask: (editing: boolean) => void;
  onSetBrushMode: (mode: BrushMode) => void;
  onSetBrushRadius: (radius: number) => void;
  onSetSymmetry: (sym: SymmetryMode) => void;
  onInvertMask: () => void;
  onClearMask: () => void;
  onFillMask: () => void;
  onSaveCustomMask: (name: string) => void;
  onLoadCustomMask: (preset: SavedMaskPreset) => void;
  onDeleteCustomMask: (id: string) => void;
  onSelectTheme: (id: NeonThemeId) => void;
  onUpdateSettings: (patch: Partial<VisualizerSettings>) => void;
  onResetSettings: () => void;
  onSelectDemoTrack: (track: DemoTrack) => void;
  onUploadAudio: (file: File) => void;
  onUploadCover: (file: File) => void;
  onClearCustomCover: () => void;
  onToggleMic: () => void;
}

function EffectModeGlyph({
  id,
  active,
  primary,
  secondary,
}: {
  id: FlatEffectMode;
  active: boolean;
  primary: string;
  secondary: string;
}) {
  const stroke = active ? primary : 'rgba(203, 213, 225, 0.55)';
  const fillMain = active ? primary : 'rgba(203, 213, 225, 0.25)';
  const fillSub = active ? secondary : 'rgba(148, 163, 184, 0.18)';

  switch (id) {
    case 'nested':
      return (
        <svg viewBox="0 0 36 36" className="w-8 h-8 shrink-0" aria-hidden="true">
          <polygon
            points="31,18 24.5,29.3 11.5,29.3 5,18 11.5,6.7 24.5,6.7"
            fill="none"
            stroke={stroke}
            strokeWidth="1.3"
            opacity="0.6"
          />
          <polygon
            points="25.5,18 21.75,24.5 14.25,24.5 10.5,18 14.25,11.5 21.75,11.5"
            fill={fillMain}
            opacity="0.85"
          />
          <circle cx="18" cy="18" r="2.1" fill="#070A12" />
        </svg>
      );
    case 'trisplit':
      return (
        <svg viewBox="0 0 36 36" className="w-8 h-8 shrink-0" aria-hidden="true">
          <polygon points="18,18 31,18 24.5,29.3" fill={fillMain} opacity="0.9" />
          <polygon points="18,18 24.5,29.3 11.5,29.3" fill={fillSub} opacity="0.7" />
          <polygon points="18,18 11.5,6.7 24.5,6.7" fill={fillMain} opacity="0.55" />
          <polygon
            points="31,18 24.5,29.3 11.5,29.3 5,18 11.5,6.7 24.5,6.7"
            fill="none"
            stroke={stroke}
            strokeWidth="1.2"
            opacity="0.75"
          />
        </svg>
      );
    case 'ripple':
      return (
        <svg viewBox="0 0 36 36" className="w-8 h-8 shrink-0" aria-hidden="true">
          <polygon
            points="32,18 25,30.1 11,30.1 4,18 11,5.9 25,5.9"
            fill="none"
            stroke={stroke}
            strokeWidth="1.2"
            opacity="0.4"
          />
          <polygon
            points="27,18 22.5,25.8 13.5,25.8 9,18 13.5,10.2 22.5,10.2"
            fill="none"
            stroke={stroke}
            strokeWidth="1.6"
            opacity="0.85"
          />
          <polygon
            points="22,18 20,21.5 16,21.5 14,18 16,14.5 20,14.5"
            fill={fillMain}
          />
        </svg>
      );
    case 'circuit':
      return (
        <svg viewBox="0 0 36 36" className="w-8 h-8 shrink-0" aria-hidden="true">
          <polygon
            points="30,18 24,28.4 12,28.4 6,18 12,7.6 24,7.6"
            fill="none"
            stroke={stroke}
            strokeWidth="1"
            opacity="0.28"
          />
          <polyline
            points="12,7.6 24,7.6 30,18 24,28.4"
            fill="none"
            stroke={stroke}
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="24" cy="28.4" r="2.4" fill={fillMain} />
          <circle cx="12" cy="7.6" r="1.8" fill={fillSub} />
        </svg>
      );
    case 'flat':
    default:
      return (
        <svg viewBox="0 0 36 36" className="w-8 h-8 shrink-0" aria-hidden="true">
          <polygon
            points="30,18 24,28.4 12,28.4 6,18 12,7.6 24,7.6"
            fill={fillMain}
            opacity="0.82"
          />
          <circle cx="18" cy="18" r="2.2" fill="#FFFFFF" opacity="0.85" />
        </svg>
      );
  }
}

function CoverBorderGlyph({
  id,
  active,
  primary,
  secondary,
}: {
  id: CoverBorderStyle;
  active: boolean;
  primary: string;
  secondary: string;
}) {
  const stroke = active ? primary : 'rgba(203, 213, 225, 0.65)';
  const sub = active ? secondary : 'rgba(148, 163, 184, 0.45)';

  switch (id) {
    case 'waterWave':
      return (
        <svg viewBox="0 0 36 36" className="w-7 h-7 shrink-0" aria-hidden="true">
          <path
            d="M18 5 C25 5 30 10.5 29.5 18 C29 25.5 23.5 31 16.5 30.2 C10 29.4 4.2 24.5 5 17.5 C5.8 10.5 11 5 18 5 Z"
            fill={sub}
            opacity="0.34"
            stroke={sub}
            strokeWidth="1"
          />
          <path
            d="M18.5 7 C24.5 7.4 28.5 12 28 18.2 C27.5 24 22.8 29 17 28.8 C11.5 28.5 7.2 23.5 7.8 17.8 C8.4 12 12.5 6.6 18.5 7 Z"
            fill={stroke}
            opacity="0.28"
            stroke={stroke}
            strokeWidth="1.1"
          />
          <circle cx="18" cy="18" r="7.5" fill="#0B101C" stroke={stroke} strokeWidth="1.2" />
          <circle cx="8" cy="9" r="1.4" fill={stroke} opacity="0.7" />
          <circle cx="29" cy="11" r="1.2" fill={sub} opacity="0.7" />
        </svg>
      );
    case 'particleRing':
      return (
        <svg viewBox="0 0 36 36" className="w-7 h-7 shrink-0" aria-hidden="true">
          <circle cx="18" cy="18" r="7.2" fill="#0B101C" stroke={stroke} strokeWidth="1" opacity="0.7" />
          <circle cx="18" cy="18" r="10" fill="none" stroke={stroke} strokeWidth="0.8" opacity="0.55" />
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => {
            const a = (i / 12) * Math.PI * 2;
            const boost = i === 6 ? 3.8 : i === 5 || i === 7 ? 2.1 : 0;
            const r = 12.4 + boost;
            return (
              <circle
                key={i}
                cx={18 + Math.cos(a) * r}
                cy={18 + Math.sin(a) * r}
                r={boost > 2 ? 1.35 : 1.0}
                fill={boost > 0 ? stroke : sub}
              />
            );
          })}
        </svg>
      );
    case 'equalizer':
      return (
        <svg viewBox="0 0 36 36" className="w-7 h-7 shrink-0" aria-hidden="true">
          <circle cx="18" cy="18" r="7.5" fill="#0B101C" stroke={stroke} strokeWidth="1" opacity="0.65" />
          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((i) => {
            const a = (i / 12) * Math.PI * 2;
            const len = i === 6 ? 5.2 : i === 5 || i === 7 ? 3.5 : i === 8 ? 2.2 : 0.4;
            const r1 = 10.8;
            const r2 = r1 + len;
            return (
              <line
                key={i}
                x1={18 + Math.cos(a) * r1}
                y1={18 + Math.sin(a) * r1}
                x2={18 + Math.cos(a) * r2}
                y2={18 + Math.sin(a) * r2}
                stroke={len > 1 ? stroke : sub}
                strokeWidth="1.7"
                strokeLinecap="round"
              />
            );
          })}
        </svg>
      );
    case 'hexagon':
    default:
      return (
        <svg viewBox="0 0 36 36" className="w-7 h-7 shrink-0" aria-hidden="true">
          <polygon
            points="18,4 30.1,11 30.1,25 18,32 5.9,25 5.9,11"
            fill="#0B101C"
            stroke={stroke}
            strokeWidth="1.4"
          />
          <circle cx="18" cy="18" r="7.6" fill="none" stroke={sub} strokeWidth="1.3" />
        </svg>
      );
  }
}

function PresetSilhouette({
  id,
  active,
  color,
}: {
  id: Exclude<MaskPresetId, 'custom'>;
  active: boolean;
  color: string;
}) {
  const stroke = active ? color : 'rgba(203, 213, 225, 0.72)';
  const fill = active ? `${color}28` : 'rgba(255, 255, 255, 0.04)';

  switch (id) {
    case 'star':
      return (
        <svg viewBox="0 0 32 32" className="w-6 h-6" aria-hidden="true">
          <polygon
            points="16,3 19.7,11.2 28.6,12.1 21.9,18 23.8,26.8 16,22.2 8.2,26.8 10.1,18 3.4,12.1 12.3,11.2"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'heart':
      return (
        <svg viewBox="0 0 32 32" className="w-6 h-6" aria-hidden="true">
          <path
            d="M16 26.5 C16 26.5 5.5 19.6 5.5 12.2 C5.5 8.5 8.4 6 11.7 6 C13.8 6 15.2 7.1 16 8.5 C16.8 7.1 18.2 6 20.3 6 C23.6 6 26.5 8.5 26.5 12.2 C26.5 19.6 16 26.5 16 26.5 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'hexagram':
      return (
        <svg viewBox="0 0 32 32" className="w-6 h-6" aria-hidden="true">
          <polygon
            points="16,4 26.4,22 5.6,22"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <polygon
            points="16,28 5.6,10 26.4,10"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'ring':
      return (
        <svg viewBox="0 0 32 32" className="w-6 h-6" aria-hidden="true">
          <circle cx="16" cy="16" r="11.5" fill="none" stroke={stroke} strokeWidth="1.6" />
          <circle cx="16" cy="16" r="6.5" fill={fill} stroke={stroke} strokeWidth="1.5" />
        </svg>
      );
    case 'butterfly':
      return (
        <svg viewBox="0 0 32 32" className="w-6 h-6" aria-hidden="true">
          <path
            d="M15 15 C11 7 4 7 4.5 13.5 C5 17 9 18 13 17.5 C9 19 6 22 8.5 25 C11 27 14 23 15 19 M17 15 C21 7 28 7 27.5 13.5 C27 17 23 18 19 17.5 C23 19 26 22 23.5 25 C21 27 18 23 17 19"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'diamond':
      return (
        <svg viewBox="0 0 32 32" className="w-6 h-6" aria-hidden="true">
          <polygon
            points="16,4 28,16 16,28 4,16"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 'wave':
      return (
        <svg viewBox="0 0 32 32" className="w-6 h-6" aria-hidden="true">
          <path
            d="M3 16 Q9.5 7 16 16 T29 16 Q22.5 25 16 16 T3 16 Z"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.5"
          />
        </svg>
      );
    case 'full':
    default:
      return (
        <svg viewBox="0 0 32 32" className="w-6 h-6" aria-hidden="true">
          <polygon
            points="16,3.5 27,9.8 27,22.2 16,28.5 5,22.2 5,9.8"
            fill={fill}
            stroke={stroke}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <circle cx="16" cy="16" r="4.2" fill="none" stroke={stroke} strokeWidth="1.4" />
        </svg>
      );
  }
}

export const InspectorDrawer: React.FC<InspectorDrawerProps> = ({
  activeTab,
  theme,
  coverTheme,
  themeId,
  activePreset,
  activeCellCount,
  totalCellCount,
  isEditingMask,
  brushMode,
  brushRadius,
  symmetry,
  savedMasks,
  settings,
  audioMode,
  currentDemoTrack,
  localFileName,
  customCoverUrl,
  isPlaying,
  micError,
  onClose,
  onSelectPreset,
  onSetEditingMask,
  onSetBrushMode,
  onSetBrushRadius,
  onSetSymmetry,
  onInvertMask,
  onClearMask,
  onFillMask,
  onSaveCustomMask,
  onLoadCustomMask,
  onDeleteCustomMask,
  onSelectTheme,
  onUpdateSettings,
  onResetSettings,
  onSelectDemoTrack,
  onUploadAudio,
  onUploadCover,
  onClearCustomCover,
  onToggleMic,
}) => {
  const [maskName, setMaskName] = useState('');
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  if (!activeTab) return null;

  const sliderStyle = {
    '--slider-accent': theme.primary,
    '--slider-glow': `rgba(${theme.glowRgb.join(',')}, 0.55)`,
  } as React.CSSProperties;

  const currentEffectMeta =
    FLAT_EFFECT_MODES.find((m) => m.id === settings.effectMode) ?? FLAT_EFFECT_MODES[0];

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = maskName.trim();
    if (!trimmed) return;
    onSaveCustomMask(trimmed);
    setMaskName('');
  };

  return (
    <aside
      className="fixed top-[72px] right-5 bottom-[96px] z-20 w-[340px] max-w-[calc(100vw-2.5rem)] flex flex-col rounded-xl bg-[#0B0F1A]/88 backdrop-blur-xl border border-white/10 shadow-2xl overflow-hidden"
      aria-label="控制面板"
    >
      {/* Drawer Header */}
      <div className="flex items-center justify-between px-5 py-4 border-b border-white/8 shrink-0">
        <div>
          <h2 className="font-display text-base font-semibold text-white tracking-wide">
            {activeTab === 'effect' && '2D 扁平动效模式'}
            {activeTab === 'mask' && '蜂窝区域限定'}
            {activeTab === 'theme' && '配色与矩阵参数'}
            {activeTab === 'audio' && '音频与封面管理'}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
            {activeTab === 'effect' && `当前：${currentEffectMeta.name}`}
            {activeTab === 'mask' && `已激活 ${activeCellCount} / ${totalCellCount} 个六角单元`}
            {activeTab === 'theme' &&
              (settings.autoColorMode !== 'off'
                ? `自动渐变 · ${
                    AUTO_COLOR_PRESETS.find((p) => p.id === settings.autoColorMode)?.name ?? ''
                  }`
                : `${theme.name} · ${theme.subtitle}`)}
            {activeTab === 'audio' &&
              (audioMode === 'synth'
                ? '内置多轨合成演示曲'
                : audioMode === 'file'
                ? '本地上传音频播放'
                : '麦克风实时拾音')}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/8 transition-colors cursor-pointer"
          aria-label="关闭面板"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto hex-scroll px-5 py-4 space-y-6">
        {/* ==================== FLAT EFFECT MODE TAB ==================== */}
        {activeTab === 'effect' && (
          <>
            <section className="space-y-2.5">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-300">选择平面触发效果</h3>
                <span className="text-xs text-slate-500">5 种现代扁平动效</span>
              </div>

              <div className="space-y-2">
                {FLAT_EFFECT_MODES.map((mode) => {
                  const selected = settings.effectMode === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => onUpdateSettings({ effectMode: mode.id })}
                      className={`w-full flex items-center gap-3 p-3 rounded-lg border text-left transition-all cursor-pointer ${
                        selected
                          ? 'bg-white/10 text-white'
                          : 'bg-white/[0.025] border-white/8 text-slate-300 hover:bg-white/[0.06]'
                      }`}
                      style={selected ? { borderColor: theme.primary } : undefined}
                    >
                      <EffectModeGlyph
                        id={mode.id}
                        active={selected}
                        primary={theme.primary}
                        secondary={theme.secondary}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-white">{mode.name}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5 leading-snug">
                          {mode.shortDesc}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="space-y-3 pt-4 border-t border-white/8">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-300">封面边框皮肤</h3>
                <span className="text-xs text-slate-500">4 套可换皮肤</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {COVER_BORDER_STYLES.map((skin) => {
                  const selected = settings.coverBorderStyle === skin.id;
                  return (
                    <button
                      key={skin.id}
                      type="button"
                      onClick={() => onUpdateSettings({ coverBorderStyle: skin.id })}
                      className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                        selected
                          ? 'bg-white/10 text-white'
                          : 'bg-white/[0.025] border-white/8 text-slate-300 hover:bg-white/[0.06]'
                      }`}
                      style={selected ? { borderColor: theme.primary } : undefined}
                    >
                      <CoverBorderGlyph
                        id={skin.id}
                        active={selected}
                        primary={theme.primary}
                        secondary={theme.secondary}
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-white truncate">{skin.name}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="space-y-4 pt-4 border-t border-white/8" style={sliderStyle}>
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-300">双层缩放与封面定位</h3>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateSettings({
                      hexScale: 1.0,
                      coverScale: 1.0,
                      coverOffsetX: 0,
                      coverOffsetY: 0,
                    })
                  }
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  居中复位
                </button>
              </div>
              <p className="text-[11px] text-slate-500 leading-snug -mt-2">
                上层封面可直接拖拽移动，流光与波纹始终从封面中心向外扩散。
              </p>

              <SliderControl
                label="底层蜂窝缩放"
                value={settings.hexScale}
                min={0.6}
                max={1.8}
                step={0.05}
                display={`${settings.hexScale.toFixed(2)}x`}
                onChange={(v) => onUpdateSettings({ hexScale: v })}
              />

              <SliderControl
                label="上层封面缩放"
                value={settings.coverScale}
                min={0.5}
                max={1.8}
                step={0.05}
                display={`${settings.coverScale.toFixed(2)}x`}
                onChange={(v) => onUpdateSettings({ coverScale: v })}
              />

              <SliderControl
                label="封面水平位置 (X)"
                value={settings.coverOffsetX}
                min={-0.42}
                max={0.42}
                step={0.01}
                display={`${settings.coverOffsetX >= 0 ? '+' : ''}${Math.round(
                  settings.coverOffsetX * 100
                )}%`}
                onChange={(v) => onUpdateSettings({ coverOffsetX: v })}
              />

              <SliderControl
                label="封面垂直位置 (Y)"
                value={settings.coverOffsetY}
                min={-0.38}
                max={0.38}
                step={0.01}
                display={`${settings.coverOffsetY >= 0 ? '+' : ''}${Math.round(
                  settings.coverOffsetY * 100
                )}%`}
                onChange={(v) => onUpdateSettings({ coverOffsetY: v })}
              />
            </section>

            <section className="space-y-4 pt-4 border-t border-white/8" style={sliderStyle}>
              <h3 className="text-xs font-semibold text-slate-300">律动与矩阵微调</h3>

              <SliderControl
                label="远距离衰减（扩散范围）"
                value={settings.radialDecay}
                min={0.2}
                max={2.5}
                step={0.05}
                display={`${settings.radialDecay.toFixed(2)}`}
                onChange={(v) => onUpdateSettings({ radialDecay: v })}
              />

              <SliderControl
                label="熄灭 / 激活阈值"
                value={settings.ignitionThreshold}
                min={0.06}
                max={0.5}
                step={0.02}
                display={`${Math.round(settings.ignitionThreshold * 100)}%`}
                onChange={(v) => onUpdateSettings({ ignitionThreshold: v })}
              />

              <SliderControl
                label="动态反差（快节奏分离度）"
                value={settings.dynamicContrast}
                min={1.0}
                max={3.0}
                step={0.1}
                display={`${settings.dynamicContrast.toFixed(1)}`}
                onChange={(v) => onUpdateSettings({ dynamicContrast: v })}
              />

              <SliderControl
                label="统一网格间距"
                value={settings.gridGap}
                min={2}
                max={8}
                step={0.5}
                display={`${settings.gridGap.toFixed(1)} px`}
                onChange={(v) => onUpdateSettings({ gridGap: v })}
              />

              <SliderControl
                label="矩阵边框透明度"
                value={settings.borderOpacity}
                min={0.02}
                max={0.25}
                step={0.01}
                display={`${Math.round(settings.borderOpacity * 100)}%`}
                onChange={(v) => onUpdateSettings({ borderOpacity: v })}
              />

              <SliderControl
                label="平面柔光强度"
                value={settings.glowIntensity}
                min={0}
                max={1.0}
                step={0.05}
                display={`${Math.round(settings.glowIntensity * 100)}%`}
                onChange={(v) => onUpdateSettings({ glowIntensity: v })}
              />
            </section>
          </>
        )}

        {/* ==================== MASK TAB ==================== */}
        {activeTab === 'mask' && (
          <>
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-300">预设图形区域</h3>
                <span className="text-xs text-slate-500">仅选区内触发</span>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {MASK_PRESET_LIST.map((preset) => {
                  const isActive = activePreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onSelectPreset(preset.id)}
                      className={`flex flex-col items-center justify-center gap-1.5 py-2.5 px-1.5 rounded-lg border text-xs transition-all cursor-pointer ${
                        isActive
                          ? 'bg-white/10 text-white'
                          : 'bg-white/[0.03] border-white/8 text-slate-300 hover:bg-white/[0.07] hover:text-white'
                      }`}
                      style={isActive ? { borderColor: theme.primary } : undefined}
                    >
                      <PresetSilhouette id={preset.id} active={isActive} color={theme.primary} />
                      <span className="whitespace-nowrap text-[11px] font-medium">{preset.label}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="space-y-3.5 pt-4 border-t border-white/8">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-300">自由画笔涂抹</h3>
                <button
                  type="button"
                  onClick={() => onSetEditingMask(!isEditingMask)}
                  className="text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
                  style={{ color: isEditingMask ? theme.primary : '#94A3B8' }}
                >
                  {isEditingMask ? '绘制已开启' : '点击开启绘制'}
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-white/[0.04] border border-white/8">
                <button
                  type="button"
                  onClick={() => {
                    onSetBrushMode('paint');
                    if (!isEditingMask) onSetEditingMask(true);
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isEditingMask && brushMode === 'paint'
                      ? 'bg-white/14 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Paintbrush className="w-3.5 h-3.5" />
                  点选涂抹
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onSetBrushMode('erase');
                    if (!isEditingMask) onSetEditingMask(true);
                  }}
                  className={`flex items-center justify-center gap-1.5 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                    isEditingMask && brushMode === 'erase'
                      ? 'bg-rose-500/25 text-rose-200'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Eraser className="w-3.5 h-3.5" />
                  橡皮擦除
                </button>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>画笔范围</span>
                  <span className="tabular-nums text-slate-200">
                    {brushRadius === 1 ? '单格精细' : brushRadius === 2 ? '中簇 7 格' : '广域 19 格'}
                  </span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {[
                    { r: 1, label: '单格' },
                    { r: 2, label: '中簇' },
                    { r: 3, label: '广域' },
                  ].map((opt) => (
                    <button
                      key={opt.r}
                      type="button"
                      onClick={() => onSetBrushRadius(opt.r)}
                      className={`py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                        brushRadius === opt.r
                          ? 'bg-white/12 border-white/25 text-white'
                          : 'bg-white/[0.02] border-white/8 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs text-slate-400 block">对称辅助</span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'none', label: '自由绘制' },
                      { id: 'mirrorX', label: '左右镜像' },
                      { id: 'radial6', label: '六向万花筒' },
                    ] as Array<{ id: SymmetryMode; label: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onSetSymmetry(opt.id)}
                      className={`py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer whitespace-nowrap ${
                        symmetry === opt.id
                          ? 'bg-white/12 border-white/25 text-white'
                          : 'bg-white/[0.02] border-white/8 text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1">
                <button
                  type="button"
                  onClick={onFillMask}
                  className="py-1.5 rounded-md text-xs font-medium text-slate-300 bg-white/[0.04] hover:bg-white/[0.09] border border-white/8 transition-colors cursor-pointer whitespace-nowrap"
                >
                  全部选中
                </button>
                <button
                  type="button"
                  onClick={onInvertMask}
                  className="py-1.5 rounded-md text-xs font-medium text-slate-300 bg-white/[0.04] hover:bg-white/[0.09] border border-white/8 transition-colors cursor-pointer whitespace-nowrap"
                >
                  反选区域
                </button>
                <button
                  type="button"
                  onClick={onClearMask}
                  className="py-1.5 rounded-md text-xs font-medium text-rose-300/90 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 transition-colors cursor-pointer whitespace-nowrap"
                >
                  清空矩阵
                </button>
              </div>
            </section>

            <section className="space-y-3 pt-4 border-t border-white/8">
              <h3 className="text-xs font-semibold text-slate-300">保存自定义方案</h3>
              <form onSubmit={handleSave} className="flex gap-2">
                <input
                  type="text"
                  value={maskName}
                  onChange={(e) => setMaskName(e.target.value)}
                  maxLength={20}
                  placeholder="输入方案名称，如 极简皇冠"
                  className="flex-1 min-w-0 px-3 py-2 text-xs text-white placeholder-slate-500 bg-white/[0.05] border border-white/12 rounded-lg focus:outline-none focus:border-cyan-400/60"
                />
                <button
                  type="submit"
                  disabled={!maskName.trim() || activeCellCount === 0}
                  className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: theme.primary,
                    color: '#060911',
                  }}
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  保存
                </button>
              </form>

              {savedMasks.length === 0 ? (
                <p className="text-xs text-slate-500 leading-relaxed">
                  暂无已保存方案。在矩阵上涂抹出专属形状后，输入名称即可本地保存并随时切换。
                </p>
              ) : (
                <div className="space-y-1.5">
                  {savedMasks.map((preset) => (
                    <div
                      key={preset.id}
                      className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] border border-white/8 transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => onLoadCustomMask(preset)}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <div className="text-xs font-medium text-slate-100 truncate">
                          {preset.name}
                        </div>
                        <div className="text-[11px] text-slate-400 tabular-nums">
                          {preset.keys.length} 个单元
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCustomMask(preset.id)}
                        className="p-1.5 rounded-md text-slate-500 hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer shrink-0"
                        aria-label={`删除 ${preset.name}`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        {/* ==================== THEME & PARAMETERS TAB ==================== */}
        {activeTab === 'theme' && (
          <>
            {/* Automatic Color Morphing Journeys */}
            <section className="space-y-3" style={sliderStyle}>
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-300">自动色彩渐变</h3>
                {settings.autoColorMode !== 'off' ? (
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ autoColorMode: 'off' })}
                    className="text-xs text-slate-400 hover:text-white transition-colors cursor-pointer"
                  >
                    切回固定配色
                  </button>
                ) : (
                  <span className="text-xs text-slate-500">已关闭</span>
                )}
              </div>

              <div className="space-y-2">
                {AUTO_COLOR_PRESETS.map((preset) => {
                  const selected = settings.autoColorMode === preset.id;
                  const gradientPreview =
                    preset.id === 'coverDrift'
                      ? `linear-gradient(90deg, ${coverTheme.primary}, ${coverTheme.secondary}, ${coverTheme.accent}, ${coverTheme.primary})`
                      : preset.previewGradient;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() =>
                        onUpdateSettings({
                          autoColorMode: selected ? 'off' : preset.id,
                        })
                      }
                      className={`w-full flex flex-col gap-2 p-3 rounded-lg border text-left transition-all cursor-pointer ${
                        selected
                          ? 'bg-white/10 text-white'
                          : 'bg-white/[0.025] border-white/8 text-slate-300 hover:bg-white/[0.06]'
                      }`}
                      style={selected ? { borderColor: theme.primary } : undefined}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-white">{preset.name}</span>
                        <span className="text-[11px] text-slate-400">
                          {selected ? '运行中' : '启用'}
                        </span>
                      </div>
                      <div
                        className="w-full h-1.5 rounded-full opacity-90"
                        style={{ background: gradientPreview }}
                      />
                      <div className="text-[11px] text-slate-400 leading-snug">
                        {preset.subtitle}
                      </div>
                    </button>
                  );
                })}
              </div>

              {settings.autoColorMode !== 'off' && (
                <div className="pt-1">
                  <SliderControl
                    label="色彩渐变速度"
                    value={settings.colorCycleSpeed}
                    min={0.2}
                    max={2.5}
                    step={0.1}
                    display={`${settings.colorCycleSpeed.toFixed(1)}x`}
                    onChange={(v) => onUpdateSettings({ colorCycleSpeed: v })}
                  />
                </div>
              )}
            </section>

            {/* Fixed Static & Cover Palettes */}
            <section className="space-y-3 pt-4 border-t border-white/8">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-300">固定扁平配色</h3>
                <span className="text-xs text-slate-500">点击即锁定单套配色</span>
              </div>
              <div className="space-y-2">
                {[coverTheme, ...(Object.values(STATIC_NEON_THEMES) as NeonTheme[])].map((t) => {
                  const selected = settings.autoColorMode === 'off' && t.id === themeId;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        onSelectTheme(t.id);
                        if (settings.autoColorMode !== 'off') {
                          onUpdateSettings({ autoColorMode: 'off' });
                        }
                      }}
                      className={`w-full flex items-center justify-between gap-3 p-3 rounded-lg border text-left transition-all cursor-pointer ${
                        selected
                          ? 'bg-white/10 text-white'
                          : 'bg-white/[0.03] border-white/8 text-slate-300 hover:bg-white/[0.06]'
                      }`}
                      style={selected ? { borderColor: t.primary } : undefined}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white">{t.name}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5 truncate">{t.subtitle}</div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <span
                          className="w-3.5 h-3.5 rounded-sm"
                          style={{ backgroundColor: t.primary }}
                        />
                        <span
                          className="w-3.5 h-3.5 rounded-sm"
                          style={{ backgroundColor: t.secondary }}
                        />
                        <span
                          className="w-3.5 h-3.5 rounded-sm"
                          style={{ backgroundColor: t.accent }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="space-y-4 pt-4 border-t border-white/8" style={sliderStyle}>
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-300">细粒度视觉参数</h3>
                <button
                  type="button"
                  onClick={onResetSettings}
                  className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  重置
                </button>
              </div>

              <SliderControl
                label="底层蜂窝缩放"
                value={settings.hexScale}
                min={0.6}
                max={1.8}
                step={0.05}
                display={`${settings.hexScale.toFixed(2)}x`}
                onChange={(v) => onUpdateSettings({ hexScale: v })}
              />

              <SliderControl
                label="上层封面缩放"
                value={settings.coverScale}
                min={0.5}
                max={1.8}
                step={0.05}
                display={`${settings.coverScale.toFixed(2)}x`}
                onChange={(v) => onUpdateSettings({ coverScale: v })}
              />

              <SliderControl
                label="封面水平位置 (X)"
                value={settings.coverOffsetX}
                min={-0.42}
                max={0.42}
                step={0.01}
                display={`${settings.coverOffsetX >= 0 ? '+' : ''}${Math.round(
                  settings.coverOffsetX * 100
                )}%`}
                onChange={(v) => onUpdateSettings({ coverOffsetX: v })}
              />

              <SliderControl
                label="封面垂直位置 (Y)"
                value={settings.coverOffsetY}
                min={-0.38}
                max={0.38}
                step={0.01}
                display={`${settings.coverOffsetY >= 0 ? '+' : ''}${Math.round(
                  settings.coverOffsetY * 100
                )}%`}
                onChange={(v) => onUpdateSettings({ coverOffsetY: v })}
              />

              <SliderControl
                label="统一网格间距"
                value={settings.gridGap}
                min={2}
                max={8}
                step={0.5}
                display={`${settings.gridGap.toFixed(1)} px`}
                onChange={(v) => onUpdateSettings({ gridGap: v })}
              />

              <SliderControl
                label="矩阵边框透明度"
                value={settings.borderOpacity}
                min={0.02}
                max={0.25}
                step={0.01}
                display={`${Math.round(settings.borderOpacity * 100)}%`}
                onChange={(v) => onUpdateSettings({ borderOpacity: v })}
              />

              <SliderControl
                label="自动增益灵敏度"
                value={settings.sensitivity}
                min={0.5}
                max={2.0}
                step={0.05}
                display={`${settings.sensitivity.toFixed(2)}x`}
                onChange={(v) => onUpdateSettings({ sensitivity: v })}
              />

              <SliderControl
                label="远距离衰减（扩散范围）"
                value={settings.radialDecay}
                min={0.2}
                max={2.5}
                step={0.05}
                display={`${settings.radialDecay.toFixed(2)}`}
                onChange={(v) => onUpdateSettings({ radialDecay: v })}
              />

              <SliderControl
                label="熄灭 / 激活阈值"
                value={settings.ignitionThreshold}
                min={0.06}
                max={0.5}
                step={0.02}
                display={`${Math.round(settings.ignitionThreshold * 100)}%`}
                onChange={(v) => onUpdateSettings({ ignitionThreshold: v })}
              />

              <SliderControl
                label="动态反差（压暗静息 / 突出峰值）"
                value={settings.dynamicContrast}
                min={1.0}
                max={3.0}
                step={0.1}
                display={`${settings.dynamicContrast.toFixed(1)}`}
                onChange={(v) => onUpdateSettings({ dynamicContrast: v })}
              />

              <SliderControl
                label="平面柔光强度"
                value={settings.glowIntensity}
                min={0}
                max={1.0}
                step={0.05}
                display={`${Math.round(settings.glowIntensity * 100)}%`}
                onChange={(v) => onUpdateSettings({ glowIntensity: v })}
              />

              <SliderControl
                label="几何微粒密度"
                value={settings.particleDensity}
                min={0}
                max={1.5}
                step={0.1}
                display={`${Math.round(settings.particleDensity * 100)}%`}
                onChange={(v) => onUpdateSettings({ particleDensity: v })}
              />

              <SliderControl
                label="中心封面转速"
                value={settings.coverSpinSpeed}
                min={0}
                max={2.0}
                step={0.1}
                display={`${settings.coverSpinSpeed.toFixed(1)}x`}
                onChange={(v) => onUpdateSettings({ coverSpinSpeed: v })}
              />
            </section>
          </>
        )}

        {/* ==================== AUDIO & COVER TAB ==================== */}
        {activeTab === 'audio' && (
          <>
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-300">内置电子演示曲</h3>
                <span className="text-xs text-slate-500">Web Audio 实时合成</span>
              </div>
              <div className="space-y-2">
                {DEMO_TRACKS.map((track) => {
                  const selected = audioMode === 'synth' && currentDemoTrack.id === track.id;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => onSelectDemoTrack(track)}
                      className={`w-full flex items-center gap-3 p-2.5 rounded-lg border text-left transition-all cursor-pointer ${
                        selected
                          ? 'bg-white/10 text-white'
                          : 'bg-white/[0.03] border-white/8 text-slate-300 hover:bg-white/[0.07]'
                      }`}
                      style={selected ? { borderColor: theme.primary } : undefined}
                    >
                      <img
                        src={track.coverUrl}
                        alt={track.title}
                        referrerPolicy="no-referrer"
                        className="w-11 h-11 rounded-md object-cover shrink-0 border border-white/12 bg-slate-900"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-semibold text-white truncate">{track.title}</div>
                        <div className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                          {track.bpm} BPM · {track.artist}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="space-y-3 pt-4 border-t border-white/8">
              <h3 className="text-xs font-semibold text-slate-300">本地音乐文件</h3>
              <input
                ref={audioInputRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onUploadAudio(f);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => audioInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-xs font-medium text-slate-100 bg-white/[0.05] hover:bg-white/[0.1] border border-dashed border-white/20 transition-colors cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                上传本地音频（MP3 / WAV / FLAC）
              </button>
              {localFileName && (
                <p className="text-xs text-slate-400 truncate">当前文件：{localFileName}</p>
              )}
            </section>

            <section className="space-y-3 pt-4 border-t border-white/8">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-300">中心圆形旋转封面</h3>
                {customCoverUrl && (
                  <button
                    type="button"
                    onClick={onClearCustomCover}
                    className="text-xs text-slate-400 hover:text-white transition-colors cursor-pointer"
                  >
                    恢复默认
                  </button>
                )}
              </div>
              <input
                ref={coverInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) onUploadCover(f);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => coverInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-xs font-medium text-slate-200 bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 transition-colors cursor-pointer"
              >
                <ImageIcon className="w-4 h-4" />
                上传自定义唱片封面图
              </button>

              <div className="pt-1 space-y-2">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>封面边框皮肤</span>
                  <span className="text-[11px] text-slate-500">
                    {COVER_BORDER_STYLES.find((s) => s.id === settings.coverBorderStyle)?.name}
                  </span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {COVER_BORDER_STYLES.map((skin) => {
                    const selected = settings.coverBorderStyle === skin.id;
                    return (
                      <button
                        key={skin.id}
                        type="button"
                        onClick={() => onUpdateSettings({ coverBorderStyle: skin.id })}
                        className={`flex flex-col items-center gap-1 py-2 px-1 rounded-lg border text-[11px] font-medium transition-all cursor-pointer ${
                          selected
                            ? 'bg-white/10 text-white'
                            : 'bg-white/[0.025] border-white/8 text-slate-400 hover:bg-white/[0.06] hover:text-slate-200'
                        }`}
                        style={selected ? { borderColor: theme.primary } : undefined}
                      >
                        <CoverBorderGlyph
                          id={skin.id}
                          active={selected}
                          primary={theme.primary}
                          secondary={theme.secondary}
                        />
                        <span className="whitespace-nowrap">{skin.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </section>

            <section className="space-y-3 pt-4 border-t border-white/8">
              <h3 className="text-xs font-semibold text-slate-300">麦克风实时拾音</h3>
              <button
                type="button"
                onClick={onToggleMic}
                className={`w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  audioMode === 'mic' && isPlaying
                    ? 'bg-rose-500/20 text-rose-200 border border-rose-500/40 hover:bg-rose-500/30'
                    : 'bg-white/[0.05] text-slate-100 border border-white/12 hover:bg-white/[0.1]'
                }`}
              >
                {audioMode === 'mic' && isPlaying ? (
                  <>
                    <MicOff className="w-4 h-4" />
                    停止麦克风采集
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4" />
                    开启麦克风实时驱动
                  </>
                )}
              </button>
              {micError && <p className="text-xs text-rose-400 leading-relaxed">{micError}</p>}
              <p className="text-[11px] text-slate-500 leading-relaxed">
                采集环境音乐与节拍信号并直接驱动 2D 扁平蜂窝矩阵，声音仅用于本地实时分析，不会外放回啸。
              </p>
            </section>
          </>
        )}
      </div>
    </aside>
  );
};

interface SliderControlProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  display: string;
  onChange: (v: number) => void;
}

const SliderControl: React.FC<SliderControlProps> = ({
  label,
  value,
  min,
  max,
  step,
  display,
  onChange,
}) => (
  <div className="space-y-1.5">
    <div className="flex items-center justify-between text-xs">
      <span className="text-slate-300">{label}</span>
      <span className="font-mono text-[11px] text-slate-400 tabular-nums">{display}</span>
    </div>
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      onChange={(e) => onChange(parseFloat(e.target.value))}
      className="hex-slider w-full"
    />
  </div>
);
