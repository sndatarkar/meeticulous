// An open folder: its passes in full on an ink scrim. The cards fly out of the folder that
// was clicked and back into it. Close, Esc, a click outside a card or a drag down closes it.
// Mount it to open, unmount it to close; `onClose` runs once the cards are back.
import { useEffect, useId, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link, useNavigate } from 'react-router-dom';
import { useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import { nextLine } from '../../pages/guest/membershipActions';
import { btnSoft } from '../../pages/guest/GuestKit';
import { isLive, subPass } from '../../utils/passFolders';
import MemberPass from './MemberPass';
import '../../styles/passFolders.css';

const FOCUSABLE = 'a[href],button:not([disabled])';
const DRAG_START = 8; // px before a press counts as a drag, so a shaky click never closes
const CLOSE_AT = 110; // px
const FLICK = 0.11; // px per ms

// Under the card, only what the card itself does not say.
const note = (s) => (s.status === 'past_due' || (s.scheduled_change && !s.cancel_at_period_end) ? nextLine(s) : '');

/** `origin`: the folder's button. `animate={false}` (opened by keyboard): no flight. */
export default function PassGallery({ folder, origin, actions, onClose, animate = true }) {
  const { title, subs } = folder;
  const ref = useRef(null);
  const panelRef = useRef(null);
  const closeRef = useRef(null);
  const drag = useRef(null);
  const dragged = useRef(false);
  const closing = useRef(false);
  const titleId = useId();
  const navigate = useNavigate();
  const fly = !useReducedMotion() && animate;

  const cards = () => [...ref.current.querySelectorAll('.pgal-card')];
  const fade = (opacity) => ref.current.querySelectorAll('.pgal-fade').forEach((el) => { el.style.opacity = opacity; });

  // Put every card where the folder is. Measured from the layout, not from where a card is
  // drawn, so it holds for a card that is mid-drag or mid-flight.
  const tuckIn = () => {
    const from = panelRef.current.getBoundingClientRect();
    const to = origin.getBoundingClientRect();
    const all = cards();
    const step = Math.min(48, 240 / all.length); // many passes: the last one must not keep them waiting
    all.forEach((el, i) => {
      const x = to.left + to.width / 2 - (from.left + el.offsetLeft + el.offsetWidth / 2);
      const y = to.top + to.height * 0.4 - (from.top + el.offsetTop + el.offsetHeight / 2);
      const scale = Math.max(0.42, Math.min(0.72, (to.width * 0.84) / (el.offsetWidth || 1)));
      el.style.transitionDelay = `${i * step}ms`;
      el.style.transform = `translate(${x}px, ${y}px) scale(${scale}) rotate(${(i - (all.length - 1) / 2) * 3}deg)`;
      el.style.opacity = '0';
    });
  };

  const close = async () => {
    if (closing.current) return;
    closing.current = true;
    if (fly && origin.isConnected) {
      const root = ref.current;
      root.dataset.flight = 'back';
      fade('');
      tuckIn();
      await Promise.allSettled((root.getAnimations?.({ subtree: true }) || []).map((a) => a.finished));
    }
    onClose();
  };
  const latestClose = useRef(close);
  useEffect(() => { latestClose.current = close; });

  useLayoutEffect(() => {
    closeRef.current.focus({ preventScroll: true });
    if (fly) {
      const root = ref.current;
      root.dataset.flight = 'out';
      tuckIn();
      root.getBoundingClientRect(); // commit the start, so the way out is a transition
      delete root.dataset.flight;
      cards().forEach((el) => { el.style.transform = ''; el.style.opacity = ''; });
    }
    // The folder may be gone (its last pass was cancelled): the page then takes the focus.
    return () => { if (origin.isConnected) origin.focus({ preventScroll: true }); };
    // Once, on open.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const onKey = (e) => {
      // The confirm sheet opens over the gallery and has its own Esc and Tab.
      if ([...document.querySelectorAll('[aria-modal="true"]')].some((d) => d !== ref.current)) return;
      if (e.key === 'Escape') { latestClose.current(); return; }
      if (e.key !== 'Tab') return;
      const f = [...ref.current.querySelectorAll(FOCUSABLE)];
      const at = document.activeElement;
      const inside = f.includes(at);
      const next = e.shiftKey ? (!inside || at === f[0]) && f[f.length - 1] : (!inside || at === f[f.length - 1]) && f[0];
      if (next) { e.preventDefault(); next.focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, []);

  // Fresh data can take away the button that had the focus.
  useEffect(() => { if (!ref.current.contains(document.activeElement)) closeRef.current.focus({ preventScroll: true }); }, [subs]);

  // A mouse drags a card. A finger drags the header bar only, so the list still scrolls.
  const onPointerDown = (e) => {
    if (drag.current || closing.current || e.button !== 0 || e.target.closest('a,button')) return;
    const el = e.target.closest('.pgal-bar') ? panelRef.current : e.pointerType === 'mouse' && e.target.closest('.pgal-card');
    if (el) drag.current = { id: e.pointerId, el, y: e.clientY, at: Date.now(), dy: 0, on: false };
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    if (e.buttons === 0) { endDrag(e); return; } // let go where we could not hear it
    d.dy = e.clientY - d.y;
    if (!d.on) {
      if (Math.abs(d.dy) < DRAG_START) return;
      d.on = true;
      ref.current.dataset.dragging = '';
      ref.current.setPointerCapture?.(d.id);
      d.el.style.transitionDelay = '';
      d.el.dataset.lifted = '';
    }
    // Up is not a way out: it gives a little, then holds.
    d.el.style.transform = `translateY(${d.dy > 0 ? d.dy : d.dy * 0.15}px)`;
    fade(String(Math.max(0.35, 1 - Math.max(0, d.dy) / 480)));
  };
  // Only a real release can close; a cancelled or lost pointer settles back.
  // A finger starts out captured by what it pressed, so losing that capture to the dialog is not an end.
  const endDrag = (e) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    if (!d.on) return;
    delete ref.current.dataset.dragging;
    // The browser sends its click straight after this, before the timer runs.
    dragged.current = true;
    setTimeout(() => { dragged.current = false; }, 0);
    if (e.type === 'pointerup' && (d.dy > CLOSE_AT || d.dy / (Date.now() - d.at) > FLICK)) { close(); return; }
    d.el.style.transform = '';
    fade('');
    // It stays on top until it is back in place, unless it has been picked up again by then.
    Promise.allSettled((d.el.getAnimations?.() || []).map((a) => a.finished)).then(() => {
      if (!(drag.current?.on && drag.current.el === d.el)) delete d.el.dataset.lifted;
    });
  };
  const onClickCapture = (e) => { if (dragged.current) { e.preventDefault(); e.stopPropagation(); } };
  const onClick = (e) => { if (!e.target.closest('.pgal-item,.pgal-bar')) close(); };

  return createPortal(
    <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} className="dash pgal"
      onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={endDrag} onPointerCancel={endDrag} onLostPointerCapture={(e) => e.target === e.currentTarget && endDrag(e)}
      onClickCapture={onClickCapture} onClick={onClick} onDragStart={(e) => e.preventDefault()}>
      <div className="pgal-scrim pgal-fade" aria-hidden="true" />
      <div ref={panelRef} className="pgal-panel">
        <div className="pgal-bar pgal-fade">
          <h2 id={titleId} className="pgal-title">{title} memberships</h2>
          <span className="pgal-count">{subs.length} {subs.length === 1 ? 'pass' : 'passes'}</span>
          <button ref={closeRef} type="button" className="pgal-close" aria-label="Close" onClick={close}><X size={20} aria-hidden="true" /></button>
        </div>
        <ul className="pgal-list">
          {subs.map((s) => {
            const page = s.host?.username;
            return (
              <li key={s.id} className="pgal-item">
                <div className="pgal-card">
                  <MemberPass view={subPass(s)} onDetails={page ? () => navigate(`/user/memberships/${page}`) : undefined} />
                </div>
                <div className="pgal-under pgal-fade">
                  {note(s) && <p className="pgal-note">{note(s)}</p>}
                  {isLive(s) ? <div className="pgal-actions">{actions(s)}</div>
                    : page && !s.host.page_closed && <Link to={`/${page}/membership`} className={btnSoft}>Join again</Link>}
                </div>
              </li>
            );
          })}
        </ul>
        <p className="pgal-hint pgal-fade">Drag any pass down to close</p>
      </div>
    </div>,
    document.body,
  );
}
