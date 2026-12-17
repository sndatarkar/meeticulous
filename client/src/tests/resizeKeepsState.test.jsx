// Crossing the phone/desktop breakpoint must never unmount what someone is filling in.
import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mockViewport } from './viewport';

vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'h1', name: 'Riya' }, updateUser: vi.fn() }) }));
import { Sheet as GrowSheet } from '../pages/grow/GrowShell';
import { Sheet as MoneySheet } from '../pages/money/Sheet';
import { Sheet as BookingSheet } from '../pages/BookingsV2';
import SettingsShell from '../pages/settings/SettingsShell';

let view;
beforeEach(() => { view = mockViewport(1280); });
afterEach(() => view.restore());

function Note() {
  const [v, setV] = useState('');
  return <input aria-label="Note" value={v} onChange={(e) => setV(e.target.value)} />;
}
const typed = () => screen.getByLabelText('Note').value;

describe.each([['Grow', GrowSheet], ['Money', MoneySheet], ['Bookings', BookingSheet]])('%s sheet', (_, Sheet) => {
  it('keeps its content while open', () => {
    render(<MemoryRouter><Sheet open onClose={() => {}} title="Edit"><Note /></Sheet></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('Note'), { target: { value: 'half written' } });
    view.resize(375);
    expect(typed()).toBe('half written');
    view.resize(1280);
    expect(typed()).toBe('half written');
  });
});

describe('Settings', () => {
  it('keeps the open pane mounted', () => {
    render(<MemoryRouter><SettingsShell pane="notifications"><Note /></SettingsShell></MemoryRouter>);
    fireEvent.change(screen.getByLabelText('Note'), { target: { value: 'half written' } });
    view.resize(375);
    expect(typed()).toBe('half written');
    view.resize(1280);
    expect(typed()).toBe('half written');
  });
});
