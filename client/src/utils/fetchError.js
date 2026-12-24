/**
 * fetchError.js — classify a rejected API call for public, prerendered pages.
 *
 * A rejection is a genuine "this resource does not exist" ONLY on an HTTP 404.
 * Every other rejection — a network error/timeout (no response), a 5xx, or a
 * 429/403 from an edge rate-limit or IP guard — is transient/environmental.
 *
 * Why this matters: data-driven public pages (blog posts, host/service pages)
 * render the branded ErrorPage on a failed fetch, and ErrorLayout hard-codes
 * `noindex`. A JS-rendering crawler (Google's WRS) that hits a transient API
 * failure would therefore render `noindex` over a LIVE, prerendered page and
 * drop it from search. Treating only a real 404 as "not found" keeps a live
 * page indexable through a blip. See BlogPost.jsx.
 */
export const isNotFoundError = (err) => err?.response?.status === 404;

/** Why a host's page is shut (404 on a page, 409 on a sale): the API's code, or null. */
export const HOST_SUSPENDED = 'HOST_SUSPENDED';
export const isClosedCode = (code) => code === HOST_SUSPENDED || code === 'HOST_PAGE_CLOSED';
export const closedReason = (err) => {
  const code = err?.response?.data?.code;
  return isClosedCode(code) ? code : null;
};

/**
 * For SIGNED-IN pages only (dashboard, guest space): which branded ErrorPage a
 * failed load should show, or null to keep the page's own retry state.
 *
 * Here a 403 is real ("this belongs to someone else"), unlike on public pages
 * where it is an edge/IP guard — never use this on a public, prerendered page.
 * A 403 that asks for an upgrade is a plan gate, not an error: the page shows
 * its upgrade prompt, so it returns null.
 */
export const privateErrorCode = (err) => {
  const status = err?.response?.status;
  if (status === 404) return 404;
  if (status === 403 && !err.response.data?.upgrade_required) return 403;
  return null;
};
