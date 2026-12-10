import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, expect, test, vi } from 'vitest';

vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));
vi.mock('../../../components/ui/MeetDropdown', () => ({
  default: ({ value, onChange, options, ariaLabel }) => (
    <select aria-label={ariaLabel} value={value} onChange={(e) => onChange(e.target.value)}>
      <option value="" />{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
    </select>
  ),
}));
const api = vi.hoisted(() => ({
  adminCampSegments: vi.fn(() => Promise.resolve({ data: [{ id: 's1', name: 'All hosts' }] })),
  adminCampResolveAudience: vi.fn(() => Promise.resolve({ data: { count: 7 } })),
  adminCampCreate: vi.fn(() => Promise.resolve({ data: { campaign: { id: 'c1' } } })),
  adminCampUpdate: vi.fn(() => Promise.resolve({ data: {} })),
  adminCampTestPush: vi.fn(() => Promise.resolve({ data: { to: 'me@x.com', devices: 1 } })),
  adminUploadImage: vi.fn(),
}));
vi.mock('../../../services/api', () => api);

import AdminPushComposer from '../AdminPushComposer';

const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });
const type = (ph, v) => fireEvent.change(ph, { target: { value: v } });

beforeEach(() => vi.clearAllMocks());

async function filled(onLaunch = vi.fn()) {
  render(<AdminPushComposer onClose={vi.fn()} onLaunch={onLaunch} />);
  await flush();
  const inputs = screen.getAllByRole('textbox');
  type(inputs[0], 'Dec promo');                                   // name
  fireEvent.change(screen.getByLabelText('Audience segment'), { target: { value: 's1' } });
  type(screen.getByPlaceholderText('Want popcorn? 🍿'), 'Pro is 20% off');
  type(inputs.find((i) => i.tagName === 'TEXTAREA'), 'Until Sunday');
  await flush();
  return onLaunch;
}

test('reach line counts opted-in hosts for push; previews show the copy + opt-out button', async () => {
  await filled();
  expect(api.adminCampResolveAudience).toHaveBeenCalledWith(expect.objectContaining({ channel: 'push', segment_id: 's1' }));
  expect(screen.getByText('7')).toBeTruthy();
  expect(screen.getAllByText('Pro is 20% off').length).toBe(3);        // Android, iPhone, desktop
  expect(screen.getAllByText('Turn off offers').length).toBe(2);       // Android + desktop, never iPhone
});

test('launch unlocks only after save + test of the same content; an edit locks it again', async () => {
  const onLaunch = await filled();
  const launch = () => screen.getByText('3 · Launch').closest('button');
  expect(launch().disabled).toBe(true);
  expect(screen.getByText('2 · Send test').closest('button').disabled).toBe(true);

  fireEvent.click(screen.getByText('1 · Save draft')); await flush();
  expect(api.adminCampCreate).toHaveBeenCalledWith(expect.objectContaining({ channel: 'push', push_title: 'Pro is 20% off', push_actions: [] }));
  expect(launch().disabled).toBe(true);

  fireEvent.click(screen.getByText('2 · Send test')); await flush();
  expect(api.adminCampTestPush).toHaveBeenCalledWith('c1', {});
  expect(launch().disabled).toBe(false);

  type(screen.getByPlaceholderText('Want popcorn? 🍿'), 'Pro is 25% off');
  expect(launch().disabled).toBe(true);                               // edited → re-save + re-test

  fireEvent.click(screen.getByText('1 · Save draft')); await flush();
  expect(api.adminCampUpdate).toHaveBeenCalledWith('c1', expect.objectContaining({ push_title: 'Pro is 25% off' }));
  fireEvent.click(screen.getByText('2 · Send test')); await flush();
  fireEvent.click(launch());
  expect(onLaunch).toHaveBeenCalledWith(expect.objectContaining({ id: 'c1', channel: 'push' }));
});

test('a full URL as the link is refused with an inline hint', async () => {
  await filled();
  type(screen.getAllByPlaceholderText('/pricing')[0], 'https://evil.example'); // the main link
  expect(screen.getByText(/Use a path like \/pricing/)).toBeTruthy();
  fireEvent.click(screen.getByText('1 · Save draft')); await flush();
  expect(api.adminCampCreate).not.toHaveBeenCalled();
});
