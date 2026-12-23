import { useRef, useState } from 'react';
import Dialog, { DiscardDraft } from './Dialog';
import ComposerForm from './ComposerForm';

// Modal composer: the shared ComposerForm inside a Dialog. The page composer
// (/community/new, NewPost.jsx) uses ComposerForm directly with a live preview.
function ComposerModal({ onClose, defaultKind, ...props }) {
  const dirty = useRef(false);
  const [asking, setAsking] = useState(false);
  // Esc, backdrop and Close ask before throwing away a draft (dirty flag kept by the form).
  const dismiss = () => { if (dirty.current) setAsking(true); else onClose(); };
  return (
    <>
    <Dialog title={defaultKind === 'thread' ? 'New thread' : 'New post'} onClose={dismiss}>
      <ComposerForm variant="modal" onClose={onClose} defaultKind={defaultKind} dirtyRef={dirty} {...props} />
    </Dialog>
    {asking && <DiscardDraft onConfirm={onClose} onClose={() => setAsking(false)} />}
    </>
  );
}

// Mounted only while open so every opening starts with a clean form.
export default function Composer({ open, ...props }) {
  return open ? <ComposerModal {...props} /> : null;
}
