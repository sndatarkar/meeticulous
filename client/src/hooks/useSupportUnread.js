import { useEffect, useState, useCallback, useRef } from 'react';
import { getSupportUnread } from '../services/api';
import { getRealtime } from '../services/supabaseClient';

// Live unread-reply count for the host sidebar / guest tab Chat badge. The server sums
// `user_unread` across EVERY topic (audit B10). No timer (5 components mount this hook;
// a poll would multiply requests): refetch on mount, window focus, tab becoming visible
// and the `support:unread-changed` signal from SupportChat. Realtime is the live path:
// one channel on the newest topic with unread (`thread_id`), resubscribed when it changes.
export default function useSupportUnread() {
  const [count, setCount] = useState(0);
  const [threadId, setThreadId] = useState(null);

  const seq = useRef(0); // latest request wins; bumped on unmount to drop in-flight ones

  const refetch = useCallback(async () => {
    const mine = ++seq.current;
    try {
      const { data } = await getSupportUnread();
      if (mine !== seq.current) return; // stale or unmounted
      setCount(data?.count || 0);
      setThreadId(data?.thread_id || null);
    } catch {
      // never surface a badge error
    }
  }, []);

  useEffect(() => {
    refetch();
    const onVisible = () => { if (document.visibilityState === 'visible') refetch(); };
    window.addEventListener('focus', refetch);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('support:unread-changed', refetch);
    return () => {
      seq.current += 1; // invalidate any in-flight request
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', refetch);
      window.removeEventListener('support:unread-changed', refetch);
    };
  }, [refetch]);

  useEffect(() => {
    if (!threadId) return undefined;
    let cancelled = false;
    let chan = null;
    getRealtime().then((sb) => {
      if (cancelled) return;
      chan = sb
        .channel(`support:thread:${threadId}`)
        .on('broadcast', { event: 'message' }, () => refetch())
        .on('broadcast', { event: 'status' }, () => refetch())
        .subscribe();
    }).catch(() => {});
    return () => {
      cancelled = true;
      if (chan) getRealtime().then((sb) => sb.removeChannel(chan)).catch(() => {});
    };
  }, [threadId, refetch]);

  return count;
}
