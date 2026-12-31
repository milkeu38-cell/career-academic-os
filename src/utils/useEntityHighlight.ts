import {useEffect} from 'react';
import type {HighlightedEntityState} from '../state/UiContext';

/**
 * Smoothly scrolls the element with matching `data-entity-id` into view when a deep-link
 * highlight triggers (retries briefly so React.lazy tabs have time to mount).
 */
export function useScrollToHighlightedEntity(highlighted: HighlightedEntityState | null) {
  useEffect(() => {
    if (!highlighted?.entityId || typeof document === 'undefined') return;
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const tryScroll = () => {
      const escaped = highlighted.entityId.replace(/"/g, '\\"');
      const el = document.querySelector<HTMLElement>(`[data-entity-id="${escaped}"]`);
      if (el) {
        el.scrollIntoView({behavior: 'smooth', block: 'center'});
        return;
      }
      attempts += 1;
      if (attempts < 10) {
        timer = setTimeout(tryScroll, 60);
      }
    };

    timer = setTimeout(tryScroll, 40);
    return () => {
      if (timer) clearTimeout(timer);
    };
  }, [highlighted]);
}
