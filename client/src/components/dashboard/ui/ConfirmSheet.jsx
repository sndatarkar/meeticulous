import { useState } from 'react';
import { LoaderCircle, Trash2 } from 'lucide-react';
import KeptSheet from './KeptSheet';
import { Button } from './Button';

/**
 * The app replacement for window.confirm(). Phone: a bottom sheet with full-width
 * actions for thumb reach. Desktop: a centred 440px dialog, actions bottom right.
 *
 * Return a promise from onConfirm and the dialog locks itself (spinner, no close, no
 * second tap) until it settles; or pass `busy` to drive that yourself. The caller
 * closes the dialog by setting `open` to false. Children (a field, say) sit above the actions.
 *
 * <ConfirmSheet open={…} title="Delete service?" message="…"
 *   confirmLabel="Delete" danger onConfirm={…} onClose={…} />
 */
export function ConfirmSheet({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger = false,
  busy = false,
  onConfirm,
  onClose,
  children,
}) {
  const [working, setWorking] = useState(false);
  const locked = busy || working;
  const deletes = /^delete\b/i.test(confirmLabel);

  const close = () => { if (!locked) onClose?.(); };

  const confirm = async () => {
    if (locked) return;
    const result = onConfirm?.();
    if (typeof result?.then !== 'function') return;
    setWorking(true);
    try { await result; } finally { setWorking(false); }
  };

  return (
    <KeptSheet open={open} onClose={close} title={title} busy={locked} z="z-[110]" width="sm:max-w-[440px]">
      {message && <p className="mb-6 text-sm leading-relaxed text-neutral-600">{message}</p>}
      {children && <div className="mb-6">{children}</div>}
      <div className="flex flex-col gap-2 lg:flex-row-reverse lg:pb-2">
        <Button
          size="lg"
          variant={danger ? 'danger' : 'primary'}
          className="w-full lg:w-auto lg:min-w-[144px] disabled:!opacity-100 disabled:bg-maroon-700"
          disabled={locked}
          aria-busy={locked}
          onClick={confirm}
        >
          {locked
            ? <LoaderCircle aria-hidden="true" className="h-[18px] w-[18px] animate-spin [animation-duration:700ms]" strokeWidth={2.4} />
            : deletes && <Trash2 aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={2} />}
          {locked ? (deletes ? 'Deleting…' : 'Working…') : confirmLabel}
        </Button>
        {/* cancelLabel={null}: a notice with one way out, not a choice. */}
        {cancelLabel && (
          <Button size="lg" variant="ghost" className="w-full lg:w-auto" disabled={locked} onClick={close}>
            {cancelLabel}
          </Button>
        )}
      </div>
    </KeptSheet>
  );
}

export default ConfirmSheet;
