/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { HexAudioEngine } from './audio/audioEngine';
import { HoneycombCanvas } from './components/HoneycombCanvas';
import { InspectorDrawer } from './components/InspectorDrawer';
import { PlaybackDock } from './components/PlaybackDock';
import { TopBar } from './components/TopBar';
import {
  DEFAULT_VISUALIZER_SETTINGS,
  DEMO_TRACKS,
  FLAT_EFFECT_MODES,
  STATIC_NEON_THEMES,
} from './data/presets';
import {
  AudioSourceMode,
  BrushMode,
  DemoTrack,
  InspectorTab,
  MaskPresetId,
  NeonTheme,
  NeonThemeId,
  SavedMaskPreset,
  SymmetryMode,
  VisualizerSettings,
} from './types/visualizer';
import { extractCoverTheme } from './utils/colorExtract';
import {
  computePresetMask,
  generateHexMatrix,
  loadSavedMasks,
  persistSavedMasks,
} from './utils/hexMatrix';

export default function App() {
  // Stable honeycomb matrix and Web Audio engine
  const cells = useMemo(() => generateHexMatrix(), []);
  const validKeySet = useMemo(() => new Set(cells.map((c) => c.key)), [cells]);

  const audioEngineRef = useRef<HexAudioEngine | null>(null);
  if (!audioEngineRef.current) {
    audioEngineRef.current = new HexAudioEngine();
  }
  const audioEngine = audioEngineRef.current;

  // Theme & Visual Parameters (default: Adaptive Cover Palette)
  const [themeId, setThemeId] = useState<NeonThemeId>('cover');
  const [coverTheme, setCoverTheme] = useState<NeonTheme>({
    ...STATIC_NEON_THEMES.cyber,
    id: 'cover',
    name: '跟随封面',
    subtitle: '实时提取封面主色与点缀色',
  });
  const [settings, setSettings] = useState<VisualizerSettings>(DEFAULT_VISUALIZER_SETTINGS);
  const theme = themeId === 'cover' ? coverTheme : STATIC_NEON_THEMES[themeId];

  // Region Masking State (default: full expanded matrix so dynamic outward ignition/extinction fills the viewport)
  const [activePreset, setActivePreset] = useState<MaskPresetId>('full');
  const [activeMask, setActiveMask] = useState<Set<string>>(() =>
    computePresetMask('full', cells)
  );
  const [savedMasks, setSavedMasks] = useState<SavedMaskPreset[]>(() => loadSavedMasks());

  // Brush Editing & HUD State
  const [activeTab, setActiveTab] = useState<InspectorTab>(null);
  const [isEditingMask, setIsEditingMask] = useState(false);
  const [brushMode, setBrushMode] = useState<BrushMode>('paint');
  const [brushRadius, setBrushRadius] = useState<number>(1);
  const [symmetry, setSymmetry] = useState<SymmetryMode>('none');
  const [isImmersive, setIsImmersive] = useState(false);

  // Audio Playback & Cover Art State
  const [audioMode, setAudioMode] = useState<AudioSourceMode>('synth');
  const [demoIndex, setDemoIndex] = useState(0);
  const [localFileName, setLocalFileName] = useState<string | null>(null);
  const [customCoverUrl, setCustomCoverUrl] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.78);
  const [timeInfo, setTimeInfo] = useState({ currentTime: 0, duration: DEMO_TRACKS[0].durationSec });
  const [micError, setMicError] = useState<string | null>(null);

  const currentDemoTrack = DEMO_TRACKS[demoIndex];
  const effectiveCoverUrl = customCoverUrl ?? currentDemoTrack.coverUrl;
  const displayTrackTitle =
    audioMode === 'synth'
      ? currentDemoTrack.title
      : audioMode === 'file'
      ? localFileName || '本地音频文件'
      : '麦克风实时输入';

  // Initialize default synth track in engine on mount & cleanup on unmount
  useEffect(() => {
    audioEngine.selectDemoTrack(DEMO_TRACKS[0], false);
    return () => {
      audioEngine.dispose();
    };
  }, [audioEngine]);

  // Dynamically extract harmonious flat palette whenever cover art changes
  useEffect(() => {
    let cancelled = false;
    const fallback = STATIC_NEON_THEMES[currentDemoTrack.defaultTheme];
    void extractCoverTheme(effectiveCoverUrl, fallback).then((extracted) => {
      if (!cancelled) {
        setCoverTheme(extracted);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [effectiveCoverUrl, currentDemoTrack.defaultTheme]);

  // Cleanup custom cover blob URL on change/unmount
  useEffect(() => {
    return () => {
      if (customCoverUrl) {
        URL.revokeObjectURL(customCoverUrl);
      }
    };
  }, [customCoverUrl]);

  // Poll playback timer for dock scrubber
  useEffect(() => {
    const id = window.setInterval(() => {
      if (audioEngine.getIsPlaying()) {
        setTimeInfo(audioEngine.getTimeInfo());
      }
    }, 250);
    return () => clearInterval(id);
  }, [audioEngine]);

  // Keyboard shortcuts (Space = Play/Pause when not typing, Esc = Exit immersive / edit mode)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === 'Escape') {
        if (isImmersive) {
          setIsImmersive(false);
        } else if (isEditingMask) {
          setIsEditingMask(false);
        } else if (activeTab) {
          setActiveTab(null);
        }
      } else if (e.code === 'Space') {
        e.preventDefault();
        if (audioEngine.getIsPlaying()) {
          audioEngine.pause();
          setIsPlaying(false);
        } else {
          if (audioEngine.getMode() === 'mic') {
            void handleToggleMic();
          } else {
            audioEngine.play();
            setIsPlaying(true);
          }
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Audio Handlers
  const handleTogglePlay = useCallback(() => {
    setMicError(null);
    if (audioEngine.getIsPlaying()) {
      audioEngine.pause();
      setIsPlaying(false);
    } else {
      if (audioMode === 'mic') {
        void audioEngine
          .startMicrophone()
          .then(() => {
            setIsPlaying(true);
          })
          .catch((err: unknown) => {
            setMicError(
              err instanceof Error ? `无法启动麦克风：${err.message}` : '麦克风权限被拒绝或设备不可用。'
            );
            setIsPlaying(false);
          });
      } else {
        audioEngine.play();
        setIsPlaying(true);
      }
    }
  }, [audioEngine, audioMode]);

  const handleSelectDemoTrack = useCallback(
    (track: DemoTrack) => {
      const idx = DEMO_TRACKS.findIndex((t) => t.id === track.id);
      if (idx >= 0) setDemoIndex(idx);
      setAudioMode('synth');
      setMicError(null);
      audioEngine.selectDemoTrack(track, true);
      setIsPlaying(true);
      setTimeInfo({ currentTime: 0, duration: track.durationSec });
    },
    [audioEngine]
  );

  const handlePrevTrack = useCallback(() => {
    const prevIdx = (demoIndex - 1 + DEMO_TRACKS.length) % DEMO_TRACKS.length;
    handleSelectDemoTrack(DEMO_TRACKS[prevIdx]);
  }, [demoIndex, handleSelectDemoTrack]);

  const handleNextTrack = useCallback(() => {
    const nextIdx = (demoIndex + 1) % DEMO_TRACKS.length;
    handleSelectDemoTrack(DEMO_TRACKS[nextIdx]);
  }, [demoIndex, handleSelectDemoTrack]);

  const handleUploadAudio = useCallback(
    (file: File) => {
      setMicError(null);
      setLocalFileName(file.name.replace(/\.[^/.]+$/, ''));
      setAudioMode('file');
      void audioEngine
        .loadLocalFile(file)
        .then(() => {
          setIsPlaying(true);
          setTimeout(() => setTimeInfo(audioEngine.getTimeInfo()), 300);
        })
        .catch(() => {
          setMicError('该音频文件无法解码，请尝试常见 MP3 / WAV / OGG 格式。');
          setIsPlaying(false);
        });
    },
    [audioEngine]
  );

  const handleUploadCover = useCallback((file: File) => {
    const url = URL.createObjectURL(file);
    setCustomCoverUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return url;
    });
    setThemeId('cover');
    setSettings((prev) =>
      prev.autoColorMode === 'off' ? prev : { ...prev, autoColorMode: 'coverDrift' }
    );
  }, []);

  const handleClearCustomCover = useCallback(() => {
    setCustomCoverUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return null;
    });
  }, []);

  const handleToggleMic = useCallback(async () => {
    setMicError(null);
    if (audioMode === 'mic' && audioEngine.getIsPlaying()) {
      audioEngine.pause();
      setIsPlaying(false);
      return;
    }
    try {
      await audioEngine.startMicrophone();
      setAudioMode('mic');
      setIsPlaying(true);
    } catch (err: unknown) {
      setMicError(
        err instanceof Error
          ? `无法访问麦克风：${err.message}`
          : '请检查浏览器麦克风权限后重试。'
      );
      setIsPlaying(false);
    }
  }, [audioEngine, audioMode]);

  const handleSeek = useCallback(
    (sec: number) => {
      audioEngine.seek(sec);
      setTimeInfo((prev) => ({ ...prev, currentTime: sec }));
    },
    [audioEngine]
  );

  const handleVolumeChange = useCallback(
    (v: number) => {
      setVolume(v);
      audioEngine.setVolume(v);
    },
    [audioEngine]
  );

  // Mask Handlers
  const handleSelectPreset = useCallback(
    (preset: Exclude<MaskPresetId, 'custom'>) => {
      setActivePreset(preset);
      setActiveMask(computePresetMask(preset, cells));
    },
    [cells]
  );

  const handleApplyMaskKeys = useCallback((keys: string[], mode: BrushMode) => {
    setActivePreset('custom');
    setActiveMask((prev) => {
      const next = new Set(prev);
      let changed = false;
      for (const k of keys) {
        if (mode === 'paint') {
          if (!next.has(k)) {
            next.add(k);
            changed = true;
          }
        } else {
          if (next.has(k)) {
            next.delete(k);
            changed = true;
          }
        }
      }
      return changed ? next : prev;
    });
  }, []);

  const handleInvertMask = useCallback(() => {
    setActivePreset('custom');
    setActiveMask((prev) => {
      const next = new Set<string>();
      for (const c of cells) {
        if (!prev.has(c.key)) next.add(c.key);
      }
      return next;
    });
  }, [cells]);

  const handleClearMask = useCallback(() => {
    setActivePreset('custom');
    setActiveMask(new Set());
  }, []);

  const handleFillMask = useCallback(() => {
    setActivePreset('full');
    setActiveMask(new Set(cells.map((c) => c.key)));
  }, [cells]);

  const handleSaveCustomMask = useCallback(
    (name: string) => {
      const newPreset: SavedMaskPreset = {
        id: `mask_${Date.now()}`,
        name,
        keys: Array.from(activeMask),
        createdAt: Date.now(),
      };
      setSavedMasks((prev) => {
        const updated = [newPreset, ...prev];
        persistSavedMasks(updated);
        return updated;
      });
    },
    [activeMask]
  );

  const handleLoadCustomMask = useCallback(
    (preset: SavedMaskPreset) => {
      const valid = preset.keys.filter((k) => validKeySet.has(k));
      setActivePreset('custom');
      setActiveMask(new Set(valid));
    },
    [validKeySet]
  );

  const handleDeleteCustomMask = useCallback((id: string) => {
    setSavedMasks((prev) => {
      const updated = prev.filter((item) => item.id !== id);
      persistSavedMasks(updated);
      return updated;
    });
  }, []);

  // Navigation Handlers
  const handleSelectTab = useCallback((tab: Exclude<InspectorTab, null>) => {
    setActiveTab((prev) => (prev === tab ? null : tab));
  }, []);

  const handleToggleEditMask = useCallback(() => {
    setIsEditingMask((prev) => {
      const next = !prev;
      if (next) {
        setActiveTab('mask');
      }
      return next;
    });
  }, []);

  const handleUpdateSettings = useCallback((patch: Partial<VisualizerSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleUpdateCoverPosition = useCallback((offsetX: number, offsetY: number) => {
    setSettings((prev) => ({
      ...prev,
      coverOffsetX: offsetX,
      coverOffsetY: offsetY,
    }));
  }, []);

  const handleResetSettings = useCallback(() => {
    setSettings(DEFAULT_VISUALIZER_SETTINGS);
  }, []);

  const handleCycleEffectMode = useCallback(() => {
    setSettings((prev) => {
      const idx = FLAT_EFFECT_MODES.findIndex((m) => m.id === prev.effectMode);
      const nextMode = FLAT_EFFECT_MODES[(idx + 1) % FLAT_EFFECT_MODES.length].id;
      return { ...prev, effectMode: nextMode };
    });
  }, []);

  return (
    <main className="relative w-screen h-screen overflow-hidden bg-[#06080F] text-slate-100 select-none">
      {/* Full-Viewport Two-Layer Honeycomb Visualizer Canvas */}
      <HoneycombCanvas
        audioEngine={audioEngine}
        cells={cells}
        validKeySet={validKeySet}
        activeMask={activeMask}
        theme={theme}
        coverTheme={coverTheme}
        settings={settings}
        coverUrl={effectiveCoverUrl}
        isPlaying={isPlaying}
        isEditingMask={isEditingMask}
        brushMode={brushMode}
        brushRadius={brushRadius}
        symmetry={symmetry}
        onApplyMaskKeys={handleApplyMaskKeys}
        onTogglePlay={handleTogglePlay}
        onUpdateCoverPosition={handleUpdateCoverPosition}
      />

      {/* Minimal 3-Zone Top Bar */}
      <TopBar
        activeTab={activeTab}
        isEditingMask={isEditingMask}
        isImmersive={isImmersive}
        theme={theme}
        onSelectTab={handleSelectTab}
        onToggleEditMask={handleToggleEditMask}
        onToggleImmersive={() => setIsImmersive((prev) => !prev)}
      />

      {/* Collapsible Floating Inspector Drawer */}
      {!isImmersive && (
        <InspectorDrawer
          activeTab={activeTab}
          theme={theme}
          coverTheme={coverTheme}
          themeId={themeId}
          activePreset={activePreset}
          activeCellCount={activeMask.size}
          totalCellCount={cells.length}
          isEditingMask={isEditingMask}
          brushMode={brushMode}
          brushRadius={brushRadius}
          symmetry={symmetry}
          savedMasks={savedMasks}
          settings={settings}
          audioMode={audioMode}
          currentDemoTrack={currentDemoTrack}
          localFileName={localFileName}
          customCoverUrl={customCoverUrl}
          isPlaying={isPlaying}
          micError={micError}
          onClose={() => setActiveTab(null)}
          onSelectPreset={handleSelectPreset}
          onSetEditingMask={setIsEditingMask}
          onSetBrushMode={setBrushMode}
          onSetBrushRadius={setBrushRadius}
          onSetSymmetry={setSymmetry}
          onInvertMask={handleInvertMask}
          onClearMask={handleClearMask}
          onFillMask={handleFillMask}
          onSaveCustomMask={handleSaveCustomMask}
          onLoadCustomMask={handleLoadCustomMask}
          onDeleteCustomMask={handleDeleteCustomMask}
          onSelectTheme={setThemeId}
          onUpdateSettings={handleUpdateSettings}
          onResetSettings={handleResetSettings}
          onSelectDemoTrack={handleSelectDemoTrack}
          onUploadAudio={handleUploadAudio}
          onUploadCover={handleUploadCover}
          onClearCustomCover={handleClearCustomCover}
          onToggleMic={() => void handleToggleMic()}
        />
      )}

      {/* Bottom Floating Playback Dock */}
      <PlaybackDock
        isPlaying={isPlaying}
        isImmersive={isImmersive}
        isEditingMask={isEditingMask}
        brushMode={brushMode}
        symmetry={symmetry}
        audioMode={audioMode}
        effectMode={settings.effectMode}
        trackTitle={displayTrackTitle}
        coverUrl={effectiveCoverUrl}
        activePreset={activePreset}
        currentTime={timeInfo.currentTime}
        duration={timeInfo.duration}
        volume={volume}
        theme={theme}
        onTogglePlay={handleTogglePlay}
        onPrevTrack={handlePrevTrack}
        onNextTrack={handleNextTrack}
        onSeek={handleSeek}
        onVolumeChange={handleVolumeChange}
        onQuickUploadAudio={handleUploadAudio}
        onToggleMic={() => void handleToggleMic()}
        onOpenAudioTab={() => setActiveTab('audio')}
        onCycleEffectMode={handleCycleEffectMode}
      />
    </main>
  );
}
