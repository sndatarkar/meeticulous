import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';

const auth = { user: { id: 'host-1' } };
vi.mock('../../context/AuthContext', () => ({ useAuth: () => auth }));

import useFormDraft, { DRAFT_DAYS } from '../useFormDraft';
import { clearAllDrafts } from '../../utils/formDrafts';

const EMPTY = { title: '', price: '', category: '' };
function Form({ name = 'service:new', base = EMPTY, ready = true }) {
  const [form, setForm] = useState(base);
  const draft = useFormDraft({ name, base, value: form, restore: setForm, ready, ignore: ['category'] });
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  return (
    <>
      <input aria-label="Title" value={form.title} onChange={set('title')} />
      <input aria-label="Category" value={form.category} onChange={set('category')} />
      {draft.restored && <button type="button" onClick={draft.discard}>Start fresh</button>}
      <button type="button" onClick={draft.clear}>Saved</button>
    </>
  );
}
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const reload = (ui) => { document.body.innerHTML = ''; return render(ui); };
const title = () => screen.getByLabelText('Title').value;

beforeEach(() => { localStorage.clear(); auth.user = { id: 'host-1' }; });

describe('useFormDraft', () => {
  it('brings typed details back after a refresh, and says so', () => {
    render(<Form />).unmount();
    const a = render(<Form />);
    expect(screen.queryByText('Start fresh')).toBeNull();
    type('Title', 'Tarot reading');
    a.unmount();
    reload(<Form />);
    expect(title()).toBe('Tarot reading');
    expect(screen.getByText('Start fresh')).toBeInTheDocument();
  });

  it('start fresh empties the form and forgets the draft', () => {
    const a = render(<Form />); type('Title', 'x'); a.unmount();
    const b = render(<Form />);
    fireEvent.click(screen.getByText('Start fresh'));
    expect(title()).toBe('');
    expect(screen.queryByText('Start fresh')).toBeNull();
    b.unmount();
    render(<Form />);
    expect(title()).toBe('');
  });

  it('is gone after a save', () => {
    const a = render(<Form />); type('Title', 'x');
    fireEvent.click(screen.getByText('Saved'));
    a.unmount();
    render(<Form />);
    expect(title()).toBe('');
  });

  it('keeps forms and people apart', () => {
    const a = render(<Form />); type('Title', 'mine'); a.unmount();
    const b = render(<Form name="product:new" />); expect(title()).toBe(''); b.unmount();
    auth.user = { id: 'host-2' };
    render(<Form />);
    expect(title()).toBe('');
  });

  it('does not put old edits over an item that changed since', () => {
    const a = render(<Form name="service:edit:1" base={{ ...EMPTY, title: 'Old' }} />);
    type('Title', 'Old, edited'); a.unmount();
    const b = render(<Form name="service:edit:1" base={{ ...EMPTY, title: 'New on the server' }} />);
    expect(title()).toBe('New on the server');
    b.unmount();
  });

  it('a default that fills itself in is not a draft', () => {
    const a = render(<Form />); type('Category', 'auto-picked'); a.unmount();
    render(<Form />);
    expect(screen.queryByText('Start fresh')).toBeNull();
  });

  it('waits for the form to load before restoring', () => {
    const a = render(<Form />); type('Title', 'x'); a.unmount();
    const b = render(<Form ready={false} />);
    expect(title()).toBe('');
    b.rerender(<Form ready />);
    expect(title()).toBe('x');
  });

  it('drops a draft older than a week, survives junk, and logs out clean', () => {
    const now = vi.spyOn(Date, 'now');
    now.mockReturnValue(1_000_000);
    const a = render(<Form />); type('Title', 'x'); a.unmount();
    const key = Object.keys(localStorage).find((k) => k.includes('service:new'));
    const saved = localStorage.getItem(key);
    now.mockReturnValue(1_000_000 + (DRAFT_DAYS * 864e5) + 1);
    const b = render(<Form />); expect(title()).toBe(''); b.unmount();
    now.mockRestore();
    localStorage.setItem(key, '{nope');
    const c = render(<Form />); expect(title()).toBe(''); c.unmount();
    localStorage.setItem(key, saved);
    localStorage.setItem('user', 'kept');
    clearAllDrafts();
    expect(localStorage.getItem(key)).toBe(null);
    expect(localStorage.getItem('user')).toBe('kept');
  });
});
