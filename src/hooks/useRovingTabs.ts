import { useCallback, useId, useRef } from 'react';
import type React from 'react';

export interface UseRovingTabsOptions<T extends string> {
  tabs: readonly T[];
  activeTab: T;
  onChange: (nextTab: T) => void;
  idPrefix?: string;
  orientation?: 'horizontal' | 'vertical';
}

function sanitizeTabIdSegment(value: string): string {
  return value.replace(/[^a-zA-Z0-9_-]/g, '_');
}

export function useRovingTabs<T extends string>({
  tabs,
  activeTab,
  onChange,
  idPrefix,
  orientation = 'horizontal',
}: UseRovingTabsOptions<T>) {
  const reactId = useId();
  const prefix = idPrefix ?? reactId;
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const getTabId = useCallback(
    (tabId: T) => `${prefix}-tab-${sanitizeTabIdSegment(tabId)}`,
    [prefix]
  );

  const getPanelId = useCallback(
    (tabId: T) => `${prefix}-panel-${sanitizeTabIdSegment(tabId)}`,
    [prefix]
  );

  const focusTab = useCallback(
    (nextTab: T) => {
      onChange(nextTab);
      tabRefs.current[nextTab]?.focus();
    },
    [onChange]
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent<HTMLButtonElement>, currentTab: T) => {
      if (tabs.length === 0) return;

      const currentIndex = tabs.indexOf(currentTab);
      const baseIndex = currentIndex >= 0 ? currentIndex : Math.max(0, tabs.indexOf(activeTab));

      const nextKey = orientation === 'vertical' ? 'ArrowDown' : 'ArrowRight';
      const prevKey = orientation === 'vertical' ? 'ArrowUp' : 'ArrowLeft';

      let targetIndex: number | null = null;
      if (event.key === nextKey) {
        targetIndex = (baseIndex + 1) % tabs.length;
      } else if (event.key === prevKey) {
        targetIndex = (baseIndex - 1 + tabs.length) % tabs.length;
      } else if (event.key === 'Home') {
        targetIndex = 0;
      } else if (event.key === 'End') {
        targetIndex = tabs.length - 1;
      }

      if (targetIndex !== null) {
        event.preventDefault();
        focusTab(tabs[targetIndex]);
      }
    },
    [tabs, activeTab, orientation, focusTab]
  );

  const getTabListProps = useCallback(
    (ariaLabel?: string) => ({
      role: 'tablist' as const,
      'aria-orientation': orientation,
      ...(ariaLabel ? { 'aria-label': ariaLabel } : {}),
    }),
    [orientation]
  );

  const getTabProps = useCallback(
    (tabId: T) => {
      const isSelected = activeTab === tabId;
      return {
        ref: (el: HTMLButtonElement | null) => {
          tabRefs.current[tabId] = el;
        },
        id: getTabId(tabId),
        role: 'tab' as const,
        type: 'button' as const,
        'aria-selected': isSelected,
        'aria-controls': getPanelId(tabId),
        tabIndex: isSelected ? 0 : -1,
        onClick: () => onChange(tabId),
        onKeyDown: (event: React.KeyboardEvent<HTMLButtonElement>) => handleKeyDown(event, tabId),
      };
    },
    [activeTab, getTabId, getPanelId, onChange, handleKeyDown]
  );

  const getTabPanelProps = useCallback(
    (tabId: T) => ({
      id: getPanelId(tabId),
      role: 'tabpanel' as const,
      'aria-labelledby': getTabId(tabId),
      tabIndex: 0,
    }),
    [getPanelId, getTabId]
  );

  return {
    activeTab,
    getTabId,
    getPanelId,
    getTabListProps,
    getTabProps,
    getTabPanelProps,
  };
}
