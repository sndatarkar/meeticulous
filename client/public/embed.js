/*!
 * Meeticulous booking widget.
 *
 *   <div class="meeticulous-embed" data-username="your-username"></div>
 *   <script src="https://meeticulous.com/embed.js" async></script>
 *
 * Options (data-* on the div):
 *   data-service="slug"     open one service directly
 *   data-mode="inline"      the booking page sits in your page (default)
 *   data-mode="popup"       a button that opens booking in a popup. Put your own
 *                           button/link inside the div to use it as the trigger instead.
 *   data-mode="floating"    a "Book now" button pinned to the bottom-right corner
 *   data-text="Book a call" button label (popup + floating)
 *   data-color="#960D32"    button colour (popup + floating)
 *   data-name / data-email / data-phone
 *                           pre-fill the guest's details (e.g. your signed-in member).
 *                           Sent to the booking frame by postMessage, never in the URL.
 *   data-redirect="https://your-site.com/thanks"
 *                           go here after a booking (adds ?booking_id=…)
 *
 * When a booking is confirmed:
 *   - a "meeticulous:booking" DOM event fires on the div (it bubbles to document):
 *       document.addEventListener('meeticulous:booking', function (e) { console.log(e.detail); });
 *     e.detail = { booking_id, service, service_title, scheduled_at, duration, amount,
 *                  currency, username } — no guest name, email or phone.
 *   - if Google Tag Manager is on the page: dataLayer.push({ event: 'meeticulous_booking',
 *     booking_id, service, value: amount, currency })
 *   - data-redirect, if set, runs 1.5s later (the guest sees the confirmation first).
 *
 * Colours come from the brand tokens (design-system/tokens): this file runs on the
 * host's own page, where our CSS variables don't exist.
 *
 * Safe to include more than once and on pages with several widgets.
 */
(function () {
  var script = document.currentScript;
  var origin = script ? new URL(script.src).origin : 'https://meeticulous.com';
  var MIN_HEIGHT = 700; // inline: room for the Razorpay checkout, which opens inside the frame
  var POPUP_NAME = 'meeticulous-popup'; // the frame reads window.name to know it may scroll
  var DEFAULT_COLOR = '#960D32';

  function frameSrc(username, service) {
    return origin + '/embed/' + encodeURIComponent(username) + (service ? '/' + encodeURIComponent(service) : '');
  }

  // Readable label on any brand colour.
  function textOn(hex) {
    var h = hex.replace('#', '');
    if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
    var r = parseInt(h.substr(0, 2), 16), g = parseInt(h.substr(2, 2), 16), b = parseInt(h.substr(4, 2), 16);
    return (r * 299 + g * 587 + b * 114) / 1000 > 160 ? '#2B0A14' : '#ffffff';
  }

  function makeFrame(src, name) {
    var frame = document.createElement('iframe');
    frame.src = src;
    frame.title = 'Book on Meeticulous';
    frame.setAttribute('allow', 'payment');
    if (name) frame.name = name;
    return frame;
  }

  /* ── Frames ↔ the div that owns them (for prefill + booking events) ─── */
  // A popup frame is shared by every trigger with the same booking URL; its owner
  // is the trigger last used, so data-name / data-redirect follow that button.
  var owners = []; // { frame, el, popup }
  function setOwner(frame, el, popup) {
    for (var i = 0; i < owners.length; i++) if (owners[i].frame === frame) { owners[i].el = el; return; }
    owners.push({ frame: frame, el: el, popup: popup });
  }
  function ownerOf(source) {
    for (var i = 0; i < owners.length; i++) if (owners[i].frame.contentWindow === source) return owners[i];
    return null;
  }

  function sendPrefill(o) {
    var p = {}, any = false;
    ['name', 'email', 'phone'].forEach(function (k) {
      var v = (o.el.getAttribute('data-' + k) || '').trim();
      if (v) { p[k] = v; any = true; }
    });
    // targetOrigin = our origin: guest details only ever reach the Meeticulous frame.
    if (any) o.frame.contentWindow.postMessage({ type: 'meeticulous:prefill', prefill: p }, origin);
  }

  function onBooking(o, booking) {
    var detail = {};
    for (var k in booking) detail[k] = booking[k];
    detail.username = o.el.getAttribute('data-username');
    var ev;
    try { ev = new CustomEvent('meeticulous:booking', { detail: detail, bubbles: true }); }
    catch (err) { ev = document.createEvent('CustomEvent'); ev.initCustomEvent('meeticulous:booking', true, false, detail); }
    o.el.dispatchEvent(ev);
    if (window.dataLayer && typeof window.dataLayer.push === 'function') {
      window.dataLayer.push({
        event: 'meeticulous_booking', booking_id: detail.booking_id, service: detail.service,
        value: detail.amount, currency: detail.currency,
      });
    }
    var redirect = (o.el.getAttribute('data-redirect') || '').trim();
    if (/^https?:\/\//i.test(redirect)) {
      var url = new URL(redirect);
      if (detail.booking_id) url.searchParams.set('booking_id', detail.booking_id);
      setTimeout(function () { window.location.assign(url.href); }, 1500);
    }
  }

  window.addEventListener('message', function (e) {
    if (e.origin !== origin || !e.data) return;
    var o = ownerOf(e.source);
    if (!o) return;
    if (e.data.type === 'meeticulous:height' && !o.popup) {
      o.frame.style.height = Math.max(MIN_HEIGHT, Number(e.data.height) || 0) + 'px';
    } else if (e.data.type === 'meeticulous:ready') {
      sendPrefill(o);
    } else if (e.data.type === 'meeticulous:booking_confirmed' && e.data.booking) {
      onBooking(o, e.data.booking);
    }
  });

  /* ── Inline ─────────────────────────────────────────────────────────── */
  function mountInline(el, src) {
    var frame = makeFrame(src);
    frame.setAttribute('loading', 'lazy');
    frame.style.cssText = 'width:100%;min-width:300px;height:' + MIN_HEIGHT + 'px;border:0;display:block;';
    setOwner(frame, el, false);
    el.appendChild(frame);
  }

  /* ── Popup (shared by popup + floating) ─────────────────────────────── */
  // One modal per booking URL, built on first use and kept, so reopening is instant.
  var popups = {};
  var lastFocus = null;

  function injectStyles() {
    if (document.getElementById('meeticulous-embed-css')) return;
    var css =
      '.mt-pop{position:fixed;inset:0;z-index:2147483000;display:none;align-items:center;justify-content:center;background:rgba(43,10,20,.55);padding:16px;box-sizing:border-box}' +
      '.mt-pop.mt-open{display:flex}' +
      '.mt-pop-box{position:relative;width:100%;max-width:1040px;height:100%;max-height:820px;background:#FBF5F3;border-radius:24px;overflow:hidden;box-shadow:0 24px 64px rgba(0,0,0,.3)}' +
      '.mt-pop-box iframe{width:100%;height:100%;border:0;display:block;position:relative}' +
      '.mt-pop-load{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:500 14px/1.4 system-ui,sans-serif;color:#2B0A14}' +
      '.mt-pop-x{position:absolute;top:12px;right:12px;z-index:2;width:40px;height:40px;border:0;border-radius:999px;background:#fff;color:#2B0A14;font:400 24px/40px system-ui,sans-serif;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.15)}' +
      '.mt-pop-x:focus-visible,.mt-btn-mt:focus-visible{outline:3px solid #2B0A14;outline-offset:2px}' +
      '.mt-btn-mt{display:inline-flex;align-items:center;gap:8px;border:0;border-radius:999px;padding:12px 24px;font:600 15px/1.2 system-ui,-apple-system,"Segoe UI",sans-serif;cursor:pointer;box-shadow:0 2px 6px rgba(0,0,0,.12);transition:transform .15s ease,box-shadow .15s ease}' +
      '.mt-btn-mt:hover{transform:translateY(-1px);box-shadow:0 6px 16px rgba(0,0,0,.18)}' +
      '.mt-float{position:fixed;right:20px;bottom:20px;z-index:2147482999;padding:14px 26px;box-shadow:0 8px 24px rgba(0,0,0,.22)}' +
      '@media (max-width:640px){.mt-pop{padding:0}.mt-pop-box{max-height:none;border-radius:0}.mt-float{right:16px;bottom:16px}}' +
      '@media (prefers-reduced-motion:reduce){.mt-btn-mt{transition:none}.mt-btn-mt:hover{transform:none}}';
    var style = document.createElement('style');
    style.id = 'meeticulous-embed-css';
    style.textContent = css;
    document.head.appendChild(style);
  }

  function getPopup(src, el) {
    if (popups[src]) { setOwner(popups[src].querySelector('iframe'), el, true); return popups[src]; }
    var wrap = document.createElement('div');
    wrap.className = 'mt-pop';
    wrap.setAttribute('role', 'dialog');
    wrap.setAttribute('aria-modal', 'true');
    wrap.setAttribute('aria-label', 'Book on Meeticulous');
    wrap.innerHTML = '<div class="mt-pop-box"><div class="mt-pop-load">Loading…</div>' +
      '<button type="button" class="mt-pop-x" aria-label="Close booking">&times;</button></div>';
    var box = wrap.firstChild;
    var frame = makeFrame(src, POPUP_NAME);
    setOwner(frame, el, true);
    box.appendChild(frame);
    wrap.addEventListener('click', function (e) { if (e.target === wrap) close(wrap); });
    box.querySelector('.mt-pop-x').addEventListener('click', function () { close(wrap); });
    document.body.appendChild(wrap);
    popups[src] = wrap;
    return wrap;
  }

  var prevOverflow = '';
  function open(src, el) {
    var pop = getPopup(src, el);
    lastFocus = document.activeElement;
    prevOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    pop.classList.add('mt-open');
    pop.querySelector('.mt-pop-x').focus();
    // This trigger may carry other details than the one that preloaded the frame.
    // If the frame isn't ready yet the message is dropped and "ready" sends it again.
    var o = ownerOf(pop.querySelector('iframe').contentWindow);
    if (o) sendPrefill(o);
  }
  function close(pop) {
    pop.classList.remove('mt-open');
    document.documentElement.style.overflow = prevOverflow;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    for (var k in popups) if (popups[k].classList.contains('mt-open')) close(popups[k]);
  });

  function makeButton(el, extraClass) {
    var color = el.getAttribute('data-color') || '';
    if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(color)) color = DEFAULT_COLOR;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'mt-btn-mt' + (extraClass ? ' ' + extraClass : '');
    btn.textContent = el.getAttribute('data-text') || 'Book now';
    btn.style.background = color;
    btn.style.color = textOn(color);
    return btn;
  }

  function mountPopup(el, src, floating) {
    injectStyles();
    // A host's own button/link inside the div becomes the trigger (popup mode only).
    var trigger = !floating && el.firstElementChild ? el.firstElementChild : makeButton(el, floating ? 'mt-float' : '');
    if (!trigger.parentNode) (floating ? document.body : el).appendChild(trigger);
    trigger.addEventListener('click', function (e) { e.preventDefault(); open(src, el); });
    // Start loading on intent, so the popup is usually ready by the time it opens.
    trigger.addEventListener('mouseenter', function () { getPopup(src, el); }, { once: true });
    trigger.addEventListener('focus', function () { getPopup(src, el); }, { once: true });
  }

  /* ── Mount ──────────────────────────────────────────────────────────── */
  var floatingMounted = false;
  function mount(el) {
    if (el.getAttribute('data-meeticulous-mounted')) return;
    var username = (el.getAttribute('data-username') || '').trim();
    if (!username) return;
    el.setAttribute('data-meeticulous-mounted', '1');
    var src = frameSrc(username, (el.getAttribute('data-service') || '').trim());
    var mode = (el.getAttribute('data-mode') || 'inline').toLowerCase();
    if (mode === 'floating') {
      if (floatingMounted) return; // one corner button per page
      floatingMounted = true;
      mountPopup(el, src, true);
    } else if (mode === 'popup') {
      mountPopup(el, src, false);
    } else {
      mountInline(el, src);
    }
  }

  function mountAll() {
    var els = document.querySelectorAll('.meeticulous-embed');
    for (var i = 0; i < els.length; i++) mount(els[i]);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountAll);
  else mountAll();
})();
