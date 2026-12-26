import fs from 'node:fs';
import path from 'node:path';
import { useState } from 'react';
import { act, render, screen, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));
vi.mock('../services/api', async (orig) => Object.fromEntries(Object.keys(await orig()).map((k) => [k, vi.fn(() => Promise.resolve({ data: {} }))])));

import * as api from '../services/api';
import { PHONE_HINT, CALL_PHONE_HINT } from '../utils/phone';
import ChatRating from '../components/chat/ChatRating';
import TipWidget from '../components/community/TipWidget';
import { RichEditor } from '../components/dashboard/ListingFields';
import Contact from '../pages/Contact';
import { EnterpriseForm } from '../pages/enterprise-v2/components/EnterpriseForm';

const type = (el, value) => fireEvent.change(el, { target: { value } });
const errorOf = (el) => document.getElementById(el.getAttribute('aria-describedby'))?.textContent;
beforeEach(() => { vi.clearAllMocks(); Element.prototype.scrollIntoView = vi.fn(); });

describe('no emoji on the site (BRAND_RULES, "Icons" and "Voice")', () => {
  it('no screen outside the admin draws one', () => {
    const SRC = path.resolve(process.cwd(), 'src');
    const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((f) => {
      const p = path.join(dir, f.name);
      if (f.isDirectory()) return /^(__tests__|tests|admin|dev|data)$/.test(f.name) ? [] : files(p);
      return /\.jsx?$/.test(f.name) && !/\.test\./.test(f.name) ? [p] : [];
    });
    const noComments = (s) => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    const bad = files(SRC).flatMap((p) => {
      const hits = noComments(fs.readFileSync(p, 'utf8')).match(/[\u{1F300}-\u{1FAFF}\u{2705}\u{2728}\u{274C}]/gu);
      return hits ? [`${path.relative(SRC, p).replaceAll('\\', '/')}: ${[...new Set(hits)].join(' ')}`] : [];
    });
    expect(bad).toEqual([]);
  });
});

describe('ChatRating', () => {
  it('offers the five blog stickers, worst to best, and sends 1 to 5', () => {
    const onRate = vi.fn();
    const { container } = render(<ChatRating onRate={onRate} />);
    const buttons = screen.getAllByRole('button');
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Missed the mark, 1 of 5', 'Still have a question, 2 of 5', 'It was okay, 3 of 5', 'Loved it, 4 of 5', 'On fire, 5 of 5',
    ]);
    expect(container.querySelectorAll('.mt-ico-wrap')).toHaveLength(5);
    fireEvent.click(buttons[4]);
    expect(onRate).toHaveBeenCalledWith(5);
  });
});

describe('phone numbers people can be called on', () => {
  const contact = () => {
    render(<MemoryRouter><Contact /></MemoryRouter>);
    type(screen.getByLabelText('Name'), 'Asha');
    type(screen.getByLabelText('Email'), 'asha@example.com');
    type(screen.getByLabelText('Subject'), 'Hi');
    type(screen.getByLabelText('Message'), 'Hello');
    return screen.getByLabelText(/Phone/);
  };
  const send = () => fireEvent.click(screen.getByRole('button', { name: /Send message/ }));

  it('Contact: a wrong number is told under the field and nothing is sent', () => {
    const phone = contact();
    type(phone, '12345');
    send();
    expect(errorOf(phone)).toBe(PHONE_HINT);
    expect(api.sendContactMessage).not.toHaveBeenCalled();
  });
  it.each(['', '98765 43210', '+44 20 7946 0958'])('Contact: "%s" goes through', async (n) => {
    type(contact(), n);
    send();
    await waitFor(() => expect(api.sendContactMessage).toHaveBeenCalled());
  });
  const pick = (label, option) => {
    fireEvent.click(screen.getByLabelText(label));
    fireEvent.click(screen.getByRole('option', { name: option }));
  };
  const pickAll = () => {
    pick(/^Industry/, 'Healthcare');
    pick(/^Team size/, '11–50');
    pick(/^Number of locations/, '4–10');
    pick(/^Estimated monthly bookings/, '500–2,000');
  };
  it('Enterprise: each starred dropdown left empty says so under itself and stops the lead', async () => {
    const { container } = render(<MemoryRouter><EnterpriseForm /></MemoryRouter>);
    for (const [name, v] of [['name', 'Asha'], ['organizationName', 'Asha Clinics'], ['phone', '98765 43210'], ['businessEmail', 'asha@example.com']])
      type(container.querySelector(`input[name="${name}"]`), v);
    const labels = [/^Industry/, /^Team size/, /^Number of locations/, /^Estimated monthly bookings/];
    const errors = () => labels.map((l) => errorOf(screen.getByLabelText(l)));
    expect(errors()).toEqual([undefined, undefined, undefined, undefined]); // quiet before the first try
    fireEvent.submit(container.querySelector('form'));
    expect(errors()).toEqual(['Choose your industry', 'Choose your team size', 'Choose your number of locations', 'Choose your monthly bookings']);
    expect(document.activeElement).toBe(screen.getByLabelText(/^Industry/));
    expect(api.submitEnterpriseLead).not.toHaveBeenCalled();
    pickAll();
    expect(errors()).toEqual([undefined, undefined, undefined, undefined]);
    fireEvent.submit(container.querySelector('form'));
    await waitFor(() => expect(api.submitEnterpriseLead).toHaveBeenCalledWith(expect.objectContaining({ industry: 'Healthcare', teamSize: '11–50', locations: '4–10', monthlyBookings: '500–2,000' })));
  });
  it('Enterprise: an empty or wrong number stops the lead, a real one sends it', async () => {
    const { container } = render(<MemoryRouter><EnterpriseForm /></MemoryRouter>);
    pickAll();
    const field = (n) => container.querySelector(`input[name="${n}"]`);
    const submit = () => fireEvent.submit(container.querySelector('form'));
    type(field('name'), 'Asha');
    type(field('organizationName'), 'Asha Clinics');
    type(field('website'), 'https://example.com');
    type(field('businessEmail'), 'asha@example.com');
    submit();
    expect(errorOf(field('phone'))).toBeTruthy();
    type(field('phone'), 'call me');
    submit();
    expect(errorOf(field('phone'))).toBe(CALL_PHONE_HINT);
    expect(api.submitEnterpriseLead).not.toHaveBeenCalled();
    type(field('phone'), '022 1234 5678');
    submit();
    await waitFor(() => expect(api.submitEnterpriseLead).toHaveBeenCalledWith(expect.objectContaining({ phone: '+912212345678' })));
  });
});

describe('tip note', () => {
  it('says what is wrong under each field instead of switching Send off', () => {
    vi.useFakeTimers();
    render(<TipWidget vpa="a@upi" payeeName="Shubham" />);
    fireEvent.keyDown(screen.getByRole('slider'), { key: 'Enter' });
    act(() => vi.runAllTimers());
    vi.useRealTimers();
    const send = screen.getByRole('button', { name: 'Send' });
    expect(send.disabled).toBe(false);
    type(screen.getByLabelText('Phone number (optional)'), '123');
    type(screen.getByLabelText('Email'), 'nope');
    fireEvent.click(send);
    expect(errorOf(screen.getByLabelText('Your name'))).toBe('Enter your name');
    expect(errorOf(screen.getByLabelText('Phone number (optional)'))).toBe(PHONE_HINT);
    expect(errorOf(screen.getByLabelText('Email'))).toBe('Check this email');
    type(screen.getByLabelText('Your name'), 'Asha');
    type(screen.getByLabelText('Phone number (optional)'), '');
    type(screen.getByLabelText('Email'), 'asha@example.com');
    fireEvent.click(send);
    expect(screen.getByText('Thank you!')).toBeTruthy();
  });
});

describe('adding a link in the text editor', () => {
  function Demo() {
    const [v, setV] = useState('<p>Read more here</p>');
    return <form onSubmit={(e) => { e.preventDefault(); throw new Error('the page form was sent'); }}><RichEditor id="ov" value={v} onChange={setV} /></form>;
  }
  const open = () => {
    render(<Demo />);
    const range = document.createRange();
    range.selectNodeContents(screen.getByRole('textbox', { name: 'Overview' }).firstChild);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    fireEvent.mouseDown(screen.getByTitle('Link'));
    return screen.getByLabelText('Link address');
  };
  beforeEach(() => { window.prompt = vi.fn(); document.execCommand = vi.fn(); });

  it('opens our own box, adds https:// and links the picked words', () => {
    const box = open();
    expect(window.prompt).not.toHaveBeenCalled();
    getSelection().removeAllRanges(); // typing in the box loses the picked words
    document.execCommand = vi.fn(() => expect(getSelection().toString()).toBe('Read more here'));
    type(box, 'example.com/a');
    fireEvent.keyDown(box, { key: 'Enter' });
    expect(document.execCommand).toHaveBeenCalledWith('createLink', false, 'https://example.com/a');
    expect(screen.queryByLabelText('Link address')).toBeNull();
  });
  it.each(['', 'nope', 'javascript:alert(1)'])('"%s" is refused under the box', (v) => {
    const box = open();
    type(box, v);
    fireEvent.click(screen.getByRole('button', { name: 'Add link' }));
    expect(errorOf(box)).toBeTruthy();
    expect(document.execCommand).not.toHaveBeenCalled();
  });
});
