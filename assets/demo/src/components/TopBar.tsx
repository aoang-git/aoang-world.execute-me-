import React from 'react';
import { InspectorTab, NeonTheme } from '../types/visualizer';

interface TopBarProps {
  activeTab: InspectorTab;
  isEditingMask: boolean;
  isImmersive: boolean;
  theme: NeonTheme;
  onSelectTab: (tab: Exclude<InspectorTab, null>) => void;
  onToggleEditMask: () => void;
  onToggleImmersive: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  isEditingMask,
  isImmersive,
  theme,
  onSelectTab,
  onToggleEditMask,
  onToggleImmersive,
}) => {
  if (isImmersive) {
    return (
      <div className="fixed top-5 right-6 z-30">
        <button
          type="button"
          onClick={onToggleImmersive}
          className="px-4 py-2 text-xs font-medium text-slate-200 bg-[#0B0F1A]/80 hover:bg-[#0B0F1A] border border-white/12 rounded-lg backdrop-blur-md transition-all whitespace-nowrap shrink-0 cursor-pointer"
        >
          退出沉浸
        </button>
      </div>
    );
  }

  const navItems: Array<{ id: Exclude<InspectorTab, null>; label: string }> = [
    { id: 'effect', label: '平面动效' },
    { id: 'mask', label: '区域限定' },
    { id: 'theme', label: '配色参数' },
    { id: 'audio', label: '音频来源' },
  ];

  return (
    <header className="fixed top-0 inset-x-0 z-30 flex items-center justify-between gap-8 px-6 py-4 bg-gradient-to-b from-[#070A12]/90 via-[#070A12]/50 to-transparent pointer-events-none">
      {/* Zone 1: Single-element Brand Wordmark */}
      <button
        type="button"
        onClick={() => onSelectTab('effect')}
        className="pointer-events-auto font-display text-xl font-bold tracking-wider text-slate-50 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        HexPulse
      </button>

      {/* Zone 2: 5 concise single-line text navigation links */}
      <nav
        className="pointer-events-auto flex items-center gap-5 md:gap-7 text-sm font-medium"
        aria-label="可视化控制导航"
      >
        {navItems.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectTab(item.id)}
            className={`relative py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeTab === item.id
                ? 'text-white'
                : 'text-slate-300/75 hover:text-white'
            }`}
          >
            {item.label}
            {activeTab === item.id && (
              <span
                className="absolute left-0 right-0 -bottom-0.5 h-[2px] rounded-full"
                style={{ backgroundColor: theme.primary }}
              />
            )}
          </button>
        ))}

        <button
          type="button"
          onClick={onToggleImmersive}
          className="py-1 text-slate-300/75 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          沉浸模式
        </button>
      </nav>

      {/* Zone 3: Single Primary Action */}
      <div className="pointer-events-auto flex items-center shrink-0">
        <button
          type="button"
          onClick={onToggleEditMask}
          className="px-4 py-2 text-xs font-semibold rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer"
          style={
            isEditingMask
              ? {
                  backgroundColor: theme.primary,
                  color: '#060911',
                }
              : {
                  backgroundColor: 'rgba(15, 21, 36, 0.85)',
                  color: '#F1F5F9',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
                }
          }
        >
          {isEditingMask ? '完成绘制' : '编辑区域'}
        </button>
      </div>
    </header>
  );
};
