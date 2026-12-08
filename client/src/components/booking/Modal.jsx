import { useEffect, useId } from 'react';
import { createPortal } from 'react-dom';

export default function Modal({ open, title, onClose, children, centered = false }) {
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => { if (e.key === 'Escape') onClose?.(); };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = previousOverflow; };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className={`fixed inset-0 z-[110] flex justify-center ${centered ? "items-center p-4" : "items-end sm:items-center"}`}>
      <div data-testid="modal-backdrop" className="absolute inset-0 bg-black/40" onClick={() => onClose?.()} />
      <div role="dialog" aria-modal="true" aria-labelledby={title ? titleId : undefined} className={`relative w-full max-h-[90dvh] overflow-y-auto bg-white p-5 ${centered ? "max-w-md rounded-3xl" : "rounded-t-2xl pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:max-w-md sm:rounded-2xl"}`}>
        {title && <h2 id={titleId} className={`mb-3 text-lg font-bold ${centered ? "text-maroon" : ""}`}>{title}</h2>}
        {children}
      </div>
    </div>,
    document.body,
  );
}
