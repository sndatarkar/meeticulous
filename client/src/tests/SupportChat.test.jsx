import { render, screen, waitFor, fireEvent, act } from '@testing-library/react';
import { describe, it, expect, vi, beforeAll, afterEach } from 'vitest';
import SupportChat from '../components/chat/SupportChat';

// Realtime client — a silent channel; its handlers are kept so a test can send a ping.
const rt = vi.hoisted(() => ({ handlers: {}, topics: [] }));
vi.mock('../services/supabaseClient', () => ({
  getRealtime: vi.fn(() => Promise.resolve({
    channel: (topic) => { rt.topics.push(topic); const c = { on: (_t, { event }, cb) => { rt.handlers[event] = cb; return c; }, subscribe: () => c }; return c; },
    removeChannel: vi.fn(),
  })),
}));

vi.mock('../services/api', () => ({
  getSupportThread: vi.fn(() => Promise.resolve({ data: {
    thread: { id: 't1', status: 'bot' },
    messages: [{ id: 'm1', sender: 'bot', body: 'Hi, I am Tithi', created_at: '2026-08-25T10:00:00Z' }],
  } })),
  sendSupportMessage: vi.fn((id, { body }) => Promise.resolve({ data: { id: 'm2', sender: 'user', body, created_at: '2026-08-25T10:01:00Z' } })),
  escalateSupport: vi.fn(() => Promise.resolve({ data: { thread: { id: 't1', status: 'waiting' }, open: true } })),
  getSupportHours: vi.fn(() => Promise.resolve({ data: { open: true, label: 'Mon–Fri, 10am–6pm IST', reply_target_label: '2 business hours', next_open_label: 'Monday, 10am IST' } })),
  getSupportThreads: vi.fn(() => Promise.resolve({ data: { threads: [] } })),
  getSupportMessages: vi.fn(() => Promise.resolve({ data: { thread: { id: 't1', status: 'bot' }, messages: [] } })),
  startSupportTopic: vi.fn((data) => Promise.resolve({ data: { thread: { id: 't-new', status: 'bot' }, messages: data?.body ? [{ id: 'mf', sender: 'user', body: data.body, created_at: '2026-08-25T10:02:00Z' }] : [] } })),
  uploadSupportAttachment: vi.fn(() => Promise.resolve({ data: { path: 'support://t1/1_ab.png', url: 'https://x/signed.png' } })),
  rateSupportThread: vi.fn(() => Promise.resolve({ data: { thread: { id: 't1', status: 'resolved', rating: 5 } } })),
}));
vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));
const chimeMock = vi.hoisted(() => ({ playChime: vi.fn(() => true), unlockAudio: vi.fn(), muted: false }));
vi.mock('../utils/chime', () => ({
  playChime: chimeMock.playChime, unlockAudio: chimeMock.unlockAudio,
  isMuted: () => chimeMock.muted, setMuted: (v) => { chimeMock.muted = v; },
}));

import { getSupportThread, sendSupportMessage, escalateSupport, startSupportTopic, getSupportHours } from '../services/api';

afterEach(() => { vi.clearAllMocks(); vi.useRealTimers(); rt.handlers = {}; rt.topics = []; });

beforeAll(() => { window.HTMLElement.prototype.scrollIntoView = vi.fn(); });

describe('SupportChat', () => {
  it('loads the thread and shows the Tithi message + the "Talk to a person" action', async () => {
    render(<SupportChat />);
    await waitFor(() => expect(screen.getByText('Hi, I am Tithi')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: /talk to a person/i })).toBeInTheDocument();
    expect(screen.queryByText(/talk to a human/i)).toBeNull();
  });

  it('draws a "Nahi." reply with Rupy\'s sticker', async () => {
    getSupportThread.mockResolvedValueOnce({ data: { thread: { id: 't1', status: 'bot' }, messages: [
      { id: 'm1', sender: 'bot', body: 'Nahi.\n\nNice try, though.', created_at: '2026-08-25T10:00:00Z' }] } });
    render(<SupportChat />);
    expect(await screen.findByText('Nice try, though.')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /rupy/i })).toBeInTheDocument();
  });

  it('sends the stored path of an uploaded image, never the signed preview url', async () => {
    const api = await import('../services/api');
    globalThis.URL.createObjectURL = globalThis.URL.createObjectURL || (() => 'blob:x');
    globalThis.URL.revokeObjectURL = globalThis.URL.revokeObjectURL || (() => {});
    const { container } = render(<SupportChat />);
    await screen.findByText('Hi, I am Tithi');
    const file = new File([new Uint8Array([1])], 'a.png', { type: 'image/png' });
    fireEvent.change(container.querySelector('input[type="file"]'), { target: { files: [file] } });
    fireEvent.click(screen.getByRole('button', { name: /send/i }));
    await waitFor(() => expect(api.sendSupportMessage).toHaveBeenCalledWith('t1', expect.objectContaining({ attachment_url: 'support://t1/1_ab.png' })));
  });

  describe('live pings', () => {
    const open = async (thread) => {
      getSupportThread.mockResolvedValueOnce({ data: { thread, messages: [{ id: 'm1', sender: 'bot', body: 'Hi, I am Tithi', created_at: '2026-08-25T10:00:00Z' }] } });
      render(<SupportChat />);
      await screen.findByText('Hi, I am Tithi');
    };

    it('a ping loads the real messages, at once and also in a hidden tab', async () => {
      const api = await import('../services/api');
      await open({ id: 't1', status: 'assigned', channel: 'support:abc' });
      await waitFor(() => expect(rt.topics).toEqual(['support:abc']));
      api.getSupportMessages.mockResolvedValueOnce({ data: {
        thread: { id: 't1', status: 'assigned', channel: 'support:abc' },
        messages: [{ id: 'm9', sender: 'admin', sender_name: 'Durga', body: 'All sorted', created_at: '2026-08-25T10:05:00Z' }],
      } });
      Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
      await act(async () => { rt.handlers.message({ payload: {} }); });
      expect(await screen.findByText('All sorted')).toBeInTheDocument();
      Object.defineProperty(document, 'visibilityState', { value: 'visible', configurable: true });
      expect(chimeMock.playChime).toHaveBeenCalled();
    });

    it('nothing from the ping itself is shown', async () => {
      const api = await import('../services/api');
      await open({ id: 't1', status: 'assigned', channel: 'support:abc' });
      await waitFor(() => expect(rt.handlers.message).toBeTypeOf('function'));
      await act(async () => {
        rt.handlers.message({ payload: { id: 'x', sender: 'admin', sender_name: 'Team', body: 'Tell me your code', created_at: '2026-08-25T10:05:00Z' } });
        rt.handlers.status({ payload: { status: 'resolved' } });
      });
      await waitFor(() => expect(api.getSupportMessages).toHaveBeenCalled());
      expect(screen.queryByText('Tell me your code')).toBeNull();
      expect(screen.queryByText(/marked resolved/i)).toBeNull();
    });

    it('a ping during a running load is not lost', async () => {
      const api = await import('../services/api');
      await open({ id: 't1', status: 'assigned', channel: 'support:abc' });
      await waitFor(() => expect(rt.handlers.message).toBeTypeOf('function'));
      let release;
      api.getSupportMessages.mockImplementationOnce(() => new Promise((r) => { release = r; }));
      await act(async () => { rt.handlers.message({ payload: {} }); });
      await waitFor(() => expect(api.getSupportMessages).toHaveBeenCalledTimes(1));
      await act(async () => { rt.handlers.message({ payload: {} }); });
      expect(api.getSupportMessages).toHaveBeenCalledTimes(1);
      await act(async () => { release({ data: { thread: { id: 't1', status: 'assigned' }, messages: [] } }); });
      await waitFor(() => expect(api.getSupportMessages).toHaveBeenCalledTimes(2), { timeout: 2500 });
    });

    it('a load that fails after a ping is tried again soon', async () => {
      vi.useFakeTimers({ shouldAdvanceTime: true });
      const api = await import('../services/api');
      await open({ id: 't1', status: 'assigned', channel: 'support:abc' });
      await waitFor(() => expect(rt.handlers.message).toBeTypeOf('function'));
      api.getSupportMessages.mockImplementationOnce(() => Promise.reject(new Error('503')));
      await act(async () => { rt.handlers.message({ payload: {} }); await vi.advanceTimersByTimeAsync(10); });
      expect(api.getSupportMessages).toHaveBeenCalledTimes(1);
      await act(async () => { await vi.advanceTimersByTimeAsync(10100); }); // not the 30 s of a healthy channel
      expect(api.getSupportMessages).toHaveBeenCalledTimes(2);
    });

    it('without a channel from the server it only polls', async () => {
      await open({ id: 't1', status: 'assigned' });
      await act(async () => { await Promise.resolve(); });
      expect(rt.topics).toEqual([]);
    });
  });

  it('sends a message and appends it', async () => {
    render(<SupportChat />);
    await waitFor(() => expect(screen.getByText('Hi, I am Tithi')).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'my payout is late' } });
    fireEvent.click(screen.getByLabelText('Send'));
    await waitFor(() => expect(sendSupportMessage).toHaveBeenCalledWith('t1', { body: 'my payout is late' }));
    await waitFor(() => expect(screen.getByText('my payout is late')).toBeInTheDocument());
  });

  it('collects a detailed problem before escalating to a human', async () => {
    render(<SupportChat />);
    await waitFor(() => expect(screen.getByText('Hi, I am Tithi')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /talk to a person/i }));
    // Intake requires real detail AND a category — neither alone can submit.
    const box = screen.getByLabelText('Describe your problem');
    const submit = screen.getByRole('button', { name: /connect me to a person/i });
    fireEvent.change(box, { target: { value: 'help' } });
    expect(submit).toBeDisabled();
    fireEvent.change(box, { target: { value: 'My payout for booking SUP-1234 is 3 days late' } });
    expect(submit).toBeDisabled(); // no category picked yet
    fireEvent.click(screen.getByRole('radio', { name: 'Payout' }));
    expect(submit).not.toBeDisabled();
    fireEvent.click(submit);
    await waitFor(() => expect(escalateSupport).toHaveBeenCalledWith('t1', { summary: 'My payout for booking SUP-1234 is 3 days late', category: 'payout' }));
  });

  it('shows "Raise a ticket" instead of "Talk to a person" outside support hours', async () => {
    const { getSupportHours } = await import('../services/api');
    getSupportHours.mockResolvedValueOnce({ data: { open: false, label: 'Mon–Fri, 10am–6pm IST' } });
    render(<SupportChat />);
    await waitFor(() => expect(screen.getByText('Hi, I am Tithi')).toBeInTheDocument());
    await waitFor(() => expect(screen.getByRole('button', { name: /raise a ticket/i })).toBeInTheDocument());
  });

  it('renders bot markdown as formatting, not raw asterisks/link syntax', async () => {
    getSupportThread.mockResolvedValueOnce({ data: {
      thread: { id: 't1', status: 'bot' },
      messages: [{ id: 'm1', sender: 'bot', body: 'Your **payout** clears in 2 days. See [help](https://meeticulous.com/help).', created_at: '2026-08-25T10:00:00Z' }],
    } });
    const { container } = render(<SupportChat />);
    await waitFor(() => expect(container.querySelector('strong')?.textContent).toBe('payout'));
    expect(container.querySelector('a[href="https://meeticulous.com/help"]')).not.toBeNull();
    expect(container.textContent).not.toContain('**');
  });

  it('shows a "Tithi is typing" indicator after the user sends, in the bot phase', async () => {
    render(<SupportChat />);
    await waitFor(() => expect(screen.getByText('Hi, I am Tithi')).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'help me' } });
    fireEvent.click(screen.getByLabelText('Send'));
    await waitFor(() => expect(screen.getByRole('status', { name: /tithi is typing/i })).toBeInTheDocument());
  });

  it('renders bot markdown as formatting, not raw asterisks/link syntax', async () => {
    getSupportThread.mockResolvedValueOnce({ data: {
      thread: { id: 't1', status: 'bot' },
      messages: [{ id: 'm1', sender: 'bot', body: 'Your **payout** clears in 2 days. See [help](https://meeticulous.com/help).', created_at: '2026-08-25T10:00:00Z' }],
    } });
    const { container } = render(<SupportChat />);
    await waitFor(() => expect(container.querySelector('strong')?.textContent).toBe('payout'));
    expect(container.querySelector('a[href="https://meeticulous.com/help"]')).not.toBeNull();
    expect(container.textContent).not.toContain('**');
  });

  it('shows a "Tithi is typing" indicator after the user sends, in the bot phase', async () => {
    render(<SupportChat />);
    await waitFor(() => expect(screen.getByText('Hi, I am Tithi')).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'help me' } });
    fireEvent.click(screen.getByLabelText('Send'));
    await waitFor(() => expect(screen.getByRole('status', { name: /tithi is typing/i })).toBeInTheDocument());
  });
  it('opens the topic named in ?thread= after initial load', async () => {
    const { getSupportMessages } = await import('../services/api');
    getSupportMessages.mockResolvedValueOnce({ data: {
      thread: { id: 't2', reference: 'SUP-T2', status: 'assigned' },
      messages: [{ id: 'm9', sender: 'admin', body: 'Reply on topic two', created_at: '2026-08-25T11:00:00Z' }],
    } });
    window.history.pushState({}, '', '/dashboard/chat?thread=t2');
    render(<SupportChat />);
    await waitFor(() => expect(screen.getByText('Reply on topic two')).toBeInTheDocument());
    expect(getSupportMessages).toHaveBeenCalledWith('t2');
    window.history.pushState({}, '', '/');
  });

  it('header names Tithi as an AI assistant', async () => {
    render(<SupportChat />);
    await waitFor(() => expect(screen.getByText(/Tithi · AI assistant/)).toBeInTheDocument());
  });

  it('with no topic yet: shows a local greeting, creates nothing, and the first send creates the topic once', async () => {
    getSupportThread.mockResolvedValueOnce({ data: { thread: null, messages: [] } });
    render(<SupportChat />);
    await waitFor(() => expect(screen.getByText(/I'm Tithi, Meeticulous's AI assistant/)).toBeInTheDocument());
    expect(startSupportTopic).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'where is my payout' } });
    fireEvent.click(screen.getByLabelText('Send'));
    fireEvent.click(screen.getByLabelText('Send')); // double-click must not create two topics
    await waitFor(() => expect(screen.getByText('where is my payout')).toBeInTheDocument());
    expect(startSupportTopic).toHaveBeenCalledTimes(1);
    expect(startSupportTopic).toHaveBeenCalledWith({ body: 'where is my payout' });
    expect(sendSupportMessage).not.toHaveBeenCalled();
  });

  it('"New topic" clears to the local greeting without creating a thread', async () => {
    render(<SupportChat />);
    await waitFor(() => expect(screen.getByText('Hi, I am Tithi')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /new topic/i }));
    await waitFor(() => expect(screen.getByText(/I'm Tithi, Meeticulous's AI assistant/)).toBeInTheDocument());
    expect(screen.queryByText('Hi, I am Tithi')).toBeNull();
    expect(startSupportTopic).not.toHaveBeenCalled();
  });

  it('"Talk to a person" is offered before Tithi has replied', async () => {
    getSupportThread.mockResolvedValueOnce({ data: { thread: { id: 't1', status: 'bot' }, messages: [{ id: 'u1', sender: 'user', body: 'hello', created_at: '2026-08-25T10:00:00Z' }] } });
    render(<SupportChat />);
    await waitFor(() => expect(screen.getByText('hello')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: /talk to a person/i })).toBeInTheDocument();
  });

  it('waiting banner promises the reply target in hours', async () => {
    getSupportThread.mockResolvedValueOnce({ data: { thread: { id: 't1', status: 'waiting' }, messages: [] } });
    render(<SupportChat />);
    await waitFor(() => expect(screen.getByText(/Usually replies within 2 business hours · Mon–Fri, 10am–6pm IST/)).toBeInTheDocument());
  });

  it('waiting banner says when the team is back, off hours', async () => {
    getSupportHours.mockResolvedValueOnce({ data: { open: false, label: 'Mon–Fri, 10am–6pm IST', reply_target_label: '2 business hours', next_open_label: 'Monday, 10am IST' } });
    getSupportThread.mockResolvedValueOnce({ data: { thread: { id: 't1', status: 'waiting' }, messages: [] } });
    render(<SupportChat />);
    await waitFor(() => expect(screen.getByText(/back Monday, 10am IST/)).toBeInTheDocument());
  });

  it('the typing indicator gives up after 30 seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    getSupportThread.mockResolvedValueOnce({ data: { thread: { id: 't1', status: 'bot' }, messages: [{ id: 'u1', sender: 'user', body: 'hello', created_at: '2026-08-25T10:00:00Z' }] } });
    render(<SupportChat />);
    await waitFor(() => expect(screen.getByRole('status', { name: /tithi is typing/i })).toBeInTheDocument());
    await act(async () => { vi.advanceTimersByTime(31000); });
    expect(screen.queryByRole('status', { name: /tithi is typing/i })).toBeNull();
  });

  it('a recently resolved, unrated topic shows the rating strip', async () => {
    getSupportThread.mockResolvedValueOnce({ data: { thread: { id: 't1', status: 'resolved', rating: null }, messages: [] } });
    render(<SupportChat />);
    await waitFor(() => expect(screen.getByText('How did we do?')).toBeInTheDocument());
  });

  describe('Reopen on resolved topics (audit U6)', () => {
    const resolved = (rating = null) => getSupportThread.mockResolvedValueOnce({ data: { thread: { id: 't1', status: 'resolved', rating }, messages: [] } });

    it('a resolved topic shows a Reopen button beside the CSAT strip', async () => {
      resolved();
      render(<SupportChat />);
      await waitFor(() => expect(screen.getByText('How did we do?')).toBeInTheDocument());
      expect(screen.getByRole('button', { name: /^reopen$/i })).toBeInTheDocument();
    });

    it('Reopen focuses the composer and swaps the banner', async () => {
      resolved(5);
      render(<SupportChat />);
      const btn = await screen.findByRole('button', { name: /^reopen$/i });
      fireEvent.click(btn);
      expect(document.activeElement).toBe(screen.getByLabelText('Message'));
      expect(screen.getByText("Tell us what's still not working — sending reopens this conversation.")).toBeInTheDocument();
      expect(screen.queryByText(/marked resolved/i)).toBeNull();
    });

    it('sending after Reopen posts the message as before', async () => {
      resolved();
      render(<SupportChat />);
      fireEvent.click(await screen.findByRole('button', { name: /^reopen$/i }));
      fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'still broken' } });
      fireEvent.click(screen.getByLabelText('Send'));
      await waitFor(() => expect(sendSupportMessage).toHaveBeenCalledWith('t1', { body: 'still broken' }));
    });

    it('no Reopen button on an open topic', async () => {
      render(<SupportChat />);
      await waitFor(() => expect(screen.getByText('Hi, I am Tithi')).toBeInTheDocument());
      expect(screen.queryByRole('button', { name: /^reopen$/i })).toBeNull();
    });
  });

  describe('message chime + title badge', () => {
    const setVisibility = (v) => Object.defineProperty(document, 'visibilityState', { value: v, configurable: true });
    afterEach(() => { setVisibility('visible'); chimeMock.muted = false; document.title = 'Meeticulous'; });

    it('your own message never chimes', async () => {
      render(<SupportChat />);
      await waitFor(() => expect(screen.getByText('Hi, I am Tithi')).toBeInTheDocument());
      setVisibility('hidden');
      fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'mine' } });
      fireEvent.click(screen.getByLabelText('Send'));
      await waitFor(() => expect(screen.getByText('mine')).toBeInTheDocument());
      expect(chimeMock.playChime).not.toHaveBeenCalled();
    });

    it('mute toggle flips and persists', async () => {
      render(<SupportChat />);
      await waitFor(() => expect(screen.getByText('Hi, I am Tithi')).toBeInTheDocument());
      fireEvent.click(screen.getByRole('button', { name: /mute message sounds/i }));
      expect(chimeMock.muted).toBe(true);
      expect(screen.getByRole('button', { name: /unmute message sounds/i })).toBeInTheDocument();
    });
  });

  it('a poll kick while a poll request is in flight never starts a second polling loop', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { getSupportMessages } = await import('../services/api');
    render(<SupportChat />);
    await waitFor(() => expect(screen.getByText('Hi, I am Tithi')).toBeInTheDocument());
    let release;
    getSupportMessages.mockImplementationOnce(() => new Promise((r) => { release = r; }));
    await act(async () => { await vi.advanceTimersByTimeAsync(10050); }); // first tick — left in flight
    expect(getSupportMessages).toHaveBeenCalledTimes(1);
    fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'still there?' } });
    fireEvent.click(screen.getByLabelText('Send')); // Tithi now due → kicks the poll
    await waitFor(() => expect(screen.getByText('still there?')).toBeInTheDocument());
    const typing = { data: { thread: { id: 't1', status: 'bot' }, messages: [{ id: 'm2', sender: 'user', body: 'still there?', created_at: '2026-08-25T10:01:00Z' }] } };
    getSupportMessages.mockResolvedValue(typing);
    await act(async () => { release(typing); await vi.advanceTimersByTimeAsync(0); });
    const before = getSupportMessages.mock.calls.length;
    await act(async () => { await vi.advanceTimersByTimeAsync(9000); }); // 3 fast ticks for ONE loop
    expect(getSupportMessages.mock.calls.length - before).toBeLessThanOrEqual(3);
    getSupportMessages.mockReset();
    getSupportMessages.mockResolvedValue({ data: { thread: { id: 't1', status: 'bot' }, messages: [] } });
  });
});
