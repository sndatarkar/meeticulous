import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';

export default function Modal({ open, title, onClose, children, centered = false }) {
  const titleId = useId();
  const dialogRef = useRef(null);
  const closeRef = useRef(onClose);

  useEffect(() => { closeRef.current = onClose; }, [onClose]);

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    if (!dialog.contains(previousFocus)) dialog.focus({ preventScroll: true });

    const onKey = (event) => {
      if (event.key === 'Escape') closeRef.current?.();
      if (event.key !== 'Tab') return;

      const tabbable = Array.from(dialog.querySelectorAll(
        'a[href], button, input:not([type="hidden"]), select, textarea, [tabindex]',
      )).filter((element) => element.tabIndex >= 0 && !element.matches(':disabled')
        && !element.closest('[hidden], [inert]') && getComputedStyle(element).visibility !== 'hidden'
        && getComputedStyle(element).display !== 'none');
      const first = tabbable[0];
      const last = tabbable.at(-1);
      const active = document.activeElement;
      if (!first || !tabbable.includes(active) || (event.shiftKey ? active === first : active === last)) {
        event.preventDefault();
        (event.shiftKey ? last || dialog : first || dialog).focus();
      }
    };

    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [open]);

  if (!open) return null;
  return createPortal(
    <div className={`fixed inset-0 z-[110] flex justify-center ${centered ? "items-center p-4" : "items-end sm:items-center"}`}>
      <div data-testid="modal-backdrop" className="absolute inset-0 bg-black/40" onClick={() => onClose?.()} />
      <div ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={title ? titleId : undefined} className={`relative w-full max-h-[90dvh] overflow-y-auto bg-white p-5 ${centered ? "max-w-md rounded-3xl" : "rounded-t-2xl pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:max-w-md sm:rounded-2xl"}`}>
        {title && <h2 id={titleId} className={`mb-3 text-lg font-bold ${centered ? "text-maroon" : ""}`}>{title}</h2>}
        {children}
      </div>
    </div>,
    document.body,
  );
}
