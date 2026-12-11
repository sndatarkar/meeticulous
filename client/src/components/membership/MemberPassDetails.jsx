// Details sheet for a member pass: host, plan, member since, validity, Pass ID,
// seat, and every unlocked perk. `actions` lets the guest wallet add Manage /
// Cancel and the public page add Join, without this component knowing which.
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { Check } from 'lucide-react';
import Dialog from '../community/Dialog';
import MemberPass from './MemberPass';

export default function MemberPassDetails({ view, onClose, actions = null }) {
  const cells = [
    ['Host', view.hostUsername
      ? <Link to={`/${view.hostUsername}`} className="mpass-d-link">{view.hostName}</Link>
      : view.hostName],
    ['Plan & price', `${view.billingLabel} · ${view.price}`],
    ['Member since', view.memberSince || '—'],
    ['Validity', view.expiry],
    ...(view.passId ? [['Pass ID', view.passId]] : []),
    ...(view.seat ? [['Seat', view.seat]] : []),
  ];
  return createPortal(
    <Dialog title={view.tierName} onClose={onClose}>
      <div className="mpass-d">
        <p className="mpass-d-kicker">
          {view.numberLine ? `${view.numberLine} · ` : ''}{view.status.label}
        </p>
        <MemberPass view={view} tilt={false} className="mpass-d-card" />
        <dl className="mpass-d-grid">
          {cells.map(([k, v]) => (
            <div key={k} className="mpass-d-cell"><dt>{k}</dt><dd>{v}</dd></div>
          ))}
        </dl>
        {view.perks.length > 0 && (
          <>
            <h4 className="mpass-d-h">Unlocked with this pass</h4>
            <ul className="mpass-d-perks">
              {view.perks.map((p) => (
                <li key={p}><Check size={16} strokeWidth={2.4} aria-hidden="true" /><span>{p}</span></li>
              ))}
            </ul>
          </>
        )}
        {actions && <div className="mt-dialog__actions">{actions}</div>}
      </div>
    </Dialog>,
    document.body,
  );
}
