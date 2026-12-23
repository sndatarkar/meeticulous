import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

vi.mock('../../../services/communityApi', () => ({
  getItem: vi.fn(), getComments: vi.fn(), createComment: vi.fn(), acceptTerms: vi.fn(),
}));
vi.mock('../../../services/analytics', () => ({ analytics: { track: vi.fn() }, EVENTS: {} }));
vi.mock('react-hot-toast', () => ({ default: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }) }));
vi.mock('../../../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'me', name: 'Me', is_host: true } }) }));
vi.mock('../../../components/common/Seo', () => ({ default: () => null }));
vi.mock('../CommunityLayout', () => ({ default: ({ children }) => <div>{children}</div>, ListStatus: () => null, TITLE_SUFFIX: '', flat: (s) => s || '' }));

import { acceptTerms, createComment, getItem } from '../../../services/communityApi';
import CommunityItem from '../CommunityItem';

const author = (id, name) => ({ id, display_name: name, role: 'guest', badge: null, avatar_url: null, profile_url: null });
const row = (id, name) => ({ id, parent_id: null, body: `body ${id}`, author: author(`u-${id}`, name), like_count: 0, created_at: '2026-11-01T10:00:00Z', status: 'visible', viewer: {} });

beforeEach(() => {
  vi.clearAllMocks();
  getItem.mockResolvedValue({
    item: { id: 'p1', url: '/community/p/x', kind: 'post', body: 'Hello', author: author('u0', 'Op'), comment_count: 2, like_count: 0, save_count: 0, created_at: '2026-11-01T10:00:00Z', media: [], viewer: {} },
    comments: [row('c1', 'Asha'), row('c2', 'Ravi')],
  });
});

const openPage = async () => {
  render(<MemoryRouter initialEntries={['/community/p/x']}><Routes><Route path="/community/p/:slug" element={<CommunityItem />} /></Routes></MemoryRouter>);
  await screen.findByText('body c1');
};
const boxUnder = (id) => document.getElementById(`c-${id}`).closest('.mt-thread').querySelector('textarea');

it('Escape closes the box in the thread, keeps the draft and returns focus', async () => {
  await openPage();
  await userEvent.click(screen.getByRole('button', { name: 'Reply to Ravi' }));
  expect(document.activeElement).toBe(boxUnder('c2'));
  await userEvent.type(boxUnder('c2'), 'half a thought');
  await userEvent.keyboard('{Escape}');
  expect(boxUnder('c2')).toBeNull();
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Reply to Ravi' }));
  await userEvent.click(screen.getByRole('button', { name: 'Reply to Ravi' }));
  expect(boxUnder('c2')?.value).toBe('half a thought');
});

it('Ctrl+Enter posts it into that thread', async () => {
  createComment.mockResolvedValue({ comment: { id: 'c3', parent_id: 'c2' } });
  await openPage();
  await userEvent.click(screen.getByRole('button', { name: 'Reply to Ravi' }));
  await userEvent.type(boxUnder('c2'), 'Thanks!{Control>}{Enter}{/Control}');
  expect(createComment).toHaveBeenCalledWith('p1', { body: 'Thanks!', parent_id: 'c2' });
  const posted = await screen.findByText('Thanks!');
  expect(posted.closest('.mt-thread--nested').parentElement.closest('.mt-thread').querySelector('.mt-comment').id).toBe('c-c2');
  expect(boxUnder('c2')).toBeNull();
});

it('a reply that fails to save brings the box back with the text and the reason', async () => {
  let fail;
  createComment.mockReturnValue(new Promise((_, reject) => { fail = reject; }));
  await openPage();
  await userEvent.click(screen.getByRole('button', { name: 'Reply to Ravi' }));
  await userEvent.type(boxUnder('c2'), 'Thanks!{Control>}{Enter}{/Control}');
  expect(boxUnder('c2')).toBeNull(); // handed over: the box is gone while it saves
  await act(async () => { fail(new Error('offline')); });
  await waitFor(() => expect(boxUnder('c2')?.value).toBe('Thanks!'));
  expect(screen.getByRole('alert')).toBeInTheDocument();
});

it('the house-rules dialog still works after the box has closed', async () => {
  createComment.mockRejectedValueOnce({ response: { data: { code: 'COMMUNITY_TERMS_REQUIRED' } } })
    .mockResolvedValueOnce({ comment: { id: 'c3', parent_id: 'c2' } });
  acceptTerms.mockResolvedValue({ ok: true });
  await openPage();
  await userEvent.click(screen.getByRole('button', { name: 'Reply to Ravi' }));
  await userEvent.type(boxUnder('c2'), 'Thanks!{Control>}{Enter}{/Control}');
  await userEvent.click(await screen.findByRole('button', { name: 'Accept and continue' }));
  await waitFor(() => expect(createComment).toHaveBeenCalledTimes(2));
  await waitFor(() => expect(document.getElementById('c-c3')).toBeInTheDocument());
});
