// Where useFormDraft keeps its drafts. Apart from the hook so AuthContext can clear
// them on log out without importing something that imports AuthContext.
export const DRAFT_PREFIX = 'mt_draft:';

// Storage can be full, blocked or junk. A draft is a safety net: never an error.
export const quiet = (fn) => { try { return fn(); } catch { return null; } };

export const clearAllDrafts = () => quiet(() => {
  Object.keys(localStorage).filter((k) => k.startsWith(DRAFT_PREFIX)).forEach((k) => localStorage.removeItem(k));
});
