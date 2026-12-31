import React, { createContext, useContext, useId, useRef, type RefObject } from 'react';
import { AnimatePresence, motion, type HTMLMotionProps, type Transition } from 'framer-motion';
import { useFocusTrap } from '../../hooks/useFocusTrap';

export type AccessibleDialogVariant = 'centered' | 'drawer' | 'fullscreen' | 'floating';

interface DialogContextValue {
  titleId: string;
}

const DialogContext = createContext<DialogContextValue | null>(null);

export function useDialogTitleId(): string | undefined {
  return useContext(DialogContext)?.titleId;
}

export interface AccessibleDialogProps {
  open: boolean;
  onClose: () => void;
  variant?: AccessibleDialogVariant;
  modal?: boolean;
  as?: 'div' | 'aside';
  ariaLabel?: string;
  ariaLabelledBy?: string;
  chromeOccluder?: 'top' | 'bottom' | 'left' | 'right' | 'overlay';
  initialFocusRef?: RefObject<HTMLElement | null>;
  closeOnBackdropClick?: boolean;
  reducedMotion?: boolean;
  wrapperClassName?: string;
  backdropClassName?: string;
  className?: string;
  initial?: HTMLMotionProps<'div'>['initial'];
  animate?: HTMLMotionProps<'div'>['animate'];
  exit?: HTMLMotionProps<'div'>['exit'];
  transition?: Transition;
  children: React.ReactNode | ((props: { titleId: string }) => React.ReactNode);
}

const DEFAULT_WRAPPER_CLASS: Record<AccessibleDialogVariant, string> = {
  centered: 'fixed inset-0 z-50 flex items-center justify-center p-4',
  drawer: 'fixed inset-0 z-50 flex justify-end',
  fullscreen: '',
  floating: '',
};

const DEFAULT_BACKDROP_CLASS: Record<AccessibleDialogVariant, string> = {
  centered: 'fixed inset-0 bg-black/40 backdrop-blur-xs',
  drawer: 'fixed inset-0 bg-black/35 backdrop-blur-xs',
  fullscreen: '',
  floating: '',
};

function getDefaultMotion(variant: AccessibleDialogVariant, reducedMotion: boolean) {
  if (reducedMotion) {
    return {
      initial: { opacity: 1 },
      animate: { opacity: 1 },
      exit: { opacity: 0 },
      transition: { duration: 0.12 } as Transition,
    };
  }

  switch (variant) {
    case 'drawer':
      return {
        initial: { x: 380, opacity: 0.7 },
        animate: { x: 0, opacity: 1 },
        exit: { x: 380, opacity: 0.7 },
        transition: { type: 'spring', damping: 28, stiffness: 320 } as Transition,
      };
    case 'fullscreen':
      return {
        initial: { opacity: 0 },
        animate: { opacity: 1 },
        exit: { opacity: 0 },
        transition: { duration: 0.18 } as Transition,
      };
    case 'floating':
      return {
        initial: { opacity: 0, y: 12, scale: 0.97 },
        animate: { opacity: 1, y: 0, scale: 1 },
        exit: { opacity: 0, y: 8, scale: 0.97 },
        transition: { type: 'spring', stiffness: 410, damping: 34 } as Transition,
      };
    case 'centered':
    default:
      return {
        initial: { opacity: 0, scale: 0.96, y: 12 },
        animate: { opacity: 1, scale: 1, y: 0 },
        exit: { opacity: 0, scale: 0.96, y: 10 },
        transition: { type: 'spring', stiffness: 420, damping: 34 } as Transition,
      };
  }
}

export const AccessibleDialog: React.FC<AccessibleDialogProps> = ({
  open,
  onClose,
  variant = 'centered',
  modal,
  as = 'div',
  ariaLabel,
  ariaLabelledBy,
  chromeOccluder,
  initialFocusRef,
  closeOnBackdropClick,
  reducedMotion = false,
  wrapperClassName,
  backdropClassName,
  className = '',
  initial,
  animate,
  exit,
  transition,
  children,
}) => {
  const generatedTitleId = useId();
  const titleId = ariaLabelledBy ?? generatedTitleId;
  const isModal = modal ?? variant !== 'floating';
  const hasBackdrop = variant === 'centered' || variant === 'drawer';
  const allowBackdropClose = closeOnBackdropClick ?? isModal;

  const dialogRef = useRef<HTMLDivElement | null>(null);
  const rootRef = useRef<HTMLDivElement | null>(null);

  useFocusTrap({
    open,
    containerRef: dialogRef,
    inertRootRef: hasBackdrop ? rootRef : dialogRef,
    initialFocusRef,
    modal: isModal,
    onClose,
  });

  const defaults = getDefaultMotion(variant, reducedMotion);
  const MotionTag = as === 'aside' ? motion.aside : motion.div;

  const ariaProps: React.AriaAttributes = ariaLabel
    ? { 'aria-label': ariaLabel }
    : { 'aria-labelledby': titleId };

  const renderedChildren =
    typeof children === 'function' ? children({ titleId }) : children;

  const dialogElement = (
    <MotionTag
      ref={dialogRef as RefObject<HTMLDivElement>}
      role="dialog"
      aria-modal={isModal ? 'true' : 'false'}
      tabIndex={-1}
      data-chrome-occluder={chromeOccluder}
      {...ariaProps}
      initial={initial ?? defaults.initial}
      animate={animate ?? defaults.animate}
      exit={exit ?? defaults.exit}
      transition={transition ?? defaults.transition}
      className={`outline-none focus-visible:outline-2 focus-visible:outline-[var(--studio-focus-ring)] ${className}`}
    >
      <DialogContext.Provider value={{ titleId }}>
        {renderedChildren}
      </DialogContext.Provider>
    </MotionTag>
  );

  return (
    <AnimatePresence>
      {open &&
        (hasBackdrop ? (
          <div
            ref={rootRef}
            className={wrapperClassName ?? DEFAULT_WRAPPER_CLASS[variant]}
          >
            <motion.div
              aria-hidden="true"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={allowBackdropClose ? onClose : undefined}
              className={backdropClassName ?? DEFAULT_BACKDROP_CLASS[variant]}
            />
            {dialogElement}
          </div>
        ) : (
          dialogElement
        ))}
    </AnimatePresence>
  );
};
