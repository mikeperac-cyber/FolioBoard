import { useEffect, useRef, type RefObject } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  'object',
  'embed',
  '[contenteditable="true"]',
  '[contenteditable=""]',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

interface InertRecord {
  count: number;
  prevInert: boolean;
  prevAriaHidden: string | null;
}

const inertRecords = new WeakMap<Element, InertRecord>();

interface OverlayEntry {
  id: symbol;
  modal: boolean;
}

const overlayStack: OverlayEntry[] = [];

function isTopmostOverlay(id: symbol): boolean {
  return overlayStack.length > 0 && overlayStack[overlayStack.length - 1].id === id;
}

function isElementVisibleForFocus(el: HTMLElement, root: HTMLElement): boolean {
  if (el.hidden) return false;
  if ('disabled' in el && (el as HTMLButtonElement).disabled) return false;

  let cur: HTMLElement | null = el;
  while (cur && cur !== root) {
    if (cur.hidden) return false;
    if (cur.getAttribute('aria-hidden') === 'true') return false;
    if (cur.hasAttribute('inert')) return false;
    const style = cur.style;
    if (style.display === 'none' || style.visibility === 'hidden') return false;
    cur = cur.parentElement;
  }

  if (typeof window !== 'undefined' && typeof window.getComputedStyle === 'function') {
    const computed = window.getComputedStyle(el);
    if (computed.display === 'none' || computed.visibility === 'hidden') {
      return false;
    }
  }

  return true;
}

export function getFocusableElements(container: HTMLElement): HTMLElement[] {
  const candidates = Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
  return candidates.filter((el) => el.tabIndex >= 0 && isElementVisibleForFocus(el, container));
}

function applyInertToBackground(rootElement: HTMLElement): () => void {
  const affected: HTMLElement[] = [];
  let current: HTMLElement | null = rootElement;

  while (current && current !== document.body && current.parentElement) {
    const parent: HTMLElement = current.parentElement;
    for (const child of Array.from(parent.children)) {
      if (child === current) continue;
      if (!(child instanceof HTMLElement)) continue;
      const tag = child.tagName;
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'LINK' || tag === 'META') continue;

      const existing = inertRecords.get(child);
      if (existing) {
        existing.count += 1;
      } else {
        const prevInert = Boolean((child as HTMLElement & { inert?: boolean }).inert) || child.hasAttribute('inert');
        const prevAriaHidden = child.getAttribute('aria-hidden');
        inertRecords.set(child, { count: 1, prevInert, prevAriaHidden });
        try {
          (child as HTMLElement & { inert: boolean }).inert = true;
        } catch {
          // Fallback for environments where HTMLElement.inert setter is not defined
        }
        child.setAttribute('inert', '');
        child.setAttribute('aria-hidden', 'true');
      }
      affected.push(child);
    }
    current = parent;
  }

  return () => {
    for (const el of affected) {
      const rec = inertRecords.get(el);
      if (!rec) continue;
      rec.count -= 1;
      if (rec.count <= 0) {
        inertRecords.delete(el);
        try {
          (el as HTMLElement & { inert: boolean }).inert = rec.prevInert;
        } catch {
          // Ignore in jsdom or environments without inert property
        }
        if (rec.prevInert) {
          el.setAttribute('inert', '');
        } else {
          el.removeAttribute('inert');
        }
        if (rec.prevAriaHidden === null) {
          el.removeAttribute('aria-hidden');
        } else {
          el.setAttribute('aria-hidden', rec.prevAriaHidden);
        }
      }
    }
  };
}

export function restoreFocusToFallback(previousFocus: HTMLElement | null): void {
  if (typeof document === 'undefined') return;

  if (
    previousFocus &&
    previousFocus.isConnected &&
    previousFocus !== document.body &&
    !('disabled' in previousFocus && (previousFocus as HTMLButtonElement).disabled)
  ) {
    previousFocus.focus({ preventScroll: true });
    if (document.activeElement === previousFocus) return;
  }

  const fallback =
    document.querySelector<HTMLElement>('[data-canvas-stage]') ||
    document.querySelector<HTMLElement>('main') ||
    document.body;

  if (fallback) {
    if (!fallback.hasAttribute('tabindex') && fallback !== document.body) {
      fallback.setAttribute('tabindex', '-1');
    }
    fallback.focus({ preventScroll: true });
  }
}

export interface UseFocusTrapOptions {
  open: boolean;
  containerRef: RefObject<HTMLElement | null>;
  inertRootRef?: RefObject<HTMLElement | null>;
  initialFocusRef?: RefObject<HTMLElement | null>;
  modal?: boolean;
  onClose: () => void;
  restoreFocus?: boolean;
}

export function useFocusTrap({
  open,
  containerRef,
  inertRootRef,
  initialFocusRef,
  modal = true,
  onClose,
  restoreFocus = true,
}: UseFocusTrapOptions): void {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const previousFocusRef = useRef<HTMLElement | null>(null);
  const wasOpenRef = useRef(false);

  // Capture trigger synchronously during render before React commits child `autoFocus`
  if (open && !wasOpenRef.current) {
    if (typeof document !== 'undefined' && document.activeElement instanceof HTMLElement) {
      const active = document.activeElement;
      if (!containerRef.current || !containerRef.current.contains(active)) {
        previousFocusRef.current = active;
      }
    }
    wasOpenRef.current = true;
  } else if (!open && wasOpenRef.current) {
    wasOpenRef.current = false;
  }

  useEffect(() => {
    if (!open) return;

    const container = containerRef.current;
    if (!container) return;

    if (!previousFocusRef.current && document.activeElement instanceof HTMLElement) {
      if (!container.contains(document.activeElement)) {
        previousFocusRef.current = document.activeElement;
      }
    }

    const overlayId = Symbol('overlay');
    overlayStack.push({ id: overlayId, modal });

    const releaseInert = modal
      ? applyInertToBackground(inertRootRef?.current ?? container)
      : () => {};

    // Place initial focus
    const activeEl = document.activeElement as HTMLElement | null;
    const alreadyFocusedInside =
      activeEl !== null && activeEl !== container && container.contains(activeEl);

    if (initialFocusRef?.current && container.contains(initialFocusRef.current)) {
      initialFocusRef.current.focus({ preventScroll: true });
    } else if (!alreadyFocusedInside) {
      const autoFocusEl = container.querySelector<HTMLElement>('[autofocus]');
      if (autoFocusEl && isElementVisibleForFocus(autoFocusEl, container)) {
        autoFocusEl.focus({ preventScroll: true });
      } else {
        const focusables = getFocusableElements(container);
        if (focusables.length > 0) {
          focusables[0].focus({ preventScroll: true });
        } else {
          container.focus({ preventScroll: true });
        }
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isTopmostOverlay(overlayId)) return;

      if (e.key === 'Escape') {
        if (e.defaultPrevented) return;
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current();
        return;
      }

      if (modal && e.key === 'Tab') {
        const focusables = getFocusableElements(container);
        if (focusables.length === 0) {
          e.preventDefault();
          container.focus({ preventScroll: true });
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const current = document.activeElement as HTMLElement | null;

        if (e.shiftKey) {
          if (!current || current === first || current === container || !container.contains(current)) {
            e.preventDefault();
            last.focus({ preventScroll: true });
          }
        } else {
          if (!current || current === last || !container.contains(current)) {
            e.preventDefault();
            first.focus({ preventScroll: true });
          }
        }
      }
    };

    document.addEventListener('keydown', handleKeyDown, false);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, false);
      const idx = overlayStack.findIndex((entry) => entry.id === overlayId);
      if (idx !== -1) {
        overlayStack.splice(idx, 1);
      }
      // Release inert BEFORE restoring focus so the trigger element is focusable again
      releaseInert();

      if (restoreFocus) {
        const target = previousFocusRef.current;
        previousFocusRef.current = null;
        restoreFocusToFallback(target);
      }
    };
  }, [open, modal, containerRef, inertRootRef, initialFocusRef, restoreFocus]);
}
