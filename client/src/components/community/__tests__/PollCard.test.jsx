import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';

beforeEach(() => vi.clearAllMocks());

vi.mock('../../../services/communityApi', () => ({
  votePoll: vi.fn(), acceptTerms: vi.fn(), getLinkPreview: vi.fn(),
}));
vi.mock('../../../services/analytics', () => ({
  analytics: { track: vi.fn() },
  EVENTS: { COMMUNITY_TERMS_ACCEPTED: 't' },
}));
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));
vi.mock('../useRequireLogin', () => ({ default: () => () => true }));

import toast from 'react-hot-toast';
import { votePoll, acceptTerms } from '../../../services/communityApi';
import { PollCard } from '../PostEmbeds';

const termsError = { response: { data: { code: 'COMMUNITY_TERMS_REQUIRED' } } };
const poll = {
  closes_at: new Date(Date.now() + 86400000).toISOString(),
  total_votes: 0,
  viewer_option_id: null,
  options: [{ id: 'o1', label: '25th Dec', vote_count: 0 }, { id: 'o2', label: '1st Jan', vote_count: 0 }],
};
const wrap = () => render(<MemoryRouter><PollCard postId="p1" poll={poll} /></MemoryRouter>);

describe('PollCard terms gate', () => {
  it('opens the guidelines dialog and retries the vote once accepted', async () => {
    votePoll.mockRejectedValueOnce(termsError)
      .mockResolvedValueOnce({ poll: { ...poll, total_votes: 1, viewer_option_id: 'o2' } });
    acceptTerms.mockResolvedValue({ ok: true });
    wrap();
    await userEvent.click(screen.getByRole('button', { name: /1st Jan/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Accept and continue' }));

    await waitFor(() => expect(votePoll).toHaveBeenCalledTimes(2));
    expect(votePoll).toHaveBeenLastCalledWith('p1', 'o2');
    expect(toast.error).not.toHaveBeenCalled();
  });

  it('still shows the error toast for a real failure', async () => {
    votePoll.mockRejectedValueOnce({ response: { status: 500 } });
    wrap();
    await userEvent.click(screen.getByRole('button', { name: /25th Dec/ }));
    await waitFor(() => expect(toast.error).toHaveBeenCalled());
  });
});
