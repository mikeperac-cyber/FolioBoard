import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';

export type AnnouncePoliteness = 'polite' | 'assertive';

export interface AnnounceOptions {
  politeness?: AnnouncePoliteness;
  debounceMs?: number;
}

export type AnnounceFn = (message: string, options?: AnnounceOptions) => void;

const noopAnnounce: AnnounceFn = () => {};

const LiveAnnouncerContext = createContext<AnnounceFn>(noopAnnounce);

export interface LiveAnnouncerProviderProps {
  children: React.ReactNode;
}

export const LiveAnnouncerProvider: React.FC<LiveAnnouncerProviderProps> = ({
  children,
}) => {
  const [politeMessage, setPoliteMessage] = useState('');
  const [assertiveMessage, setAssertiveMessage] = useState('');

  const politeTimerRef = useRef<number | null>(null);
  const assertiveTimerRef = useRef<number | null>(null);
  const politeRafRef = useRef<number | null>(null);
  const assertiveRafRef = useRef<number | null>(null);
  const lastPoliteRef = useRef<string>('');
  const lastAssertiveRef = useRef<string>('');

  useEffect(() => {
    return () => {
      if (politeTimerRef.current !== null) {
        window.clearTimeout(politeTimerRef.current);
      }
      if (assertiveTimerRef.current !== null) {
        window.clearTimeout(assertiveTimerRef.current);
      }
      if (politeRafRef.current !== null) {
        window.cancelAnimationFrame(politeRafRef.current);
      }
      if (assertiveRafRef.current !== null) {
        window.cancelAnimationFrame(assertiveRafRef.current);
      }
    };
  }, []);

  const commitAnnouncement = useCallback(
    (politeness: AnnouncePoliteness, text: string) => {
      const isAssertive = politeness === 'assertive';
      const setMessage = isAssertive ? setAssertiveMessage : setPoliteMessage;
      const lastRef = isAssertive ? lastAssertiveRef : lastPoliteRef;
      const rafRef = isAssertive ? assertiveRafRef : politeRafRef;

      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }

      if (lastRef.current === text) {
        setMessage('');
        rafRef.current = window.requestAnimationFrame(() => {
          rafRef.current = null;
          lastRef.current = text;
          setMessage(text);
        });
      } else {
        lastRef.current = text;
        setMessage(text);
      }
    },
    []
  );

  const announce = useCallback<AnnounceFn>(
    (message, options) => {
      const trimmed = message.trim();
      if (!trimmed) return;

      const politeness: AnnouncePoliteness = options?.politeness ?? 'polite';
      const debounceMs = options?.debounceMs ?? 0;
      const timerRef =
        politeness === 'assertive' ? assertiveTimerRef : politeTimerRef;

      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }

      if (debounceMs > 0) {
        timerRef.current = window.setTimeout(() => {
          timerRef.current = null;
          commitAnnouncement(politeness, trimmed);
        }, debounceMs);
      } else {
        commitAnnouncement(politeness, trimmed);
      }
    },
    [commitAnnouncement]
  );

  return (
    <LiveAnnouncerContext.Provider value={announce}>
      {children}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="true"
        className="sr-only"
        data-testid="live-announcer-polite"
      >
        {politeMessage}
      </div>
      <div
        role="alert"
        aria-live="assertive"
        aria-atomic="true"
        className="sr-only"
        data-testid="live-announcer-assertive"
      >
        {assertiveMessage}
      </div>
    </LiveAnnouncerContext.Provider>
  );
};

export function useAnnounce(): AnnounceFn {
  return useContext(LiveAnnouncerContext);
}
