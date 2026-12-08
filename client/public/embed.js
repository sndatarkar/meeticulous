/*!
 * Meeticulous booking widget — inline embed.
 *
 *   <div class="meeticulous-embed" data-username="your-username"></div>
 *   <script src="https://meeticulous.com/embed.js" async></script>
 *
 * Optional: data-service="service-slug" opens one service directly.
 * Safe to include more than once and on pages with several widgets.
 */
(function () {
  var script = document.currentScript;
  var origin = script ? new URL(script.src).origin : 'https://meeticulous.com';
  var MIN_HEIGHT = 700; // room for the Razorpay checkout, which opens inside the frame

  function mount(el) {
    if (el.getAttribute('data-meeticulous-mounted')) return;
    var username = (el.getAttribute('data-username') || '').trim();
    if (!username) return;
    var service = (el.getAttribute('data-service') || '').trim();
    el.setAttribute('data-meeticulous-mounted', '1');

    var frame = document.createElement('iframe');
    frame.src = origin + '/embed/' + encodeURIComponent(username) + (service ? '/' + encodeURIComponent(service) : '');
    frame.title = 'Book with ' + username + ' on Meeticulous';
    frame.setAttribute('allow', 'payment');
    frame.setAttribute('loading', 'lazy');
    frame.style.cssText = 'width:100%;min-width:300px;height:' + MIN_HEIGHT + 'px;border:0;display:block;';
    el.appendChild(frame);
  }

  window.addEventListener('message', function (e) {
    if (e.origin !== origin || !e.data || e.data.type !== 'meeticulous:height') return;
    var frames = document.querySelectorAll('.meeticulous-embed iframe');
    for (var i = 0; i < frames.length; i++) {
      if (frames[i].contentWindow === e.source) {
        frames[i].style.height = Math.max(MIN_HEIGHT, Number(e.data.height) || 0) + 'px';
      }
    }
  });

  function mountAll() {
    var els = document.querySelectorAll('.meeticulous-embed');
    for (var i = 0; i < els.length; i++) mount(els[i]);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountAll);
  else mountAll();
})();
