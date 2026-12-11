// DEV ONLY (/dev/passes, not routed in production builds): every pass family ×
// colourway × state on one page, for visual QA of MemberPass.
import { useState } from 'react';
import MemberPass from '../../components/membership/MemberPass';
import MemberPassDetails from '../../components/membership/MemberPassDetails';
import { PASS_FAMILIES } from '../../utils/passStyles';
import { passView } from '../../utils/memberPass';

const host = { name: 'Shubham Datarkar', username: 'sndatarkar' };
const TIERS = [
  { name: 'Friends', type: 'free', price_inr: null, perks: ['Public member updates', 'Monthly notes PDF'] },
  { name: 'Circle', type: 'paid', price_inr: 199, price_inr_yearly: 1900, perks: ['Monthly teardown pack', 'Private member posts', 'Starter sheets'] },
  { name: 'Inner Circle', type: 'paid', price_inr: 599, price_inr_yearly: 5750, perks: ['Every teardown', 'Monthly live Q&A', 'Private posts', '48h early videos'] },
  { name: 'Patron', type: 'paid', price_inr: 1499, max_members: 50, badge: 'Limited', perks: ['1:1 quarterly call', 'Founders channel', 'All Inner Circle perks'] },
];
const STATES = {
  preview: null,
  active: { status: 'active', started_at: '2026-11-02T00:00:00Z', current_period_end: '2027-01-11T00:00:00Z', billing_cadence: 'monthly', member_no: '0042', pass_id: 'SNDA-IC-0042', seat_no: 7 },
};
STATES.yearly = { ...STATES.active, billing_cadence: 'annual', current_period_end: '2027-11-02T00:00:00Z' };
STATES.cancelling = { ...STATES.active, cancel_at_period_end: true };
STATES.due = { ...STATES.active, status: 'past_due' };
STATES.ended = { ...STATES.active, status: 'canceled' };

export default function PassGallery() {
  const [state, setState] = useState('active');
  const [open, setOpen] = useState(null);
  return (
    <main style={{ padding: 24, background: 'var(--mt-cream)', minHeight: '100vh' }}>
      <h1 style={{ fontFamily: 'var(--font-display)' }}>Member passes</h1>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '12px 0 24px' }}>
        {Object.keys(STATES).map((k) => (
          <button key={k} type="button" className={`mt-btn mt-btn--s ${k === state ? '' : 'mt-btn--outline'}`} onClick={() => setState(k)}>{k}</button>
        ))}
      </div>
      {PASS_FAMILIES.map((fam) => (
        <section key={fam.id} style={{ marginBottom: 32 }}>
          <h2 style={{ fontFamily: 'var(--font-display)' }}>{fam.name}</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(300px, 1fr))', gap: 20 }}>
            {fam.colourways.map((cw, i) => {
              const tier = { ...TIERS[i], id: cw, position: i, pass_colourway: cw };
              const v = passView({ tier, program: { pass_family: fam.id }, host, membership: STATES[state] });
              return (
                <div key={cw}>
                  <MemberPass view={v} onDetails={() => setOpen(v)} />
                  <p style={{ fontSize: 12, margin: '6px 4px' }}>{fam.id}-{cw}</p>
                </div>
              );
            })}
          </div>
        </section>
      ))}
      {open && <MemberPassDetails view={open} onClose={() => setOpen(null)} />}
    </main>
  );
}
