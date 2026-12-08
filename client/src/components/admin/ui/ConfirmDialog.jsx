// client/src/components/admin/ui/ConfirmDialog.jsx
// Branded stand-in for window.confirm(). Call `await confirmDialog('Delete X?')`
// anywhere in the admin; <ConfirmHost /> (mounted once in AdminLayout) shows it.
// ponytail: native <dialog> gives focus trap, Esc and backdrop for free.
import { useEffect, useRef, useState } from 'react';
import Btn from './Btn';

let show = null;

const DANGER = /\b(delete|remove|suspend|ban|unban|revers|release|unblock|do not contact)/i;

export function confirmDialog(message, { confirmLabel = 'Confirm', danger } = {}) {
  // No host mounted (e.g. a test rendering a page alone): fall back to the browser.
  if (!show) return Promise.resolve(window.confirm(message));
  return new Promise((resolve) => show({ message, confirmLabel, danger: danger ?? DANGER.test(message), resolve }));
}

export function ConfirmHost() {
  const [req, setReq] = useState(null);
  const ref = useRef(null);

  useEffect(() => {
    show = setReq;
    return () => { if (show === setReq) show = null; };
  }, []);

  useEffect(() => {
    const d = ref.current;
    if (!req || !d) return;
    if (d.showModal) d.showModal(); else d.setAttribute('open', '');
  }, [req]);

  const done = (ok) => {
    req?.resolve(ok);
    setReq(null);
    ref.current?.close?.();
  };

  if (!req) return null;
  return (
    <dialog
      ref={ref}
      onCancel={(e) => { e.preventDefault(); done(false); }}
      // Keep Esc/Tab from reaching an open admin Modal underneath (it would close or steal focus).
      onKeyDown={(e) => e.stopPropagation()}
      onClick={(e) => { if (e.target === ref.current) done(false); }}
      className="adm-card m-auto w-[min(92vw,420px)] rounded-3xl p-0 backdrop:bg-black/40"
    >
      <div className="p-6">
        <p className="text-[15px] leading-relaxed adm-t1">{req.message}</p>
        <div className="mt-6 flex justify-end gap-2">
          <Btn variant="outline" onClick={() => done(false)}>Cancel</Btn>
          <Btn variant={req.danger ? 'danger' : 'primary'} autoFocus onClick={() => done(true)}>
            {req.confirmLabel}
          </Btn>
        </div>
      </div>
    </dialog>
  );
}
