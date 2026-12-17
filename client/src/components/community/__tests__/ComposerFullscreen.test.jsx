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

import { createItem, getMe, getSpaces, searchMentions } from '../../../services/communityApi';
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
});

// Founder, 2026-12-17: several open boxes at once squashed the writing area.
const MEMBERSHIP = { data: { program: { status: 'live', tiers: [{ id: 't1', name: 'Inner circle', type: 'paid', status: 'live', price_inr: 499 }] } } };
describe.each(['fullscreen', 'page'])('ComposerForm panels (%s)', (variant) => {
  const open = async () => {
    render(<MemoryRouter><ComposerForm variant={variant} defaultKind="post" onClose={vi.fn()} /></MemoryRouter>);
    return screen.findByLabelText(/on your mind/i);
  };
  const tool = (name) => screen.getByRole('button', { name });
  const search = () => screen.queryByLabelText('Search members');
  const pickAastha = async () => {
    await userEvent.click(tool(/^Add collaborators/));
    await userEvent.type(search(), 'aas');
    await userEvent.click(await screen.findByRole('button', { name: /aastha-n/i }));
  };
  beforeEach(() => {
    searchMentions.mockResolvedValue({ members: [{ id: 'a1', name: 'Aastha Nikhare', username: 'aastha-n' }, { id: 'a2', name: 'Aastha Dadure', username: 'aastha-d' }] });
  });

  it('closes the collaborator box once someone is picked, and reopens it for a second', async () => {
    await open();
    await pickAastha();
    expect(search()).toBeNull();
    expect(screen.getByRole('button', { name: 'Remove Aastha Nikhare' })).toBeInTheDocument();
    await userEvent.click(tool(/^Add collaborators/));
    expect(search()).toBeInTheDocument();
  });

  it('keeps one box open at a time, and what was typed in the other', async () => {
    await open();
    await userEvent.click(tool('Create a poll'));
    await userEvent.type(screen.getByPlaceholderText('Choice 1'), 'Sat');
    await userEvent.type(screen.getByPlaceholderText('Choice 2'), 'Sun');
    await userEvent.click(tool(/^Add collaborators/));
    expect(screen.queryByPlaceholderText('Choice 1')).toBeNull();
    expect(search()).toBeInTheDocument();
    await userEvent.click(tool('Edit poll: 2 choices'));
    expect(search()).toBeNull();
    expect(screen.getByPlaceholderText('Choice 1').value).toBe('Sat');
  });

  it('folds the open box away when you go back to writing', async () => {
    const body = await open();
    await userEvent.click(tool(/^Add collaborators/));
    await userEvent.click(body);
    expect(search()).toBeNull();
  });

  it('picks who can see the post from a card icon in the toolbar', async () => {
    getMyMembership.mockResolvedValue(MEMBERSHIP);
    const body = await open();
    await userEvent.type(body, 'For members');
    await userEvent.click(await screen.findByRole('button', { name: 'Who can see this: Everyone' }));
    await userEvent.click(screen.getByRole('radio', { name: /Inner circle/ }));
    expect(tool('Who can see this: Inner circle members')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText(/Teaser line/), 'Join to read');
    await userEvent.click(tool('Post'));
    expect(createItem).toHaveBeenCalledWith(expect.objectContaining({ audience: 'tier', audience_tier_id: 't1', teaser_line: 'Join to read' }));
  });

  it('shows no card icon to a host without a live membership', async () => {
    getMyMembership.mockResolvedValue({ data: { program: null } });
    await open();
    expect(screen.queryByRole('button', { name: /^Who can see this/ })).toBeNull();
  });
});
