import React, { createContext, useContext } from 'react';
import { useRovingTabs, type UseRovingTabsOptions } from '../../hooks/useRovingTabs';

type RovingTabsContextValue = ReturnType<typeof useRovingTabs<string>>;

const AccessibleTabsContext = createContext<RovingTabsContextValue | null>(null);

function useAccessibleTabsContext(): RovingTabsContextValue {
  const ctx = useContext(AccessibleTabsContext);
  if (!ctx) {
    throw new Error('AccessibleTabs subcomponents must be rendered inside <AccessibleTabs>.');
  }
  return ctx;
}

export interface AccessibleTabsProps<T extends string> extends UseRovingTabsOptions<T> {
  children: React.ReactNode;
}

export function AccessibleTabs<T extends string>({
  tabs,
  activeTab,
  onChange,
  idPrefix,
  orientation = 'horizontal',
  children,
}: AccessibleTabsProps<T>) {
  const roving = useRovingTabs<string>({
    tabs,
    activeTab,
    onChange: onChange as (nextTab: string) => void,
    idPrefix,
    orientation,
  });

  return (
    <AccessibleTabsContext.Provider value={roving}>
      {children}
    </AccessibleTabsContext.Provider>
  );
}

export interface AccessibleTabListProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, 'role'> {
  'aria-label'?: string;
}

export const AccessibleTabList: React.FC<AccessibleTabListProps> = ({
  'aria-label': ariaLabel,
  children,
  ...rest
}) => {
  const { getTabListProps } = useAccessibleTabsContext();
  return (
    <div {...getTabListProps(ariaLabel)} {...rest}>
      {children}
    </div>
  );
};

export interface AccessibleTabProps
  extends Omit<
    React.ButtonHTMLAttributes<HTMLButtonElement>,
    'role' | 'type' | 'tabIndex' | 'aria-selected' | 'aria-controls' | 'id'
  > {
  value: string;
}

export const AccessibleTab: React.FC<AccessibleTabProps> = ({
  value,
  onClick,
  onKeyDown,
  children,
  ...rest
}) => {
  const { getTabProps } = useAccessibleTabsContext();
  const tabProps = getTabProps(value);

  return (
    <button
      {...rest}
      {...tabProps}
      onClick={(event) => {
        tabProps.onClick();
        onClick?.(event);
      }}
      onKeyDown={(event) => {
        tabProps.onKeyDown(event);
        onKeyDown?.(event);
      }}
    >
      {children}
    </button>
  );
};

export interface AccessibleTabPanelProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, 'role' | 'id' | 'aria-labelledby'> {
  value: string;
  unmountWhenInactive?: boolean;
}

export const AccessibleTabPanel: React.FC<AccessibleTabPanelProps> = ({
  value,
  unmountWhenInactive = true,
  children,
  tabIndex,
  ...rest
}) => {
  const { activeTab, getTabPanelProps } = useAccessibleTabsContext();
  const isActive = activeTab === value;

  if (!isActive && unmountWhenInactive) {
    return null;
  }

  const panelProps = getTabPanelProps(value);

  return (
    <div
      {...rest}
      {...panelProps}
      tabIndex={tabIndex ?? panelProps.tabIndex}
      hidden={!isActive}
    >
      {children}
    </div>
  );
};
