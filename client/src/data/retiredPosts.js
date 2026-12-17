// Blog posts that were taken down: vercel.json redirects each one to /blog, so that
// list is the single record of what is gone. Never link to one; the visitor (and
// Google) would land on the blog index instead of the page the link promised.
import { redirects } from '../../vercel.json';

const RETIRED = new Set(redirects.filter((r) => r.source.startsWith('/blog/')).map((r) => r.source));

// Takes a site path, e.g. '/blog/some-post' (a #hash or ?query is ignored).
export const isRetiredPath = (path) => RETIRED.has(String(path).replace(/[#?].*$/, '').replace(/\/$/, ''));
