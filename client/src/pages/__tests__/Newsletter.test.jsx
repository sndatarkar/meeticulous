import { describe, test, expect, afterEach, vi } from 'vitest';
import { render, screen, cleanup, fireEvent, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const subscribe = vi.fn();
vi.mock('../../services/api', () => ({ subscribeNewsletter: (...a) => subscribe(...a) }));

import Newsletter from '../Newsletter';

afterEach(() => { cleanup(); subscribe.mockReset(); });
const renderPage = () => render(<MemoryRouter><Newsletter /></MemoryRouter>);

describe('/newsletter', () => {
  test('one h1, sign-up form and visible FAQ', () => {
    renderPage();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByLabelText('Email address')).toBeTruthy();
    expect(screen.getByText('Can I unsubscribe?')).toBeTruthy();
  });

  test('subscribes through the public newsletter endpoint and confirms', async () => {
    subscribe.mockResolvedValue({ data: { ok: true } });
    renderPage();
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: ' a@b.co ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Subscribe' }));
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/subscribed/i));
    expect(subscribe).toHaveBeenCalledWith('a@b.co', { interest: 'newsletter-page' });
  });

  test('shows the server message when sign-up fails', async () => {
    subscribe.mockRejectedValue({ response: { data: { message: 'Please enter a valid email address.' } } });
    renderPage();
    fireEvent.change(screen.getByLabelText('Email address'), { target: { value: 'nope' } });
    fireEvent.click(screen.getByRole('button', { name: 'Subscribe' }));
    await waitFor(() => expect(screen.getByRole('alert').textContent).toBe('Please enter a valid email address.'));
  });
});
