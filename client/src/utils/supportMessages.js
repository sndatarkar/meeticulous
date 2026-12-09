// Merge a fetched or broadcast batch of support messages into what the panel holds,
// by id. Private attachments arrive as 1-hour signed URLs and every signing mints a
// new token, so a held message's url is swapped only once it is older than
// ATTACH_REFRESH_MS — never on every poll, which would reload every image each tick.
// Other fields of a held message are never touched. Returns `prev` when unchanged.
export const ATTACH_REFRESH_MS = 45 * 60 * 1000;

export function mergeMessages(prev, incoming, now = Date.now()) {
  let out = prev;
  for (const m of incoming || []) {
    const i = out.findIndex((x) => x.id === m.id);
    if (i < 0) {
      out = [...out, m.attachment_url ? { ...m, _signedAt: now } : m];
      continue;
    }
    const held = out[i];
    if (m.attachment_url && held.attachment_url !== m.attachment_url && now - (held._signedAt || 0) > ATTACH_REFRESH_MS) {
      out = out.slice();
      out[i] = { ...held, attachment_url: m.attachment_url, _signedAt: now };
    }
  }
  return out;
}
