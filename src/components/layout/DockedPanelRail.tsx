import React, { useRef } from 'react';
import { X } from 'lucide-react';

export interface DockedRailTab {
  id: string;
  label: string;
  isOpen: boolean;
  onClose?: () => void;
  widthClass?: string;
}

interface DockedPanelRailProps {
  region: 'left' | 'right' | 'bottom';
  ariaLabel: string;
  tabs: DockedRailTab[];
  activeTabId: string;
  onSelectTab: (id: string) => void;
  darkMode: boolean;
  renderPanel: (activeTabId: string, hasTabHeader: boolean) => React.ReactNode;
}

export const DockedPanelRail: React.FC<DockedPanelRailProps> = ({
  region,
  ariaLabel,
  tabs,
  activeTabId,
  onSelectTab,
  darkMode,
  renderPanel,
}) => {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const openTabs = tabs.filter((t) => t.isOpen);

  if (openTabs.length === 0) {
    return null;
  }

  const effectiveTab =
    openTabs.find((t) => t.id === activeTabId) || openTabs[0];
  const hasTabHeader = openTabs.length >= 2;

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    index: number
  ) => {
    let nextIdx: number | null = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      nextIdx = (index + 1) % openTabs.length;
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      nextIdx = (index - 1 + openTabs.length) % openTabs.length;
    } else if (e.key === 'Home') {
      nextIdx = 0;
    } else if (e.key === 'End') {
      nextIdx = openTabs.length - 1;
    }
    if (nextIdx !== null) {
      e.preventDefault();
      const targetTab = openTabs[nextIdx];
      onSelectTab(targetTab.id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  const surfaceCls = darkMode
    ? 'bg-zinc-900 border-zinc-800 text-zinc-100'
    : 'bg-white border-slate-200 text-slate-800';

  const tabBarCls = darkMode
    ? 'border-zinc-800 bg-zinc-950/60'
    : 'border-slate-200 bg-slate-50/70';

  const areaClass =
    region === 'left'
      ? `workspace-area-left-rail border-r ${effectiveTab.widthClass || 'w-64'} h-full`
      : region === 'right'
      ? `workspace-area-right-rail border-l ${effectiveTab.widthClass || 'w-72'} h-full`
      : 'workspace-area-bottom-tray border-t w-full';

  const tabIdPrefix = `dock-${region}-tab`;
  const panelId = `dock-${region}-panel-${effectiveTab.id}`;

  const content = (
    <>
      {hasTabHeader && (
        <div
          role="tablist"
          aria-label={`${ariaLabel} panels`}
          className={`shrink-0 flex items-center border-b px-2 pt-1 gap-1 ${tabBarCls}`}
        >
          {openTabs.map((tab, idx) => {
            const isSelected = tab.id === effectiveTab.id;
            const tabId = `${tabIdPrefix}-${tab.id}`;
            return (
              <div
                key={tab.id}
                className={`flex-1 min-w-0 flex items-center justify-center border-b-2 transition-colors ${
                  isSelected
                    ? darkMode
                      ? 'border-indigo-400'
                      : 'border-indigo-600'
                    : 'border-transparent'
                }`}
              >
                <button
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  id={tabId}
                  role="tab"
                  type="button"
                  aria-selected={isSelected}
                  aria-controls={panelId}
                  tabIndex={isSelected ? 0 : -1}
                  onClick={() => onSelectTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  className={`flex-1 min-w-0 py-2 px-2 text-xs truncate text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-t-md ${
                    isSelected
                      ? darkMode
                        ? 'font-semibold text-indigo-300'
                        : 'font-semibold text-indigo-600'
                      : darkMode
                      ? 'font-medium text-zinc-400 hover:text-zinc-200'
                      : 'font-medium text-slate-500 hover:text-slate-800'
                  }`}
                >
                  {tab.label}
                </button>
                {tab.onClose && (
                  <button
                    type="button"
                    onClick={tab.onClose}
                    aria-label={`Close ${tab.label}`}
                    title={`Close ${tab.label}`}
                    className={`p-1 rounded-md shrink-0 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 ${
                      darkMode
                        ? 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800'
                        : 'text-slate-400 hover:text-slate-700 hover:bg-slate-200/70'
                    }`}
                  >
                    <X className="w-3 h-3" />
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      <div
        id={panelId}
        role={hasTabHeader ? 'tabpanel' : undefined}
        aria-labelledby={
          hasTabHeader ? `${tabIdPrefix}-${effectiveTab.id}` : undefined
        }
        className="flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden"
      >
        {renderPanel(effectiveTab.id, hasTabHeader)}
      </div>
    </>
  );

  if (region === 'bottom') {
    return (
      <section
        aria-label={ariaLabel}
        data-dock-region="bottom-tray"
        className={`${areaClass} flex flex-col min-h-0 ${surfaceCls}`}
      >
        {content}
      </section>
    );
  }

  return (
    <aside
      aria-label={ariaLabel}
      data-dock-region={`${region}-rail`}
      className={`${areaClass} shrink-0 flex flex-col min-h-0 ${surfaceCls}`}
    >
      {content}
    </aside>
  );
};
