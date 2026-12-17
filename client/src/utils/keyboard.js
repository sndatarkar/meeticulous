// Is the on-screen keyboard up? Sets two things on <html>, for index.css to use:
//   .kb-open     while it is up: the bottom tab bar steps aside, pinned buttons drop
//                to the keyboard's edge.
//   --kb-inset   how much of the page it covers. 0 where the browser shrinks the page
//                instead (Android, `interactive-widget=resizes-content` in index.html);
//                the keyboard's height where it is drawn on top (iPhone).
//
// Focus alone can't answer this. Android's Back button closes the keyboard and leaves
// the field focused, which used to keep the tab bar hidden for good. Nor can
// `innerHeight - visualViewport.height`: on Android both shrink together. So: a text
// field has focus AND the visible height is far short of what this screen gives.
const root = document.documentElement;
const FIELD = 'textarea, [contenteditable="true"], input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"], [type="submit"], [type="file"], [type="color"])';
// Browser bars leave 75-88% of the screen to the page; with a keyboard it is 25-65%.
const OPEN_BELOW = 0.7;

// Works from the width, so browser zoom and rotation need no stored "full height".
function fullHeight() {
  const short = Math.min(window.screen.width, window.screen.height);
  const long = Math.max(window.screen.width, window.screen.height);
  const portrait = window.innerWidth <= short * 1.1;
  return window.innerWidth * (portrait ? long / short : short / long);
}

export default function watchKeyboard() {
  const vv = window.visualViewport;
  if (!vv) return () => {};

  const update = () => {
    const el = document.activeElement;
    // A field inside the chrome that hides (the profile dock's handle box) doesn't
    // count, or it would vanish under the guest's finger.
    const typing = !!el?.matches?.(FIELD) && !el.closest('.mt-hide-while-typing')
      && window.matchMedia('(pointer: coarse)').matches;
    const open = typing && vv.height * vv.scale < fullHeight() * OPEN_BELOW;
    const inset = open ? Math.max(0, Math.round(window.innerHeight - vv.height * vv.scale - vv.offsetTop)) : 0;
    const opened = open && !root.classList.contains('kb-open');
    root.classList.toggle('kb-open', open);
    root.style.setProperty('--kb-inset', `${inset}px`);
    // Once, as it opens, and only if needed (`nearest`): html.kb-open's scroll-padding
    // keeps the field clear of the pinned button.
    if (opened) el.scrollIntoView?.({ block: 'nearest' });
  };

  // After the event, so document.activeElement is the new field, not the old one.
  let timer;
  const later = () => { clearTimeout(timer); timer = setTimeout(update, 0); };
  const on = [[vv, 'resize'], [vv, 'scroll'], [document, 'focusin'], [document, 'focusout'], [window, 'pageshow']];
  on.forEach(([t, e]) => t.addEventListener(e, later));
  return () => {
    clearTimeout(timer);
    on.forEach(([t, e]) => t.removeEventListener(e, later));
    root.classList.remove('kb-open');
    root.style.removeProperty('--kb-inset');
  };
}
