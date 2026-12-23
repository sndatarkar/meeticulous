import { Link } from 'react-router-dom';
import CommunityIcon from './CommunityIcons';
import useClickFx from './useClickFx';

// The replies affordance: a link to the post in the feed, a button where the reply box is
// on the same page. As a link it navigates, so the bounce is the only feedback before the
// next screen paints; it plays on the press, not on arrival.
// `active` = its reply box is open. `compact` = the smaller button inside a reply.
export default function CommentCount({ to, count, label, title, onClick, active = false, compact = false }) {
  const { trigger, fx } = useClickFx('reply');
  const props = {
    'aria-label': label,
    title: title || 'Reply',
    'data-active': active,
    className: compact ? 'mt-bare-mini' : 'mt-bare-action',
  };
  const body = (
    <>
      <CommunityIcon name="reply" active={active} size={compact ? 17 : 21} fx={fx} />
      {count > 0 && <span>{count}</span>}
    </>
  );
  if (to) return <Link to={to} onClick={trigger} {...props}>{body}</Link>;
  return (
    <button type="button" onClick={() => { trigger(); onClick?.(); }} {...props}>
      {body}
    </button>
  );
}
