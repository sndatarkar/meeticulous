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

export function toastError(err, fallback, opts) {
  return toast.error(errorMessage(err, fallback), opts);
}
