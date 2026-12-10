import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

vi.mock('../../../services/communityApi', () => ({
  createItem: vi.fn(), acceptTerms: vi.fn(), getSpaces: vi.fn(), getMe: vi.fn(), searchMentions: vi.fn(),
}));
vi.mock('../../../services/api', () => ({ uploadImage: vi.fn(), getMyMembership: vi.fn().mockResolvedValue({ data: { program: null } }) }));
vi.mock('../../../services/analytics', () => ({ analytics: { track: vi.fn() }, EVENTS: {} }));
vi.mock('../../../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u1', name: 'Asha', is_host: true } }) }));

import { getMe, getSpaces } from '../../../services/communityApi';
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
});
