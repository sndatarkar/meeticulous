import { useCallback, useEffect, useRef, useState } from 'react';
import { getExploreSuggestions } from '../../services/api';

const PAUSE_MS = 250;
const MIN_CHARS = 2;

// Suggestions for what is being typed. Only the newest request may answer, and
// clear() also cancels one still waiting, so nothing reopens after a search.
export default function useSuggestions() {
  const [items, setItems] = useState([]);
  const pending = useRef({ timer: null, controller: null });

  const cancel = useCallback(() => {
    clearTimeout(pending.current.timer);
    pending.current.controller?.abort();
    pending.current = { timer: null, controller: null };
  }, []);
  useEffect(() => cancel, [cancel]);

  const clear = useCallback(() => { cancel(); setItems([]); }, [cancel]);

  const suggest = useCallback((draft) => {
    cancel();
    const q = draft.trim();
    if (q.length < MIN_CHARS) { setItems([]); return; }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      getExploreSuggestions(q, { signal: controller.signal })
        .then(({ data }) => { if (!controller.signal.aborted) setItems(data?.suggestions || []); })
        // Suggestions are a shortcut: without them the search itself still works.
        .catch(() => { if (!controller.signal.aborted) setItems([]); });
    }, PAUSE_MS);
    pending.current = { timer, controller };
  }, [cancel]);

  return { items, suggest, clear };
}
