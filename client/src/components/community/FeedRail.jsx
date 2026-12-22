import { useEffect, useState, useSyncExternalStore } from 'react';
import { getTags } from '../../services/communityApi';

// What the feed is showing: pinned topics and the audience filter. The controls live in
// CommunityNavbar and the list in CommunityFeed, so both read this one store.
// Saved in this browser only (founder, 2026-12-19) — no account sync yet.
const KEY = 'community:rail';
export const AUDIENCES = [
  { key: 'everyone', label: 'Everyone' },
  { key: 'hosts', label: 'Hosts' },
  { key: 'guests', label: 'Guests' },
];

const read = () => {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || '{}');
    return { pins: Array.isArray(p.pins) ? p.pins : [], audience: AUDIENCES.some((a) => a.key === p.audience) ? p.audience : 'everyone' };
  } catch { return { pins: [], audience: 'everyone' }; }
};
let current = null;
const listeners = new Set();
const snapshot = () => { current ??= read(); return current; };
const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
const save = (patch) => {
  current = { ...snapshot(), ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(current)); } catch { /* private mode */ }
  listeners.forEach((fn) => fn());
};

export const useRailPrefs = () => [useSyncExternalStore(subscribe, snapshot, snapshot), save];

// Topic list, fetched once and kept across Community pages so the navbar never flickers.
let cachedTopics = null;
export function useTopics(enabled) {
  const [topics, setTopics] = useState(() => cachedTopics || []);
  useEffect(() => {
    if (!enabled) return undefined;
    let live = true;
    getTags().then((r) => { cachedTopics = r.tags || []; if (live) setTopics(cachedTopics); }).catch(() => {});
    return () => { live = false; };
  }, [enabled]);
  return topics;
}

// Author roles from serialize.js / store.js: host, host_guest, guest, staff.
// A dual host_guest member counts in both; staff only under Everyone.
export const byAudience = (audience) => (it) => {
  if (audience === 'everyone') return true;
  const role = it.author?.role;
  return audience === 'hosts' ? role === 'host' || role === 'host_guest' : role === 'guest' || role === 'host_guest';
};
