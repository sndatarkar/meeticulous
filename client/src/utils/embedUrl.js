// Turns a host's pasted video link into a frameable embed URL (the raw
// watch/view pages refuse to load in an iframe). Anything unknown passes through.
export function toEmbedUrl(url) {
  if (!url) return url;
  let u;
  try { u = new URL(url); } catch { return url; }
  const host = u.hostname.replace(/^www\./, "").replace(/^m\./, "");
  const seg = u.pathname.split("/").filter(Boolean);
  let id;
  if (host === "youtu.be") id = seg[0];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    id = u.searchParams.get("v") || (["shorts", "embed", "live"].includes(seg[0]) ? seg[1] : null);
  }
  if (id) return `https://www.youtube-nocookie.com/embed/${id}`;
  if (host === "vimeo.com" && /^\d+$/.test(seg[0] || "")) return `https://player.vimeo.com/video/${seg[0]}`;
  if (host === "drive.google.com" && seg[0] === "file" && seg[1] === "d" && seg[2]) return `https://drive.google.com/file/d/${seg[2]}/preview`;
  return url;
}
