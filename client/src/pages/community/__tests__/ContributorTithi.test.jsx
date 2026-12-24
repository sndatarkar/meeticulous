import { beforeEach, expect, test, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

const { getTithiStats } = vi.hoisted(() => ({ getTithiStats: vi.fn() }));
vi.mock('../../../services/communityApi', () => ({ getTithiStats }));
vi.mock('../../../context/AuthContext', () => ({ useAuth: () => ({ user: null }) }));
vi.mock('../../../components/common/Seo', () => ({ default: () => null }));

import ContributorTithi from '../ContributorTithi';
import AgentTithi from '../../AgentTithi';

const show = async (Page) => {
  const view = render(<MemoryRouter><Page /></MemoryRouter>);
  await userEvent.click(screen.getByRole('tab', { name: /About/ }));
  return view;
};
beforeEach(() => { getTithiStats.mockReset(); });

test('her page shows the real counts', async () => {
  getTithiStats.mockResolvedValue({ posts: 1470, replies: 139 });
  await show(ContributorTithi);
  expect(await screen.findByText('1,470')).toBeTruthy();
  expect(screen.getByText('139')).toBeTruthy();
});

test('no counts to show: no numbers at all, never invented ones', async () => {
  getTithiStats.mockRejectedValue(new Error('down'));
  const { container } = await show(ContributorTithi);
  expect(container.querySelector('dl')).toBeNull();
});

test('both of her pages say she is an AI, promise no hours, and say who gets a tip', async () => {
  getTithiStats.mockResolvedValue({ posts: 1, replies: 1 });
  for (const Page of [ContributorTithi, AgentTithi]) {
    const { container, unmount } = await show(Page);
    expect(container.textContent).toMatch(/\bAI community manager\b/);
    expect(container.textContent).not.toMatch(/same day|office hours|the person who/i);
    expect(container.textContent).toMatch(/tip goes to the Meeticulous team/);
    expect(container.textContent).not.toMatch(/straight to their UPI/);
    unmount();
  }
});
