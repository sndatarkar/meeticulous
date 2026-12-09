// messageCatalog — the words behind every inline error (toasts, form banners).
//
// Sibling of errorCatalog.js (full error PAGES); same calm, plain voice. Read
// by errorMessage()/toastError() in utils/toastError.js — screens should never
// write their own `e.response?.data?.message || 'Failed'` again.
//
// BY_CODE  — server `code` values that deserve our own wording. Add one when a
//            server code's raw message is too technical for a person.
// BY_STATUS — used only when the server sent no usable message.

export const NETWORK_MESSAGE = 'We couldn’t reach Meeticulous. Check your connection and try again.';
export const GENERIC_MESSAGE = 'Something went wrong on our side. Please try again.';

export const BY_CODE = Object.freeze({
  BILLING_STATE_REQUIRED: 'Add your billing state so we can show the right tax, then try again.',
  COMMUNITY_TERMS_REQUIRED: 'Please accept the community guidelines to continue.',
  COMMUNITY_BANNED: 'Your community access is paused. Write to team@meeticulous.com if this seems wrong.',
  PAID_BOOKING_DELETE_BLOCKED: 'A paid booking can’t be deleted. Cancel or refund it instead.',
});

export const BY_STATUS = Object.freeze({
  400: 'Something in that request didn’t look right. Check it and try again.',
  401: 'Your session has ended. Sign in again to continue.',
  403: 'You don’t have access to this.',
  404: 'We couldn’t find that. It may have been moved or deleted.',
  408: 'That took too long. Please try again.',
  409: 'That changed while you were working. Refresh and try again.',
  413: 'That file is too large. Try a smaller one.',
  422: 'Some details need fixing. Check the form and try again.',
  429: 'You’re going a little fast. Wait a moment and try again.',
});
