import { useCallback, useEffect, useRef, useState } from 'react';
import type React from 'react';

export interface UseTwoStepConfirmOptions {
  /** Auto-reset armed state after this many milliseconds (default: 4000). */
  timeoutMs?: number;
}

export interface TwoStepButtonOptions {
  idleLabel: string;
  armedLabel: string;
  onConfirm: () => void;
  stopPropagation?: boolean;
}

export interface UseTwoStepConfirmResult<K extends string = string> {
  armedKey: K | null;
  isArmed: (key: K) => boolean;
  arm: (key: K) => void;
  reset: () => void;
  confirmOrArm: (key: K, onConfirm: () => void) => boolean;
  getButtonProps: (
    key: K,
    options: TwoStepButtonOptions
  ) => {
    'aria-label': string;
    title: string;
    'data-confirm-armed': 'true' | undefined;
    onClick: (e: React.MouseEvent) => void;
    onKeyDown: (e: React.KeyboardEvent) => void;
    onBlur: () => void;
  };
}

export function useTwoStepConfirm<K extends string = string>(
  options: UseTwoStepConfirmOptions = {}
): UseTwoStepConfirmResult<K> {
  const { timeoutMs = 4000 } = options;
  const [armedKey, setArmedKey] = useState<K | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const reset = useCallback(() => {
    clearTimer();
    setArmedKey(null);
  }, [clearTimer]);

  const arm = useCallback(
    (key: K) => {
      clearTimer();
      setArmedKey(key);
      if (timeoutMs > 0) {
        timerRef.current = setTimeout(() => {
          timerRef.current = null;
          setArmedKey(null);
        }, timeoutMs);
      }
    },
    [clearTimer, timeoutMs]
  );

  const isArmed = useCallback((key: K) => armedKey === key, [armedKey]);

  const confirmOrArm = useCallback(
    (key: K, onConfirm: () => void): boolean => {
      if (armedKey === key) {
        reset();
        onConfirm();
        return true;
      }
      arm(key);
      return false;
    },
    [armedKey, arm, reset]
  );

  // Reset on Escape pressed anywhere while an action is armed
  useEffect(() => {
    if (armedKey === null) return;
    const handleWindowKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        reset();
      }
    };
    window.addEventListener('keydown', handleWindowKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleWindowKeyDown, true);
    };
  }, [armedKey, reset]);

  // Clear pending timeout on unmount
  useEffect(() => {
    return () => {
      clearTimer();
    };
  }, [clearTimer]);

  const getButtonProps = useCallback(
    (key: K, btnOpts: TwoStepButtonOptions) => {
      const armed = armedKey === key;
      const label = armed ? btnOpts.armedLabel : btnOpts.idleLabel;
      return {
        'aria-label': label,
        title: label,
        'data-confirm-armed': armed ? ('true' as const) : undefined,
        onClick: (e: React.MouseEvent) => {
          if (btnOpts.stopPropagation) {
            e.stopPropagation();
          }
          confirmOrArm(key, btnOpts.onConfirm);
        },
        onKeyDown: (e: React.KeyboardEvent) => {
          if (e.key === 'Escape' && armed) {
            e.preventDefault();
            e.stopPropagation();
            reset();
          }
        },
        onBlur: () => {
          if (armed) {
            reset();
          }
        },
      };
    },
    [armedKey, confirmOrArm, reset]
  );

  return {
    armedKey,
    isArmed,
    arm,
    reset,
    confirmOrArm,
    getButtonProps,
  };
}
