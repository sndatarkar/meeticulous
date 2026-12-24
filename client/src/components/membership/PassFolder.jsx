// One folder of the guest's passes: a back plate, up to four passes peeking out, and a
// solid front with the badge, title and count. A folder with passes is a button that opens
// PassGallery; an empty one keeps the shape and is not a control. Colours: passFolders.css.
import { useId } from 'react';
import { subPass } from '../../utils/passFolders';
import '../../styles/passFolders.css';

const PEEKS = 4;
const THREAD = { free: 'rose', monthly: 'maroon', yearly: 'pink', past: 'rose' };

/** onOpen(folder.id, buttonElement, byKeyboard) */
export default function PassFolder({ folder, onOpen }) {
  const { id, title, caption, badge, subs } = folder;
  const badgeId = useId();
  const count = `${subs.length} ${subs.length === 1 ? 'pass' : 'passes'}`;
  const peeks = subs.slice(0, PEEKS);

  const body = (
    <>
      <span className="pfolder-back" />
      {/* --i: 0 is the pass in front. --k: its place in the fan, left to right around 0. */}
      {peeks.map((s, i) => {
        const v = subPass(s);
        return (
          <span key={s.id} className="pfolder-peek" data-pass={v.styleKey}
            style={{ '--i': i, '--k': (peeks.length - 1) / 2 - i, zIndex: PEEKS - i }}>
            <span className="pfolder-peek-row"><b>{v.tierName}</b><span>{v.price}</span></span>
            <span className="pfolder-peek-host">{v.hostName}</span>
          </span>
        );
      })}
      <span className="pfolder-front">
        <span id={badgeId} className="pfolder-badge">{badge}</span>
        <img className="pfolder-thread" src={`/brand/ds/02-ee/mt-ee-thread-${THREAD[id]}.svg`} alt="" aria-hidden="true" />
        <span className="pfolder-title">{title}</span>
        <span className="pfolder-count">{subs.length ? count : 'No passes yet'}</span>
      </span>
    </>
  );

  return (
    <li className={`pfolder pfolder--${id}`}>
      {subs.length ? (
        // A click with no pointer behind it (detail 0) came from the keyboard.
        <button type="button" className="pfolder-body" aria-haspopup="dialog" aria-label={`Open ${title} folder, ${count}`}
          aria-describedby={badgeId} onClick={(e) => onOpen(id, e.currentTarget, e.detail === 0)}>
          {body}
        </button>
      ) : <div className="pfolder-body">{body}</div>}
      <p className="pfolder-caption">{caption}</p>
    </li>
  );
}
