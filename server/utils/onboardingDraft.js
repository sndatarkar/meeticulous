// Host signup v2: the answers a host gives BEFORE Google sign-in (profession,
// goal, first service, monthly target). They ride inside the signed OAuth state
// so they survive an in-app browser bouncing the host to Chrome, then the
// callback stores them on the new profile for the client to apply.
// Everything here is untrusted browser input: validate, never trust.

const GOALS = ["first_clients", "no_back_and_forth", "paid_upfront", "fuller_week"];
const DURATIONS = [15, 30, 45, 60];
const MAX_PRICE = 1000000; // ₹10 lakh: well past any real session price
const MAX_ENCODED = 2000; // keeps the Google redirect URL short

const cleanDraft = (raw) => {
  if (!raw || typeof raw !== "object") return null;
  const profession = String(raw.profession || "").trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{1,59}$/.test(profession)) return null;

  const s = raw.service;
  if (!s || typeof s !== "object") return null;
  const title = String(s.title || "").trim().slice(0, 80);
  if (!title) return null;
  const duration = Number(s.duration);
  if (!DURATIONS.includes(duration)) return null;
  const price = Math.floor(Number(s.price));
  if (!Number.isFinite(price) || price < 0 || price > MAX_PRICE) return null;

  const t = Number(raw.target);
  const target = raw.target == null || !Number.isFinite(t) ? null : Math.min(30, Math.max(1, Math.round(t)));

  return {
    profession,
    goal: GOALS.includes(raw.goal) ? raw.goal : null,
    service: { title, duration, price },
    target,
  };
};

const encodeDraft = (draft) => Buffer.from(JSON.stringify(draft), "utf8").toString("base64url");

const decodeDraft = (encoded) => {
  if (typeof encoded !== "string" || !encoded || encoded.length > MAX_ENCODED) return null;
  try {
    return cleanDraft(JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")));
  } catch {
    return null;
  }
};

module.exports = { cleanDraft, encodeDraft, decodeDraft, GOALS, DURATIONS };
