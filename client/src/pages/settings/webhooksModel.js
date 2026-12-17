// Settings → Integrations → Webhooks: the words, without any rendering.
export const WEBHOOK_EVENTS = ['booking.confirmed', 'booking.rescheduled', 'booking.cancelled'];

const EVENT_LABEL = { 'booking.confirmed': 'Booked', 'booking.rescheduled': 'Rescheduled', 'booking.cancelled': 'Cancelled' };
export const eventLabel = (type) => EVENT_LABEL[type] || 'Booking';

/** A delivery waits as 'pending' both before its first try and between retries. */
export const deliveryLabel = ({ status, attempts }) => {
  if (status === 'delivered') return 'Delivered';
  if (status === 'failed') return 'Failed';
  return attempts > 0 ? 'Retrying' : 'Sending';
};

const TEST_ERROR = {
  timeout: 'It took too long to answer.',
  blocked_address: "We can't send to this address.",
  redirect: 'This link sends us somewhere else. Use the final link.',
  network: "We couldn't reach this address.",
};
export const testResultText = ({ ok, error, status_code: code }) => {
  if (ok) return 'Test sent. Check your tool for a booking from Test Guest.';
  if (error === 'http_error') return `It answered with an error (status ${code}).`;
  // secret_unavailable, and anything we have no words for yet, is ours to fix.
  return TEST_ERROR[error] || 'Something went wrong on our side. Please contact support.';
};

/** 'https://hook.make.com/abc' → { host: 'hook.make.com', rest: '/abc' } */
export const splitUrl = (url) => {
  try {
    const u = new URL(url);
    return { host: u.host, rest: url.slice(url.indexOf(u.host) + u.host.length) };
  } catch { return { host: url, rest: '' }; }
};
