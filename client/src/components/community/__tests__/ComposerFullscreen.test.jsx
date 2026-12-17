import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../../services/communityApi', () => ({
  createItem: vi.fn(), acceptTerms: vi.fn(), getSpaces: vi.fn(), getMe: vi.fn(), searchMentions: vi.fn(),
}));
vi.mock('../../../services/api', () => ({ uploadImage: vi.fn(), getMyServices: vi.fn(), getAvailableSlots: vi.fn(), getMyMembership: vi.fn().mockResolvedValue({ data: { program: null } }) }));
vi.mock('../../../services/analytics', () => ({ analytics: { track: vi.fn() }, EVENTS: {} }));
const auth = { user: { id: 'u1', name: 'Asha', is_host: true } };
vi.mock('../../../context/AuthContext', () => ({ useAuth: () => auth }));

import { createItem, getMe, getSpaces } from '../../../services/communityApi';
import { getAvailableSlots, getMyMembership, getMyServices } from '../../../services/api';
import ComposerForm from '../ComposerForm';

const SPACES = [
  { key: 'help', name: 'Help & Questions', post_policy: 'everyone', reply_policy: 'everyone' },
  { key: 'host-corner', name: 'Host Corner', post_policy: 'hosts', reply_policy: 'hosts' },
];
const setup = (onClose = vi.fn()) => {
  render(<MemoryRouter><ComposerForm variant="fullscreen" defaultKind="post" onClose={onClose} /></MemoryRouter>);
  return onClose;
};

beforeEach(() => {
  vi.clearAllMocks();
  auth.user = { id: 'u1', name: 'Asha', is_host: true };
  getMyServices.mockResolvedValue({ data: [{ id: 's1', title: 'Tarot reading' }, { id: 's2', title: 'Birth chart' }] });
  getAvailableSlots.mockResolvedValue({ data: { slots: ['10:00', '11:30'] } });
  createItem.mockResolvedValue({ item: { url: '/community/p/x' } });
  getSpaces.mockResolvedValue({ spaces: SPACES });
  getMe.mockResolvedValue({ member: null, terms_version_required: 1 });
});

describe('ComposerForm fullscreen', () => {
  it('has no post-type tabs; a title makes a thread that needs a space the user picked', async () => {
    setup();
    expect(screen.queryByRole('tablist')).toBeNull();
    await userEvent.type(await screen.findByLabelText(/on your mind/i), 'Some details');
    await userEvent.click(screen.getByRole('button', { name: /add title/i }));
    expect(screen.getByRole('button', { name: /choose a space/i })).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Title'), 'A title');
    expect(screen.getByRole('button', { name: 'Post thread' })).toBeDisabled();
    await userEvent.click(await screen.findByRole('menuitemradio', { name: /help & questions/i }));
    expect(screen.getByRole('button', { name: 'Post thread' })).toBeEnabled();
  });

  it('asks before closing with a draft, and closes straight away when empty', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const onClose = setup();
    await screen.findByLabelText(/on your mind/i);
    await userEvent.click(screen.getByRole('button', { name: 'Close composer' }));
    expect(confirm).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);

    await userEvent.type(screen.getByLabelText(/on your mind/i), 'half a thought');
    await userEvent.click(screen.getByRole('button', { name: 'Close composer' }));
    expect(confirm).toHaveBeenCalledWith('Discard this draft?');
    expect(onClose).toHaveBeenCalledTimes(1);
    confirm.mockRestore();
  });

  it('labels the no-space audience "Main feed"', async () => {
    setup();
    expect(await screen.findByRole('button', { name: /main feed/i })).toBeInTheDocument();
  });

  // The phone toolbar used to keep its own shorter list, so these three never got there.
  it('has the same attach tools as the desktop composer', async () => {
    const tools = () => screen.getAllByRole('button').map((b) => b.getAttribute('aria-label')).filter((l) => ATTACH.includes(l));
    const ATTACH = ['Create a poll', 'Tag a service', 'Drop open slots'];
    setup();
    await screen.findByLabelText(/on your mind/i);
    const phone = tools();
    expect(phone).toEqual(ATTACH);
    document.body.innerHTML = '';
    render(<MemoryRouter><ComposerForm variant="page" defaultKind="post" onClose={vi.fn()} /></MemoryRouter>);
    await screen.findByLabelText(/on your mind/i);
    expect(tools()).toEqual(phone);
  });

  it('shows guests the poll only: tagging a service and dropping slots are for hosts', async () => {
    auth.user = { id: 'g1', name: 'Ravi', is_host: false };
    setup();
    expect(await screen.findByRole('button', { name: 'Create a poll' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tag a service' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Drop open slots' })).toBeNull();
  });

  it('posts a poll once it has two choices', async () => {
    setup();
    await userEvent.type(await screen.findByLabelText(/on your mind/i), 'Which day?');
    await userEvent.click(screen.getByRole('button', { name: 'Create a poll' }));
    expect(screen.getByRole('button', { name: 'Post' })).toBeDisabled();
    await userEvent.type(screen.getByPlaceholderText('Choice 1'), 'Sat');
    await userEvent.type(screen.getByPlaceholderText('Choice 2'), 'Sun');
    await userEvent.click(screen.getByRole('button', { name: '3 days' }));
    await userEvent.click(screen.getByRole('button', { name: 'Post' }));
    expect(createItem).toHaveBeenCalledWith(expect.objectContaining({ format: 'poll', poll: { options: ['Sat', 'Sun'], duration_hours: 72 } }));
  });

  it('tags a service, and drops open slots', async () => {
    setup();
    await userEvent.type(await screen.findByLabelText(/on your mind/i), 'Book me');
    await userEvent.click(screen.getByRole('button', { name: 'Tag a service' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Birth chart' }));
    await userEvent.click(screen.getByRole('button', { name: 'Drop open slots' }));
    expect(screen.getByRole('button', { name: 'Post' })).toBeDisabled();
    await userEvent.click(await screen.findByRole('button', { name: /11:30/ }));
    await userEvent.click(screen.getByRole('button', { name: 'Post' }));
    const sent = createItem.mock.calls[0][0];
    expect(sent).toMatchObject({ format: 'slot_drop', service_id: 's2' });
    expect(sent.slots).toHaveLength(1);
  });

  it('a question and an attachment replace each other, as on desktop', async () => {
    setup();
    await userEvent.type(await screen.findByLabelText(/on your mind/i), 'Hi');
    await userEvent.click(screen.getByRole('button', { name: 'Create a poll' }));
    await userEvent.click(screen.getByRole('button', { name: 'Ask as a question' }));
    expect(screen.queryByPlaceholderText('Choice 1')).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Post' }));
    expect(createItem).toHaveBeenCalledWith(expect.objectContaining({ format: 'question' }));
  });

  it('asks before closing when only a poll has been written', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const onClose = setup();
    await screen.findByLabelText(/on your mind/i);
    await userEvent.click(screen.getByRole('button', { name: 'Create a poll' }));
    await userEvent.type(screen.getByPlaceholderText('Choice 1'), 'Sat');
    await userEvent.click(screen.getByRole('button', { name: 'Close composer' }));
    expect(confirm).toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    confirm.mockRestore();
  });

  it('lets a host with a live membership choose who sees the post', async () => {
    getMyMembership.mockResolvedValueOnce({ data: { program: { status: 'live', tiers: [{ id: 't1', name: 'Inner circle', type: 'paid', status: 'live', price_inr: 499 }] } } });
    setup();
    expect(await screen.findByText('Who can see this?')).toBeInTheDocument();
  });
});
