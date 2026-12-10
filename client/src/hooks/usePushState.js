// Shared Web Push opt-in state for EnablePushCard (Notifications page) and
// PushPrompt (the per-session nudge). One source, so both agree on "is it on".
import { useCallback, useEffect, useState } from 'react';
import { useFeatures } from '../context/FeatureContext';
import { currentSubscription, disablePush, enablePush, isIos, isStandalone, pushSupported } from '../utils/push';

/**
 * kind: 'off' (flag off) | 'ios-tab' (iPhone Safari tab: must Add to Home Screen first)
 *       | 'unsupported' | 'ready'
 * state: 'checking' | 'idle' | 'on' | 'denied' | 'busy' | 'error'
 */
export default function usePushState() {
  const flagOn = useFeatures().flags.web_push === true; // strict: FeatureContext fails open
  const iosTab = isIos() && !isStandalone();
  const kind = !flagOn ? 'off' : iosTab ? 'ios-tab' : !pushSupported() ? 'unsupported' : 'ready';
  const [state, setState] = useState('checking');

  useEffect(() => {
    if (kind !== 'ready') return undefined;
    if (Notification.permission === 'denied') { setState('denied'); return undefined; }
    let live = true;
    const granted = Notification.permission === 'granted';
    currentSubscription()
      .then(async (s) => {
        if (s && granted) return 'on';
        if (!granted) return 'idle';
        // Permission already granted but no subscription on this device (granted
        // elsewhere, e.g. the cold-calling reminder ask, or a subscribe that failed
        // after Allow). No gesture is needed once granted, so re-subscribe quietly
        // and NEVER fall back to 'idle': 'idle' re-showed the nudge every session.
        const r = await enablePush();
        return r.ok ? 'on' : 'error';
      })
      .catch(() => (granted ? 'error' : 'idle'))
      .then((next) => { if (live) setState(next); });
    return () => { live = false; };
  }, [kind]);

  // MUST run from a tap: iOS only shows the permission prompt for a user gesture.
  const turnOn = useCallback(async () => {
    setState('busy');
    const r = await enablePush();
    const next = r.ok ? 'on' : r.reason === 'denied' ? 'denied' : r.reason === 'default' ? 'idle' : 'error';
    setState(next);
    return next;
  }, []);
  const turnOff = useCallback(async () => { setState('busy'); await disablePush(); setState('idle'); }, []);

  return { kind, state, turnOn, turnOff };
}
