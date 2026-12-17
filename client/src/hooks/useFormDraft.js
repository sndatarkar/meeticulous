import { useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { DRAFT_PREFIX, quiet } from '../utils/formDrafts';

/**
 * Keeps what a host typed in a form on this device until it is saved, so a refresh
 * or a closed tab doesn't lose it.
 *
 *   name     which form: 'service:new', 'service:edit:<id>'
 *   base     the form as it opened (empty, or the saved item)
 *   value    the form now
 *   restore  puts a kept draft back into the form
 *   ready    false while the form is still loading
 *   ignore   fields that fill themselves in: they alone never make a draft
 *
 * Returns { restored, discard, clear }: call clear() after a save or Cancel.
 *
 * A draft remembers the `base` it was written on. If the item has changed since (saved
 * on another device), the draft is dropped instead of put over the newer version.
 */
export const DRAFT_DAYS = 7;

const without = (o, keys) => JSON.stringify(Object.fromEntries(Object.entries(o || {}).filter(([k]) => !keys.includes(k))));
const drop = (key) => quiet(() => localStorage.removeItem(key));

export default function useFormDraft({ name, base, value, restore, ready = true, ignore = [] }) {
  const { user } = useAuth() || {};
  const key = user?.id ? `${DRAFT_PREFIX}${user.id}:${name}` : null;
  const [restored, setRestored] = useState(false);
  const live = useRef(null); // the key whose draft has been read, so writing may start
  const baseSig = without(base, ignore);
  const dirty = without(value, ignore) !== baseSig;
  const json = JSON.stringify(value);

  // Declared before the read below: on the first pass the form is still empty, and
  // writing then would wipe the draft about to be read.
  useEffect(() => {
    if (!key || !ready || live.current !== key) return;
    if (dirty) quiet(() => localStorage.setItem(key, JSON.stringify({ at: Date.now(), base: baseSig, value: JSON.parse(json) })));
    else drop(key);
  }, [key, ready, json, baseSig, dirty]);

  useEffect(() => {
    if (!key || !ready || live.current === key) return;
    live.current = key;
    const saved = quiet(() => JSON.parse(localStorage.getItem(key)));
    if (!saved) return;
    if (saved.base !== baseSig || !(Date.now() - saved.at < DRAFT_DAYS * 864e5)) { drop(key); return; }
    restore({ ...base, ...saved.value });
    setRestored(true);
  }, [key, ready]); // eslint-disable-line react-hooks/exhaustive-deps -- read once, when the form is ready

  return {
    restored: restored && dirty,
    discard: () => { restore(base); setRestored(false); },
    // Also stops writing: the form is on its way out.
    clear: () => { live.current = null; if (key) drop(key); },
  };
}
