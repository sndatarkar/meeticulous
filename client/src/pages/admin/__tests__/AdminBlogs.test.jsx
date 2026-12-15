import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const api = vi.hoisted(() => ({ adminGetBlogComments: vi.fn(), adminModerateBlogComment: vi.fn() }));
vi.mock('../../../services/api', () => api);
import AdminBlogs from '../AdminBlogs';

const C = { id: 'c1', blog_slug: 'a-post', name: 'Asha', role: 'Coach', handle: 'asha', body: 'Hello', status: 'pending', created_at: '2026-12-15T00:00:00Z' };

describe('AdminBlogs comment queue', () => {
  beforeEach(() => {
    api.adminGetBlogComments.mockReset().mockResolvedValue({ data: { comments: [C], reactions: [], has_more: false } });
    api.adminModerateBlogComment.mockReset().mockResolvedValue({ data: {} });
  });

  it('opens on pending comments, approves one and reloads the queue', async () => {
    render(<AdminBlogs />);
    expect(await screen.findByText('Hello')).toBeTruthy();
    expect(api.adminGetBlogComments).toHaveBeenCalledWith({ status: 'pending', page: 1 });
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    await waitFor(() => expect(api.adminGetBlogComments).toHaveBeenCalledTimes(2));
    expect(api.adminModerateBlogComment).toHaveBeenCalledWith('c1', 'approved');
  });

  it('switching tab asks for that status', async () => {
    render(<AdminBlogs />);
    await screen.findByText('Hello');
    fireEvent.click(screen.getByRole('button', { name: 'Rejected' }));
    await waitFor(() => expect(api.adminGetBlogComments).toHaveBeenLastCalledWith({ status: 'rejected', page: 1 }));
  });
});
