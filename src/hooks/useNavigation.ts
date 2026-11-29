import { useCallback, useEffect, useRef, useState } from 'react';
import { TAB_TITLE } from '../constants';
import type { Tab } from '../types';

/** Tab state, the More sheet, and the focus handling screen reader and keyboard users rely on. */
export function useNavigation() {
  const [tab, setTab] = useState<Tab>('day');
  const [more, setMore] = useState(false);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  const go = useCallback((next: Tab) => {
    setTab(next);
    setMore(false);
    window.scrollTo(0, 0);
  }, []);

  // After a page change, update the document title and move focus to the page heading.
  useEffect(() => {
    document.title = `${TAB_TITLE[tab]} | Hawa Sahi`;
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    titleRef.current?.focus({ preventScroll: true });
  }, [tab]);

  useEffect(() => {
    if (!more) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMore(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [more]);

  return { tab, more, setMore, go, titleRef };
}
