// Is this browser one of ours? Team visits were most of the events in our own counter,
// and IP filters miss mobile, so the browser itself carries a plain on/off note (no id).
//
// Set by a signed-in admin session (AdminLayout) or by opening any page with ?mt_team=1;
// ?mt_team=0 clears it. It stays after sign-out on purpose: the same person then browses
// the public site.
const KEY = 'mt_team';

export function isTeam() {
  try { return localStorage.getItem(KEY) === '1'; } catch { return false; }
}

export function setTeam(on) {
  try {
    if (on) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch { /* storage blocked: this browser cannot be marked */ }
}

// Read while the module loads, so the very first page view already knows.
try {
  const link = new URLSearchParams(window.location.search).get(KEY);
  if (link === '1' || link === '0') setTeam(link === '1');
} catch { /* no window */ }
