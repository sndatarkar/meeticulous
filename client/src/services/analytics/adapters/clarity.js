// Microsoft Clarity adapter. Clarity is QUALITATIVE only — heatmaps + session
// replay, viewed in Clarity's own dashboard. It has no quantitative event API we
// integrate into our KPIs, so track()/page() are intentionally thin: we only push
// identify + custom tags so replays are filterable by user/role/event in Clarity.
//
// Clarity records the page and its address as they are. It loads only on addresses
// with nothing private in them, and stops for good (until a reload) when the visitor
// moves to one that has.
import { isCleanLocation } from '../cleanLocation';

const PROJECT_ID = import.meta.env.VITE_CLARITY_PROJECT_ID;

let loaded = false;
let stopped = false;
const q = (...args) => { try { window.clarity?.(...args); } catch (_) {} };

export default {
  name: 'clarity',
  consent: 'analytics',
  init() {
    if (loaded || !PROJECT_ID || typeof window === 'undefined' || !isCleanLocation()) return;
    loaded = true;
    /* eslint-disable */
    (function(c,l,a,r,i,t,y){c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
      t=l.createElement(r);t.async=1;t.src='https://www.clarity.ms/tag/'+i;
      y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y)})(window,document,'clarity','script',PROJECT_ID);
    /* eslint-enable */
  },
  identify(id, props = {}) {
    // custom-id + friendly fields so sessions are searchable in Clarity.
    q('identify', String(id), undefined, undefined, props.name);
    if (props.role) q('set', 'role', String(props.role));
    if (props.plan) q('set', 'plan', String(props.plan));
  },
  track(event) { if (!stopped) q('event', event); },
  page() {
    if (stopped) return;
    if (!loaded) this.init(); // landed on a private address, now on a clean one
    else if (!isCleanLocation()) { stopped = true; q('stop'); }
  },
};
