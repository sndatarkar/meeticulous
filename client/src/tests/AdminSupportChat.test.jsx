import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeAll } from 'vitest';
import AdminSupportChat from '../pages/admin/AdminSupportChat';

// Realtime client — no-op channel that chains .on().subscribe().
vi.mock('../services/supabaseClient', () => ({
  getRealtime: vi.fn(() => Promise.resolve({
    channel: () => { const c = { on: () => c, subscribe: () => c }; return c; },
    removeChannel: vi.fn(),
  })),
}));

vi.mock('../services/api', () => ({
  adminSupportQueue: vi.fn(() => Promise.resolve({ data: {
    threads: [{ id: 't1', reference: 'SUP-ABC123', status: 'waiting', participant_type: 'host', admin_unread: 2, last_message_at: '2026-08-25T10:00:00Z', subject: 'Payout is late' }],
  } })),
  adminGetSupportThread: vi.fn(() => Promise.resolve({ data: {
    thread: { id: 't1', reference: 'SUP-ABC123', status: 'waiting', participant_type: 'host' },
    messages: [{ id: 'm1', sender: 'user', sender_name: 'Riya', body: 'My payout is late', created_at: '2026-08-25T10:00:00Z' }],
  } })),
  adminReplySupport: vi.fn((id, { body }) => Promise.resolve({ data: { id: 'm2', sender: 'admin', sender_name: 'Support', body, created_at: '2026-08-25T10:01:00Z' } })),
  adminNoteSupport: vi.fn((id, body) => Promise.resolve({ data: { message: { id: 'n1', sender: 'note', sender_name: 'Support', body, created_at: '2026-08-25T10:02:00Z' } } })),
  adminResolveSupport: vi.fn(() => Promise.resolve({ data: {} })),
  adminAssignSupport: vi.fn(() => Promise.resolve({ data: { thread: {} } })),
  adminSupportAgents: vi.fn(() => Promise.resolve({ data: { agents: [{ id: 'a2', email: 'x@y.z', name: 'Durga' }] } })),
  adminTransferSupport: vi.fn(() => Promise.resolve({ data: { thread: { id: 't1', status: 'assigned', agent_name: 'Durga' } } })),
  adminUnassignSupport: vi.fn(() => Promise.resolve({ data: { thread: { id: 't1', status: 'waiting' } } })),
  adminSupportContext: vi.fn(() => Promise.resolve({ data: { context: { kind: 'guest', profile: {}, bookings: [], host: null } } })),
  adminListEscalations: vi.fn(() => Promise.resolve({ data: { escalations: [] } })),
}));
vi.mock('react-hot-toast', () => ({ default: { error: vi.fn(), success: vi.fn() } }));

import { adminSupportQueue, adminReplySupport, adminNoteSupport, adminResolveSupport, adminTransferSupport, adminUnassignSupport } from '../services/api';

beforeAll(() => { window.HTMLElement.prototype.scrollIntoView = vi.fn(); });

const openThread = async () => {
  render(<AdminSupportChat />);
  await waitFor(() => expect(screen.getByText('Payout is late')).toBeInTheDocument());
  fireEvent.click(screen.getByText('Payout is late')); // the queue card is one clickable button
  await waitFor(() => expect(screen.getByText('My payout is late')).toBeInTheDocument());
};

// A waiting thread shows no composer — the agent must claim it first, which flips
// the dock into the reply composer.
const claimThread = async () => {
  await openThread();
  fireEvent.click(screen.getByRole('button', { name: /assign to me/i }));
  await waitFor(() => expect(screen.getByLabelText('Reply')).toBeInTheDocument());
};

describe('AdminSupportChat', () => {
  it('lists queued threads with reference and unread badge', async () => {
    render(<AdminSupportChat />);
    await waitFor(() => expect(screen.getByText('SUP-ABC123')).toBeInTheDocument());
    expect(screen.getByText('2 new')).toBeInTheDocument();
  });

  it('opens a thread and shows its transcript', async () => {
    await openThread();
    expect(screen.getByText('Riya')).toBeInTheDocument();
  });

  it('shows the assign CTA (not a composer) while a thread is unassigned', async () => {
    await openThread();
    expect(screen.getByText(/take ownership of this conversation/i)).toBeInTheDocument();
    expect(screen.queryByLabelText('Reply')).not.toBeInTheDocument();
  });

  it('replies to the thread and appends the admin message', async () => {
    await claimThread();
    fireEvent.change(screen.getByLabelText('Reply'), { target: { value: 'On it — checking now' } });
    fireEvent.click(screen.getByRole('button', { name: /^send/i }));
    await waitFor(() => expect(adminReplySupport).toHaveBeenCalledWith('t1', { body: 'On it — checking now' }));
    await waitFor(() => expect(screen.getByText('On it — checking now')).toBeInTheDocument());
  });

  it('note mode posts via adminNoteSupport and renders "Internal note"', async () => {
    await claimThread();
    adminReplySupport.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Internal note' })); // composer toggle
    expect(screen.queryByRole('button', { name: 'Thanks' })).not.toBeInTheDocument(); // chips hidden
    fireEvent.change(screen.getByLabelText('Internal note'), { target: { value: 'Host is a repeat caller' } });
    fireEvent.click(screen.getByRole('button', { name: /add note/i }));
    await waitFor(() => expect(adminNoteSupport).toHaveBeenCalledWith('t1', 'Host is a repeat caller'));
    expect(adminReplySupport).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByText('Host is a repeat caller')).toBeInTheDocument());
    expect(screen.getByText(/^Internal note · Support/)).toBeInTheDocument();
  });

  it('transfer select calls adminTransferSupport', async () => {
    await claimThread();
    await waitFor(() => expect(screen.getByRole('option', { name: 'Durga' })).toBeInTheDocument());
    fireEvent.change(screen.getByLabelText('Transfer'), { target: { value: 'a2' } });
    await waitFor(() => expect(adminTransferSupport).toHaveBeenCalledWith('t1', 'a2'));
  });

  it('unassign button calls adminUnassignSupport', async () => {
    await claimThread();
    fireEvent.click(screen.getByRole('button', { name: 'Unassign' }));
    await waitFor(() => expect(adminUnassignSupport).toHaveBeenCalledWith('t1'));
  });

  it('reply mode still sends a reply', async () => {
    await claimThread();
    adminNoteSupport.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Internal note' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reply' })); // back to reply mode
    fireEvent.change(screen.getByLabelText('Reply'), { target: { value: 'Sent to the host' } });
    fireEvent.click(screen.getByRole('button', { name: /^send/i }));
    await waitFor(() => expect(adminReplySupport).toHaveBeenCalledWith('t1', { body: 'Sent to the host' }));
    expect(adminNoteSupport).not.toHaveBeenCalled();
  });

  // Audit M11: the AI brief, once written, replaces the raw intake line.
  it('shows the AI brief card when the thread has one, the intake line otherwise', async () => {
    const api = await import('../services/api');
    api.adminGetSupportThread.mockImplementationOnce(() => Promise.resolve({ data: {
      thread: { id: 't1', reference: 'SUP-ABC123', status: 'assigned', participant_type: 'host', ai_summary: 'payout late',
        ai_brief: ['Issue: payout late', 'Tithi tried: explained T+2', 'Account: KYC approved', 'They want: payout released'].join(String.fromCharCode(10)) },
      messages: [{ id: 'm1', sender: 'user', sender_name: 'Riya', body: 'My payout is late', created_at: '2026-08-25T10:00:00Z' }],
    } }));
    await openThread();
    const card = await screen.findByLabelText('AI brief');
    expect(card.textContent).toContain('Tithi tried: explained T+2');
    expect(screen.queryByText('payout late', { exact: true })).not.toBeInTheDocument();
  });

  it('falls back to the intake line when there is no brief', async () => {
    const api = await import('../services/api');
    api.adminGetSupportThread.mockImplementationOnce(() => Promise.resolve({ data: {
      thread: { id: 't1', reference: 'SUP-ABC123', status: 'waiting', participant_type: 'host', ai_summary: 'payout late' },
      messages: [{ id: 'm1', sender: 'user', sender_name: 'Riya', body: 'My payout is late', created_at: '2026-08-25T10:00:00Z' }],
    } }));
    await openThread();
    await screen.findByText('payout late');
    expect(screen.queryByLabelText('AI brief')).not.toBeInTheDocument();
  });

  // Audit M8: a misclick must never send a canned line mid-issue — chips insert.
  it('a quick reply inserts into the composer and does not send', async () => {
    await claimThread();
    adminReplySupport.mockClear();
    fireEvent.click(screen.getByRole('button', { name: 'Thanks' }));
    const box = screen.getByLabelText('Reply');
    expect(box.value).toMatch(/^Thank you so much/);
    expect(document.activeElement).toBe(box);
    expect(adminReplySupport).not.toHaveBeenCalled();
  });

  it('a quick reply appends after a draft with one space', async () => {
    await claimThread();
    adminReplySupport.mockClear();
    fireEvent.change(screen.getByLabelText('Reply'), { target: { value: 'Got your payout query.  ' } });
    fireEvent.click(screen.getByRole('button', { name: 'Looking into it' }));
    expect(screen.getByLabelText('Reply').value).toMatch(/^Got your payout query\. I'm looking into this/);
    expect(adminReplySupport).not.toHaveBeenCalled();
  });

  it('requires a reason before the thread can be resolved', async () => {
    await claimThread();
    fireEvent.click(screen.getByRole('button', { name: /^resolve$/i })); // opens the reason picker
    const confirm = screen.getByRole('button', { name: /resolve ticket/i });
    expect(confirm).toBeDisabled();
    fireEvent.click(screen.getByLabelText('Resolution reason'));
    fireEvent.click(screen.getByRole('option', { name: /Payout \/ earnings/ }));
    expect(confirm).toBeEnabled();
    fireEvent.click(confirm);
    await waitFor(() => expect(adminResolveSupport).toHaveBeenCalledWith('t1', { reason_code: 'host_payout' }));
  });

  it('does not carry a picked reason over to the next opened thread', async () => {
    await claimThread();
    fireEvent.click(screen.getByRole('button', { name: /^resolve$/i }));
    fireEvent.click(screen.getByLabelText('Resolution reason'));
    fireEvent.click(screen.getByRole('option', { name: /Payout \/ earnings/ }));
    fireEvent.click(screen.getByRole('button', { name: /back to queue/i }));
    await waitFor(() => expect(screen.getByText('Payout is late')).toBeInTheDocument());
    fireEvent.click(screen.getByText('Payout is late'));
    await waitFor(() => expect(screen.getByText('My payout is late')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: /assign to me/i }));
    await waitFor(() => expect(screen.getByLabelText('Reply')).toBeInTheDocument());
    expect(screen.queryByLabelText('Resolution reason')).not.toBeInTheDocument(); // reason picker closed (Transfer select is also a combobox)
  });

  it('host spoke last: the 409 asks the agent to confirm, then resolves with force', async () => {
    adminResolveSupport.mockRejectedValueOnce({ response: { status: 409, data: { code: 'HOST_SPOKE_LAST', message: 'The host spoke last. Resolve anyway?' } } });
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    await claimThread();
    fireEvent.click(screen.getByRole('button', { name: /^resolve$/i }));
    fireEvent.click(screen.getByLabelText('Resolution reason'));
    fireEvent.click(screen.getByRole('option', { name: /Payout \/ earnings/ }));
    fireEvent.click(screen.getByRole('button', { name: /resolve ticket/i }));
    await waitFor(() => expect(adminResolveSupport).toHaveBeenLastCalledWith('t1', { reason_code: 'host_payout', force: true }));
    expect(confirmSpy).toHaveBeenCalledWith('The host spoke last. Resolve anyway?');
    confirmSpy.mockRestore();
  });

  it('host spoke last: declining the confirm leaves the thread open', async () => {
    adminResolveSupport.mockClear();
    adminResolveSupport.mockRejectedValueOnce({ response: { status: 409, data: { code: 'HOST_SPOKE_LAST' } } });
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    await claimThread();
    fireEvent.click(screen.getByRole('button', { name: /^resolve$/i }));
    fireEvent.click(screen.getByLabelText('Resolution reason'));
    fireEvent.click(screen.getByRole('option', { name: /Payout \/ earnings/ }));
    fireEvent.click(screen.getByRole('button', { name: /resolve ticket/i }));
    await waitFor(() => expect(confirmSpy).toHaveBeenCalled());
    expect(adminResolveSupport).toHaveBeenCalledTimes(1);
    confirmSpy.mockRestore();
  });
});

describe('AdminSupportChat resolved search', () => {
  it('Resolved tab + search calls the queue with filter=resolved&q=', async () => {
    render(<AdminSupportChat />);
    await waitFor(() => expect(screen.getByText('SUP-ABC123')).toBeInTheDocument());
    fireEvent.click(screen.getByRole('button', { name: 'Resolved' }));
    await waitFor(() => expect(adminSupportQueue).toHaveBeenCalledWith('resolved', '', 0));
    fireEvent.change(screen.getByLabelText('Search resolved chats'), { target: { value: 'riya' } });
    await waitFor(() => expect(adminSupportQueue).toHaveBeenCalledWith('resolved', 'riya', 0));
  });
  it('drops a stale queue response that lands after a newer search', async () => {
    render(<AdminSupportChat />);
    await waitFor(() => expect(screen.getByText('SUP-ABC123')).toBeInTheDocument());
    const pending = {};
    adminSupportQueue.mockImplementation((f, q) => new Promise((res) => { pending[q] = res; }));
    fireEvent.click(screen.getByRole('button', { name: 'Resolved' }));
    await waitFor(() => expect(pending['']).toBeDefined());
    fireEvent.change(screen.getByLabelText('Search resolved chats'), { target: { value: 'riya' } });
    await waitFor(() => expect(pending.riya).toBeDefined());
    const row = (id, subject) => ({ data: { threads: [{ id, reference: id, status: 'resolved', participant_type: 'host', subject }] } });
    pending.riya(row('NEW1', 'Newer match'));
    await waitFor(() => expect(screen.getByText('Newer match')).toBeInTheDocument());
    pending[''](row('OLD1', 'Older rows'));
    await new Promise((r) => setTimeout(r, 20));
    expect(screen.queryByText('Older rows')).not.toBeInTheDocument();
    expect(screen.getByText('Newer match')).toBeInTheDocument();
  });
});
