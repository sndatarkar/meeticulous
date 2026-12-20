// Signup v2: the page a host builds BEFORE Google sign-in. Kept in localStorage
// (survives a new tab in the same browser) and also sent inside the signed
// Google sign-in state (survives an in-app browser handing them to Chrome).
// The server re-validates everything (server/utils/onboardingDraft.js).
const KEY = 'meet_onb_draft';

export const GOALS = ['first_clients', 'no_back_and_forth', 'paid_upfront', 'fuller_week'];

export function saveDraft(draft) {
  try { localStorage.setItem(KEY, JSON.stringify({ ...draft, at: Date.now() })); } catch { /* storage blocked */ }
}

// Drafts older than a day are stale: the host has moved on.
export function readDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!d || Date.now() - (d.at || 0) > 24 * 3600 * 1000) return null;
    const { at, ...draft } = d; // eslint-disable-line no-unused-vars
    return draft;
  } catch { return null; }
}

export function clearDraft() {
  try { localStorage.removeItem(KEY); } catch { /* storage blocked */ }
}

// base64url of UTF-8 JSON: matches Buffer.from(x, 'base64url') on the server.
export function encodeDraft(draft) {
  const bytes = new TextEncoder().encode(JSON.stringify(draft));
  let bin = '';
  bytes.forEach((b) => { bin += String.fromCharCode(b); });
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
