import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ConfirmSheet } from '../dashboard/ui/ConfirmSheet';

const BackButton = ({ hasUnsavedChanges = false }) => {
  const navigate = useNavigate();
  const [asking, setAsking] = useState(false);
  const leave = () => navigate('/dashboard');

  return (
    <>
      {/* type=button: this sits inside forms, and a submit here would save what is being discarded. */}
      <button
        type="button"
        onClick={() => (hasUnsavedChanges ? setAsking(true) : leave())}
        className="mb-4 flex items-center gap-1 text-sm text-muted transition-colors hover:text-maroon"
      >
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        Back to Dashboard
      </button>
      <ConfirmSheet open={asking} danger title="Discard changes?" message="You have unsaved changes. They will be lost if you go back."
        confirmLabel="Discard" cancelLabel="Keep editing" onConfirm={leave} onClose={() => setAsking(false)} />
    </>
  );
};

export default BackButton;
