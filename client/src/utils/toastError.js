// toastError — the ONE way to show an API error to a person.
//
//   catch (e) { toastError(e, 'Could not save your service'); }
//
// The fallback is what the screen was trying to do; it is used when the
// server's own words aren't fit to show. Order, most specific first:
//   1. no response at all     → connection message
//   2. a known server `code`  → messageCatalog wording
//   3. a 4xx with a message   → the server's message (it is written for people;
//                               errorMiddleware already hides every 5xx detail)
//   4. a 5xx                  → the screen's fallback, else the generic line
//   5. a 4xx without message  → the status wording, else the fallback
import { createElement as h } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { BY_CODE, BY_STATUS, NETWORK_MESSAGE, GENERIC_MESSAGE } from '../config/messageCatalog';

export function errorMessage(err, fallback) {
  const res = err?.response;
  if (err && !res && (err.isAxiosError || err.request || err.message === 'Network Error')) return NETWORK_MESSAGE;
  const data = res?.data || {};
  if (data.code && BY_CODE[data.code]) return BY_CODE[data.code];
  const status = res?.status;
  const serverMsg = typeof data.message === 'string' && data.message.trim() ? data.message : null;
  if (status >= 500) return fallback || GENERIC_MESSAGE;
  if (status >= 400 && serverMsg) return serverMsg;
  return BY_STATUS[status] || fallback || GENERIC_MESSAGE;
}

// A plan limit (the server sets upgrade_required: planMiddleware, hostController, the AI
// writes quota) is the moment to offer Pro: the toast carries a "See Pro" link. Only
// that flag decides it, so a 403 on someone else's resource stays a plain error.
// (.js file, so createElement rather than JSX. The Toaster sits inside the router.
// The toast is ink (--bg-inverse): the link is blush, since maroon on ink is ~2:1.)
export function toastError(err, fallback, opts) {
  const msg = errorMessage(err, fallback);
  if (err?.response?.data?.upgrade_required !== true) return toast.error(msg, opts);
  return toast.error((t) => h('span', null, msg, ' ',
    h(Link, { to: '/dashboard/upgrade?src=limit', onClick: () => toast.dismiss(t.id), className: 'font-semibold text-blush underline' }, 'See Pro')),
  { duration: 6000, ...opts });
}
