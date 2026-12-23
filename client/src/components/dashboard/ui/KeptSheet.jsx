// KeptSheet — the Kept bottom sheet (phone) / dialog (desktop).
//
// Phone: rises from the bottom with a grab handle; swipe the handle or header
// down, tap the backdrop or press Esc to close. Page scroll is locked while open,
// height caps at 92dvh and the footer pads for the home indicator.
// Desktop (lg+): the same content as a centred 32px-radius dialog.
//
// The drag starts only from the handle/header (dragControls), so scrolling a long
// form inside the sheet never gets mistaken for a swipe-to-close.
import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion, useDragControls, useReducedMotion } from 'framer-motion';
import { X } from 'lucide-react';
import useIsMobile from '../../../hooks/useIsMobile';
import { cn } from './cn';

const EASE = [0.22, 0.61, 0.36, 1];

const FOCUSABLE = 'a[href],button:not([disabled]),textarea:not([disabled]),input:not([disabled]),select:not([disabled])';

// width: max-width classes (a phone-width sheet docks full width). z: stacking, for a sheet that opens over a Drawer.
// busy: locks the Close button while the caller's work runs.
export default function KeptSheet({
  open, onClose, title, sub, children, footer, className = '', width = 'lg:max-w-[560px]', z = 'z-[80]', busy = false,
}) {
  const phone = useIsMobile('(max-width: 1023px)');
  const reduce = useReducedMotion();
  const drag = useDragControls();
  const ref = useRef(null);
  const titleId = useId();

  // Read through a ref: callers pass inline functions, and re-running this effect on every
  // render would pull focus out of a field inside the sheet.
  const latestClose = useRef(onClose);
  useEffect(() => { latestClose.current = onClose; });

  // Focus goes back to whatever opened the sheet, unless the page has already moved it.
  // Keep this effect first: it must see the opener before the next one moves focus.
  useEffect(() => {
    if (!open) return undefined;
    const opener = document.activeElement;
    return () => {
      const at = document.activeElement;
      const free = !at || at === document.body || ref.current?.contains(at);
      if (free && opener?.isConnected && opener !== document.body) opener.focus?.();
    };
  }, [open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') { latestClose.current?.(); return; }
      if (e.key !== 'Tab' || !ref.current) return;
      // Keep Tab inside the sheet, also when focus fell to <body> (a focused button got disabled).
      const f = [...ref.current.querySelectorAll(FOCUSABLE)];
      const at = document.activeElement;
      const inside = f.includes(at);
      const next = e.shiftKey ? (!inside || at === f[0]) && f[f.length - 1] : (!inside || at === f[f.length - 1]) && f[0];
      if (next) { e.preventDefault(); next.focus(); }
    };
    // Lock the root, not <body>: both are height:100%, so overflow:hidden on body turns it
    // into its own scroller, the document collapses to one screen and the page jumps to the top.
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = 'hidden';
    document.addEventListener('keydown', onKey);
    // At once, not after a delay: a late focus() pulled the cursor out of wherever it had gone since.
    (ref.current?.querySelector('[data-autofocus]') || ref.current)?.focus({ preventScroll: true });
    return () => { root.style.overflow = prev; document.removeEventListener('keydown', onKey); };
  }, [open]);

  const motionProps = phone
    ? {
      initial: reduce ? { opacity: 0 } : { y: '100%' },
      animate: reduce ? { opacity: 1 } : { y: 0 },
      exit: reduce ? { opacity: 0 } : { y: '100%' },
      transition: { duration: 0.26, ease: EASE },
      drag: 'y', dragListener: false, dragControls: drag,
      dragConstraints: { top: 0, bottom: 0 }, dragElastic: { top: 0, bottom: 0.6 },
      onDragEnd: (_, info) => { if (info.offset.y > 90 || info.velocity.y > 500) onClose(); },
    }
    : {
      initial: reduce ? { opacity: 0 } : { opacity: 0, scale: 0.97 },
      animate: { opacity: 1, scale: 1 },
      exit: reduce ? { opacity: 0 } : { opacity: 0, scale: 0.97 },
      transition: { duration: 0.18, ease: EASE },
    };

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className={cn('dash fixed inset-0 flex items-end justify-center pb-[var(--kb-inset)] lg:items-center lg:p-6', z)}>
          <motion.div key="bg" aria-hidden="true" className="absolute inset-0 bg-ink/40" onClick={onClose}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.18 }} />
          <motion.div key="sheet" ref={ref} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId}
            className={cn('relative flex max-h-[calc(92dvh-var(--kb-inset))] w-full flex-col bg-white outline-none',
              'rounded-t-[28px] lg:max-h-[86dvh] lg:rounded-[32px] lg:shadow-[var(--shadow-lg)]', width, className)}
            {...motionProps}>
            <div className="shrink-0 touch-none select-none pt-2 lg:pt-0" onPointerDown={(e) => phone && drag.start(e)}>
              <div aria-hidden="true" className="mx-auto h-1.5 w-10 rounded-full bg-neutral-300 lg:hidden" />
              <div className="flex items-start gap-3 px-5 pb-3 pt-3 lg:px-6 lg:pt-6">
                <div className="min-w-0 flex-1">
                  <h2 id={titleId} className="mb-0 font-display text-[20px] font-bold leading-tight tracking-[-0.02em] text-ink lg:text-[22px]">{title}</h2>
                  {sub && <p className="mb-0 mt-1 text-[13px] text-muted lg:text-[14px]">{sub}</p>}
                </div>
                <button type="button" onClick={onClose} disabled={busy} aria-label="Close"
                  className="-mr-1 -mt-1 grid h-11 w-11 shrink-0 place-items-center rounded-[12px] text-muted transition-colors hover:bg-blush hover:text-maroon disabled:pointer-events-none disabled:opacity-40 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-rose">
                  <X className="h-5 w-5" strokeWidth={2.2} />
                </button>
              </div>
            </div>
            <div className="dash-noscrollbar min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-4 lg:px-6">{children}</div>
            {footer && (
              <div className="shrink-0 border-t border-neutral-200/70 px-5 pb-[calc(12px+env(safe-area-inset-bottom,0px))] pt-3 lg:px-6 lg:pb-5">{footer}</div>
            )}
            {!footer && <div aria-hidden="true" className="h-[env(safe-area-inset-bottom,0px)] shrink-0" />}
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
