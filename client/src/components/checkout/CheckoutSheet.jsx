// A sheet from the bottom on a phone, a centred dialog on desktop. Native <dialog>: the
// browser gives the focus trap, Esc, the backdrop and focus return. Styles: checkout.css.
import { useEffect, useId, useRef } from 'react';
import { X } from 'lucide-react';

export default function CheckoutSheet({ open, onClose, title, children }) {
  const ref = useRef(null);
  const titleId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      d.showModal?.();
      d.focus(); // the sheet itself, not its close button
    } else if (!open && d.open) d.close?.();
  }, [open]);

  return (
    <dialog ref={ref} className="ck-sheet" tabIndex={-1} aria-labelledby={titleId} onClose={onClose}
      onClick={(e) => { if (e.target === ref.current) onClose(); }}>
      {/* The body stays mounted only while open; the element stays, so it can slide out. */}
      <div className="ck-sheet__in">
        <div className="ck-sheet__head">
          <h2 id={titleId}>{title}</h2>
          <button type="button" className="ck-icon" onClick={onClose} aria-label="Close"><X size={20} strokeWidth={2} aria-hidden="true" /></button>
        </div>
        {open && children}
      </div>
    </dialog>
  );
}
