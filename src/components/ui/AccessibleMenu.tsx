import React, { useCallback, useEffect, useRef } from 'react';
import { restoreFocusToFallback } from '../../hooks/useFocusTrap';

export interface AccessibleMenuProps {
  open: boolean;
  onClose: () => void;
  ariaLabel: string;
  className?: string;
  style?: React.CSSProperties;
  backdropClassName?: string;
  children: React.ReactNode;
}

function getEnabledMenuItems(menuEl: HTMLElement): HTMLElement[] {
  return Array.from(menuEl.querySelectorAll<HTMLElement>('[role="menuitem"]')).filter((item) => {
    if (item.hasAttribute('disabled') || item.getAttribute('aria-disabled') === 'true') {
      return false;
    }
    return !item.hidden;
  });
}

function syncRovingTabIndex(items: HTMLElement[], activeItem: HTMLElement): void {
  for (const item of items) {
    item.tabIndex = item === activeItem ? 0 : -1;
  }
}

export const AccessibleMenu: React.FC<AccessibleMenuProps> = ({
  open,
  onClose,
  ariaLabel,
  className = '',
  style,
  backdropClassName = 'fixed inset-0 z-50',
  children,
}) => {
  const menuRef = useRef<HTMLDivElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const wasOpenRef = useRef(false);
  if (open && !wasOpenRef.current) {
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      previousFocusRef.current = document.activeElement;
    }
    wasOpenRef.current = true;
  } else if (!open && wasOpenRef.current) {
    wasOpenRef.current = false;
  }

  useEffect(() => {
    if (!open) return;
    const menuEl = menuRef.current;
    if (!menuEl) return;

    const items = getEnabledMenuItems(menuEl);
    if (items.length > 0) {
      syncRovingTabIndex(items, items[0]);
      items[0].focus({ preventScroll: true });
    } else {
      menuEl.focus({ preventScroll: true });
    }

    const handleDocumentKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
      }
    };

    document.addEventListener('keydown', handleDocumentKeyDown, false);

    return () => {
      document.removeEventListener('keydown', handleDocumentKeyDown, false);
      const target = previousFocusRef.current;
      previousFocusRef.current = null;
      restoreFocusToFallback(target);
    };
  }, [open]);

  const handleMenuKeyDown = useCallback((e: React.KeyboardEvent<HTMLDivElement>) => {
    const menuEl = menuRef.current;
    if (!menuEl) return;

    if (e.key === 'Escape' || e.key === 'Tab') {
      e.preventDefault();
      e.stopPropagation();
      onCloseRef.current();
      return;
    }

    const items = getEnabledMenuItems(menuEl);
    if (items.length === 0) return;

    const currentIndex = items.findIndex((item) => item === document.activeElement);
    let nextIndex = -1;

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        nextIndex = currentIndex < 0 ? 0 : (currentIndex + 1) % items.length;
        break;
      case 'ArrowUp':
        e.preventDefault();
        nextIndex = currentIndex <= 0 ? items.length - 1 : currentIndex - 1;
        break;
      case 'Home':
        e.preventDefault();
        nextIndex = 0;
        break;
      case 'End':
        e.preventDefault();
        nextIndex = items.length - 1;
        break;
      default:
        return;
    }

    const nextItem = items[nextIndex];
    if (nextItem) {
      syncRovingTabIndex(items, nextItem);
      nextItem.focus({ preventScroll: true });
    }
  }, []);

  const handleMenuFocus = useCallback((e: React.FocusEvent<HTMLDivElement>) => {
    const menuEl = menuRef.current;
    if (!menuEl) return;
    const target = e.target as HTMLElement | null;
    if (!target || target.getAttribute('role') !== 'menuitem') return;
    const items = getEnabledMenuItems(menuEl);
    if (items.includes(target)) {
      syncRovingTabIndex(items, target);
    }
  }, []);

  if (!open) return null;

  return (
    <div
      className={backdropClassName}
      onPointerDown={onClose}
      onContextMenu={(e) => {
        e.preventDefault();
        onClose();
      }}
    >
      <div
        ref={menuRef}
        role="menu"
        aria-label={ariaLabel}
        tabIndex={-1}
        style={style}
        onPointerDown={(e) => e.stopPropagation()}
        onKeyDown={handleMenuKeyDown}
        onFocus={handleMenuFocus}
        className={`outline-none focus-visible:outline-2 focus-visible:outline-[var(--studio-focus-ring)] ${className}`}
      >
        {children}
      </div>
    </div>
  );
};

export interface AccessibleMenuItemProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, 'role'> {
  children: React.ReactNode;
}

export const AccessibleMenuItem: React.FC<AccessibleMenuItemProps> = ({
  type = 'button',
  tabIndex = -1,
  children,
  ...rest
}) => {
  return (
    <button type={type} role="menuitem" tabIndex={tabIndex} {...rest}>
      {children}
    </button>
  );
};

export interface AccessibleMenuSeparatorProps {
  className?: string;
}

export const AccessibleMenuSeparator: React.FC<AccessibleMenuSeparatorProps> = ({
  className = 'my-1 border-t border-zinc-500/15',
}) => {
  return <div role="separator" className={className} />;
};
