import { useEffect, useState, useCallback } from 'react';
import { getSupportUnread } from '../services/api';
import { getRealtime } from '../services/supabaseClient';

const POLL_MS = 60000;

// Live unread-reply count for the host sidebar / guest tab Chat badge. The server sums
// `user_unread` across EVERY topic (audit B10), and the poll (plus window focus and the
// `support:unread-changed` signal from SupportChat) is the source of truth — we always
// refetch rather than trust a local counter. Realtime is only a speed-up: one channel,
// following the newest topic with unread (`thread_id`), resubscribed when that changes.
export default function useSupportUnread() {
  const [count, setCount] = useState(0);
  const [threadId, setThreadId] = useState(null);

  const refetch = useCallback(async () => {
    try {
      const { data } = await getSupportUnread();
      setCount(data?.count || 0);
      setThreadId(data?.thread_id || null);
    } catch {
      // never surface a badge error
    }
  }, []);

  useEffect(() => {
    refetch();
    const timer = setInterval(refetch, POLL_MS);
    window.addEventListener('focus', refetch);
    window.addEventListener('support:unread-changed', refetch);
    return () => {
      clearInterval(timer);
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
