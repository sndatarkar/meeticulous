import { describe, test, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import MemberPass from '../MemberPass';
import MemberPassDetails from '../MemberPassDetails';
import { passView } from '../../../utils/memberPass';

const host = { name: 'Shubham Datarkar', username: 'sndatarkar' };
const tier = (over = {}) => ({
  id: 't', name: 'Inner Circle', type: 'paid', position: 0, price_inr: 599, price_inr_yearly: 5750,
  perks: ['Every teardown', 'Live Q&A', 'Private posts', 'Early videos'], ...over,
});
const member = {
  status: 'active', started_at: '2026-11-02T00:00:00Z', current_period_end: '2027-01-11T00:00:00Z',
  billing_cadence: 'monthly', member_no: '0042', pass_id: 'SNDA-IC-0042',
};
const view = (family, colourway, m = member) =>
  passView({ tier: tier({ pass_colourway: colourway }), program: { pass_family: family }, host, membership: m });

describe('MemberPass', () => {
  test.each([['groovy', 'volt'], ['mascot', 'pal'], ['stamp', 'vip']])('%s renders its face with the data-pass key', (fam, cw) => {
    const { container } = render(<MemberPass view={view(fam, cw)} />);
    const card = container.querySelector('.mpass');
    expect(card.getAttribute('data-pass')).toBe(`${fam}-${cw}`);
    expect(within(card).getByText('Inner Circle')).toBeTruthy();
    expect(within(card).getByText('Shubham Datarkar')).toBeTruthy();
    expect(within(card).getByText('Active')).toBeTruthy();
    expect(within(card).getByText('₹599/mo')).toBeTruthy();
    expect(within(card).getByText(/No\. 0042 · 11\/26 · Renews 11 Jan 2027/)).toBeTruthy();
  });

  test('the ee badge is the official file via a token, never a drawn path', () => {
    const { container } = render(<MemberPass view={view('groovy', 'heat')} />);
    const ee = container.querySelector('.mpass-ee');
    expect(ee.getAttribute('aria-label')).toBe('Meeticulous');
    expect(ee.querySelector('path')).toBeNull();
  });

  test('Stamp Club strip is decoration only: initials in Braille (12 stamps), no text, hidden from screen readers', () => {
    const { container } = render(<MemberPass view={view('stamp', 'emerald')} />);
    const strip = container.querySelector('.mpass-strip');
    expect(strip.getAttribute('aria-hidden')).toBe('true');
    expect(strip.querySelectorAll('.mpass-stamp')).toHaveLength(12);
    // emerald = AN: A raises dot 1, N raises 1-3-4-5 → 5 filled, 7 alt
    expect(strip.querySelectorAll('.mpass-stamp:not(.is-alt)')).toHaveLength(5);
    expect(strip.textContent.trim()).toBe('');
  });

  test('Mascot Squad uses the official mascot file for its colourway', () => {
    const { container } = render(<MemberPass view={view('mascot', 'tara')} />);
    expect(container.querySelector('.mpass-mascot').getAttribute('src')).toBe('/about/mascot-tara.png');
  });

  test('no SIM chip or contactless mark anywhere', () => {
    const { container } = render(<MemberPass view={view('groovy', 'bubblegum')} />);
    expect(container.innerHTML).not.toMatch(/chip|contactless|nfc/i);
  });

  test('Details calls back; without a handler there is no button', () => {
    const onDetails = vi.fn();
    const { rerender } = render(<MemberPass view={view('groovy', 'volt')} onDetails={onDetails} />);
    fireEvent.click(screen.getByRole('button', { name: 'Inner Circle pass details' }));
    expect(onDetails).toHaveBeenCalled();
    rerender(<MemberPass view={view('groovy', 'volt')} />);
    expect(screen.queryByRole('button', { name: /details/i })).toBeNull();
  });

  test('state classes for ended and cancelling passes', () => {
    const { container, rerender } = render(<MemberPass view={view('groovy', 'volt', { ...member, status: 'canceled' })} />);
    expect(container.querySelector('.mpass--ended')).toBeTruthy();
    expect(screen.getByText('Ended')).toBeTruthy();
    rerender(<MemberPass view={view('groovy', 'volt', { ...member, cancel_at_period_end: true })} />);
    expect(screen.getByText('Cancels soon')).toBeTruthy();
  });
});

describe('MemberPass on public pages', () => {
  test('a preview pass has no status pill', () => {
    const v = passView({ tier: tier(), program: { pass_family: 'groovy' }, host });
    const { container } = render(<MemberPass view={v} />);
    expect(container.querySelector('.mpass-pill')).toBeNull();
    expect(screen.queryByText('Preview')).toBeNull();
  });
  test('showPrice={false} drops the price pill', () => {
    const { container } = render(<MemberPass view={view('mascot', 'ankur')} showPrice={false} />);
    expect(container.querySelector('.mpass-price')).toBeNull();
  });
});

describe('MemberPass benefits', () => {
  test('showPerks lists every benefit on the pass and drops the summary line', () => {
    const { container } = render(<MemberPass view={view('stamp', 'vip')} showPerks />);
    const items = [...container.querySelectorAll('.mpass-perks li')].map((li) => li.textContent);
    expect(items).toEqual(['Every teardown', 'Live Q&A', 'Private posts', 'Early videos']);
    expect(container.querySelector('.mpass-perk')).toBeNull();
  });
});

describe('MemberPass byHost (tier page)', () => {
  test('host moves into the title; the host row and joined line go', () => {
    const { container } = render(<MemberPass view={passView({ tier: tier(), program: { pass_family: 'mascot' }, host })} byHost showPrice={false} />);
    expect(container.querySelector('.mpass-tier').textContent).toBe('Inner Circle by Shubham Datarkar');
    expect(container.querySelector('.mpass-hostrow')).toBeNull();
    expect(screen.queryByText('Instant access on join')).toBeNull();
  });
});

describe('MemberPass hero (buy slot)', () => {
  test('the purchase block replaces Details in the foot and marks the hero', () => {
    const { container } = render(
      <MemberPass view={view('groovy', 'volt')} onDetails={() => {}} buy={<button type="button">Join Inner Circle</button>} />,
    );
    expect(container.querySelector('.mpass--hero')).toBeTruthy();
    expect(within(container.querySelector('.mpass-buy')).getByRole('button', { name: 'Join Inner Circle' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /pass details/ })).toBeNull();
  });
});

describe('MemberPass fill (tier page)', () => {
  test('keeps the full face and marks the fill variant', () => {
    const v = passView({ tier: tier({ pass_colourway: 'volt' }), program: { pass_family: 'groovy' }, host, membership: member });
    const { container } = render(<MemberPass view={v} fill />);
    expect(container.querySelector('.mpass').className).toMatch(/mpass--fill/);
    expect(within(container.querySelector('.mpass')).getByText('Shubham Datarkar')).toBeTruthy();
  });
});

describe('MemberPassDetails', () => {
  test('shows host, plan, validity, Pass ID and every perk; closes on Esc', () => {
    const onClose = vi.fn();
    render(<MemoryRouter><MemberPassDetails view={view('stamp', 'vip')} onClose={onClose} /></MemoryRouter>);
    const dialog = screen.getByRole('dialog', { name: 'Inner Circle' });
    expect(within(dialog).getByText('SNDA-IC-0042')).toBeTruthy();
    expect(within(dialog).getByText('Monthly · ₹599/mo')).toBeTruthy();
    expect(within(dialog).getAllByText('Renews 11 Jan 2027').length).toBeGreaterThan(0);
    ['Every teardown', 'Live Q&A', 'Private posts', 'Early videos'].forEach((p) => expect(within(dialog).getAllByText(p).length).toBeGreaterThan(0));
    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });
});
