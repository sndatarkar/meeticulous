import { useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { savePost, unsavePost } from '../../services/communityApi';
import useRequireLogin from './useRequireLogin';
import useTermsGate from './useTermsGate';
import CommunityIcon from './CommunityIcons';
import useClickFx from './useClickFx';

// Optimistic save, mirroring LikeButton: the flip and the ribbon play on the press, the
// request follows, and only the newest press is allowed to reconcile (see LikeButton for
// why there is no in-flight lock). Count hidden when zero.
export default function BookmarkButton({ id, saved, count }) {
  const [state, setState] = useState({ saved: !!saved, count: Number(count) || 0 });
  const seq = useRef(0);
  const requireLogin = useRequireLogin();
  const [guard, termsDialog] = useTermsGate();
  const { trigger, playing, fx } = useClickFx('save');

  const toggle = async () => {
    if (!requireLogin()) return;

    const next = { saved: !state.saved, count: Math.max(0, state.count + (state.saved ? -1 : 1)) };
    setState(next);
    if (next.saved) trigger(); // the ribbon unfurls on saving, not on un-saving
    seq.current += 1;
    const mine = seq.current;

    try {
      await guard(() => (next.saved ? savePost : unsavePost)(id));
    } catch (e) {
      if (mine !== seq.current) return; // a later press already decided the state
      setState({ saved: !next.saved, count: Math.max(0, next.count + (next.saved ? -1 : 1)) });
      if (!e?.cancelled) toast.error("Couldn't save that. Try again.");
    }
  };

  const n = state.count;
  return (
    <>
      <button
        type="button"
        onClick={toggle}
        aria-pressed={state.saved}
        aria-label={`${state.saved ? 'Saved' : 'Save'}${n ? `, ${n} ${n === 1 ? 'save' : 'saves'}` : ''}`}
        data-active={state.saved}
        title={state.saved ? 'Saved' : 'Save'}
        className="mt-bare-action"
      >
        <CommunityIcon name="save" active={state.saved} size={21} fx={fx} />
        {n > 0 && <span className={playing ? 'fx-count-tick' : undefined}>{n}</span>}
      </button>
      {termsDialog}
    </>
  );
}
