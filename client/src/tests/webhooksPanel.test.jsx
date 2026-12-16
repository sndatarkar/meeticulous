// Settings → Integrations → Webhooks: what a host can see and do.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import toast from 'react-hot-toast'; // mocked in setup.js
import { RefreshProvider, useRefreshRunner } from '../components/dashboard/ui/refreshContext';

const api = vi.hoisted(() => ({
  getHostWebhooks: vi.fn(), createHostWebhook: vi.fn(), updateHostWebhook: vi.fn(),
  deleteHostWebhook: vi.fn(), rotateHostWebhookSecret: vi.fn(), testHostWebhook: vi.fn(),
  getGoogleAuthUrl: vi.fn(),
}));
const flagState = vi.hoisted(() => ({ flags: {} }));
vi.mock('../services/api', () => api);
vi.mock('../hooks/useFeatureFlags', () => ({ default: () => ({ flags: flagState.flags, on: () => true }) }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: {} }) }));
vi.mock('../pages/settings/SettingsShell', () => ({ default: ({ children }) => <div>{children}</div> }));

import IntegrationsPane from '../pages/settings/IntegrationsPane';
import { deliveryLabel, eventLabel, testResultText } from '../pages/settings/webhooksModel';

const ALL = ['booking.confirmed', 'booking.rescheduled', 'booking.cancelled'];
const hook = (over = {}) => ({ id: 'w1', url: 'https://hook.make.com/abc123', events: ALL, status: 'active', ...over });
const reply = (over = {}) => ({ data: { limit: 3, webhooks: [], deliveries: [], ...over } });
const show = () => render(<MemoryRouter><IntegrationsPane /></MemoryRouter>);
// The shell's pull-to-refresh, as a button.
const Pull = () => { const { run } = useRefreshRunner(); return <button type="button" onClick={run}>Pull</button>; };
const showWithPull = () => render(<MemoryRouter><RefreshProvider><Pull /><IntegrationsPane /></RefreshProvider></MemoryRouter>);
const later = () => { let resolve; let reject; const promise = new Promise((a, b) => { resolve = a; reject = b; }); return { promise, resolve, reject }; };
const row = (host) => within(screen.getByRole('heading', { name: new RegExp(host) }).closest('li'));
const click = (el) => userEvent.click(el);
// The setup file wires only a few jest-dom matchers, so read aria-describedby by hand.
const described = (el) => (el.getAttribute('aria-describedby') || '').split(' ').map((i) => document.getElementById(i)?.textContent).join(' ');
const httpError = (status, message) => Object.assign(new Error('x'), { response: { status, data: { message } } });

beforeEach(() => {
  flagState.flags = { host_webhooks: true };
  Object.values(api).forEach((f) => f.mockReset());
  toast.success.mockClear();
  toast.error.mockClear();
  api.getHostWebhooks.mockResolvedValue(reply());
});
afterEach(cleanup);

describe('webhooksModel', () => {
  it('names a delivery state', () => {
    expect(deliveryLabel({ status: 'pending', attempts: 0 })).toBe('Sending');
    expect(deliveryLabel({ status: 'pending', attempts: 1 })).toBe('Retrying');
    expect(deliveryLabel({ status: 'delivered', attempts: 1 })).toBe('Delivered');
    expect(deliveryLabel({ status: 'failed', attempts: 6 })).toBe('Failed');
  });

  it('names an event', () => {
    expect(ALL.map(eventLabel)).toEqual(['Booked', 'Rescheduled', 'Cancelled']);
  });

  it.each([
    [{ ok: true, status_code: 200, error: null }, 'Test sent. Check your tool for a booking from Test Guest.'],
    [{ ok: false, error: 'timeout' }, 'It took too long to answer.'],
    [{ ok: false, error: 'blocked_address' }, "We can't send to this address."],
    [{ ok: false, error: 'redirect' }, 'This link sends us somewhere else. Use the final link.'],
    [{ ok: false, error: 'http_error', status_code: 410 }, 'It answered with an error (status 410).'],
    [{ ok: false, error: 'network' }, "We couldn't reach this address."],
    [{ ok: false, error: 'secret_unavailable' }, 'Something went wrong on our side. Please contact support.'],
    [{ ok: false, error: 'something_new' }, 'Something went wrong on our side. Please contact support.'],
  ])('explains a test result in plain words: %o', (result, text) => {
    expect(testResultText(result)).toBe(text);
  });
});

describe('Webhooks card: who sees it', () => {
  it.each([[{}], [{ host_webhooks: false }]])('stays hidden and asks nothing with flags %o', (flags) => {
    flagState.flags = flags;
    show();
    expect(screen.queryByText('Webhooks')).toBeNull();
    expect(api.getHostWebhooks).not.toHaveBeenCalled();
  });

  it('does not list Zapier as coming later, whatever the flag says', () => {
    flagState.flags = {};
    show();
    expect(screen.queryByText('Zapier')).toBeNull(); // the card's own subtitle (flag on) is a longer sentence
    expect(screen.getByText('Zoom')).toBeTruthy();
  });

  it('offers an upgrade, and no URL field, when the plan has none', async () => {
    api.getHostWebhooks.mockResolvedValue(reply({ limit: 0 }));
    show();
    expect(await screen.findByRole('link', { name: /upgrade/i })).toHaveAttribute('href', '/dashboard/upgrade');
    expect(screen.queryByLabelText('Webhook URL')).toBeNull();
  });

  it('lets a downgraded host delete saved webhooks and nothing else', async () => {
    api.getHostWebhooks.mockResolvedValue(reply({ limit: 0, webhooks: [hook()] }));
    show();
    expect(await screen.findByRole('button', { name: 'Delete' })).toBeEnabled();
    for (const name of ['Send test', 'Edit', 'Resume', 'Add another']) expect(screen.queryByRole('button', { name })).toBeNull();
  });

  it('can try again after the list fails to load', async () => {
    api.getHostWebhooks.mockRejectedValueOnce(httpError(500));
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByLabelText('Webhook URL')).toBeInTheDocument();
  });
});

describe('Webhooks card: adding one', () => {
  it('saves the typed URL and ticked events once, then shows the secret until dismissed', async () => {
    let finish;
    api.createHostWebhook.mockReturnValue(new Promise((r) => { finish = r; }));
    show();
    await userEvent.type(await screen.findByLabelText('Webhook URL'), 'https://hook.make.com/new');
    await userEvent.click(screen.getByLabelText('Rescheduled')); // all three start ticked
    await userEvent.dblClick(screen.getByRole('button', { name: 'Save' }));
    expect(screen.getByRole('button', { name: 'Saving…' })).toBeDisabled();
    expect(api.createHostWebhook).toHaveBeenCalledTimes(1);
    expect(api.createHostWebhook).toHaveBeenCalledWith({ url: 'https://hook.make.com/new', events: ['booking.confirmed', 'booking.cancelled'] });

    finish({ data: { webhook: hook({ url: 'https://hook.make.com/new' }), secret: 'whsec_once' } });
    expect(await screen.findByText('whsec_once')).toBeInTheDocument();
    expect(screen.getByText(/Copy this now\. We will not show it again\./)).toBeInTheDocument();
    expect(screen.queryByLabelText('Webhook URL')).toBeNull();
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain('whsec_once');

    const user = userEvent.setup(); // gives the page a clipboard
    await user.click(screen.getByRole('button', { name: 'Copy' }));
    expect(await navigator.clipboard.readText()).toBe('whsec_once');
    await user.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.queryByText('whsec_once')).toBeNull();
  });

  it('explains a missing URL or event beside the field and sends nothing', async () => {
    show();
    const url = await screen.findByLabelText('Webhook URL');
    for (const l of ['Booked', 'Rescheduled', 'Cancelled']) await userEvent.click(screen.getByLabelText(l));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(described(url)).toMatch(/Paste the link from your tool/);
    expect(document.activeElement).toBe(url);
    expect(described(screen.getByRole('group', { name: /Send a booking/ }))).toBe('Choose at least one.');
    expect(api.createHostWebhook).not.toHaveBeenCalled();
  });

  it("shows the server's reason beside the URL and keeps what was typed", async () => {
    api.createHostWebhook.mockRejectedValue(httpError(400, 'Use a link that starts with https://'));
    show();
    const url = await screen.findByLabelText('Webhook URL');
    await userEvent.type(url, 'http://x.com');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(described(url)).toMatch(/Use a link that starts with https/));
    expect(url.value).toBe('http://x.com');
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  });

  it.each([
    ['below the limit', 3, 1, true], ['at the limit', 1, 1, false], ['with no limit', -1, 4, true],
  ])('"Add another" %s', async (_, limit, n, shown) => {
    api.getHostWebhooks.mockResolvedValue(reply({ limit, webhooks: Array.from({ length: n }, (_x, i) => hook({ id: `w${i}` })) }));
    show();
    await screen.findAllByRole('button', { name: 'Edit' });
    expect(!!screen.queryByRole('button', { name: 'Add another' })).toBe(shown);
    expect(screen.queryByLabelText('Webhook URL')).toBeNull();
  });
});

describe('Webhooks card: a saved one', () => {
  it('resumes a paused webhook', async () => {
    api.getHostWebhooks.mockResolvedValue(reply({ webhooks: [hook({ status: 'paused' })] }));
    api.updateHostWebhook.mockResolvedValue({ data: { webhook: hook() } });
    show();
    expect(await screen.findByText('Paused after 3 days of failed sends. Fix the address, then resume.')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Resume' }));
    expect(api.updateHostWebhook).toHaveBeenCalledWith('w1', { status: 'active' });
    expect(await screen.findByText('Active')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Resume' })).toBeNull();
  });

  it('says in plain words why a test failed', async () => {
    api.getHostWebhooks.mockResolvedValue(reply({ webhooks: [hook()] }));
    api.testHostWebhook.mockResolvedValue({ data: { ok: false, status_code: 404, error: 'http_error' } });
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'Send test' }));
    const text = await screen.findByText('It answered with an error (status 404).');
    expect(text.closest('[aria-live="polite"]')).not.toBeNull();
  });

  it('edits the URL and events, then returns focus to Edit', async () => {
    api.getHostWebhooks.mockResolvedValue(reply({ webhooks: [hook()] }));
    api.updateHostWebhook.mockResolvedValue({ data: { webhook: hook({ url: 'https://connect.pabbly.com/z' }) } });
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    const url = screen.getByLabelText('Webhook URL');
    expect(document.activeElement).toBe(url);
    await userEvent.clear(url);
    await userEvent.type(url, 'https://connect.pabbly.com/z');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(api.updateHostWebhook).toHaveBeenCalledWith('w1', { url: 'https://connect.pabbly.com/z', events: ALL });
    expect(await screen.findByText('connect.pabbly.com')).toBeInTheDocument();
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Edit' }));
  });

  it('asks before making a new signing secret, then shows it once', async () => {
    api.getHostWebhooks.mockResolvedValue(reply({ webhooks: [hook()] }));
    api.rotateHostWebhookSecret.mockResolvedValue({ data: { secret: 'whsec_two' } });
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    await userEvent.click(screen.getByRole('button', { name: 'New signing secret' }));
    expect(api.rotateHostWebhookSecret).not.toHaveBeenCalled();
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Make a new one' }));
    expect(await screen.findByText('whsec_two')).toBeInTheDocument();
  });

  it('hides the URL path, the URL field and the secret from session recordings', async () => {
    api.getHostWebhooks.mockResolvedValue(reply({ webhooks: [hook()] }));
    api.rotateHostWebhookSecret.mockResolvedValue({ data: { secret: 'whsec_two' } });
    show();
    const path = await screen.findByText('/abc123');
    expect(document.querySelector('[title*="abc123"]')).toBeNull(); // a tooltip would carry the whole URL
    await userEvent.click(screen.getByRole('button', { name: 'Edit' }));
    const field = screen.getByLabelText('Webhook URL');
    await userEvent.click(screen.getByRole('button', { name: 'New signing secret' }));
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Make a new one' }));
    const secret = await screen.findByText('whsec_two');
    for (const el of [path, field, secret]) expect(el.getAttribute('data-clarity-mask')).toBe('true');
    for (const el of [path, secret]) expect(el.hasAttribute('data-ph-mask')).toBe(true); // PostHog masks every input by itself
  });

  it('keeps the webhook, says why and returns to Delete when deleting fails', async () => {
    api.getHostWebhooks.mockResolvedValue(reply({ webhooks: [hook()] }));
    api.deleteHostWebhook.mockRejectedValue(httpError(500));
    show();
    const del = await screen.findByRole('button', { name: 'Delete' });
    await userEvent.click(del);
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    expect(await screen.findByText('We could not delete this. Please try again.')).toBeInTheDocument();
    expect(document.activeElement).toBe(del);
  });

  it('deletes only after a yes, then moves focus to the card title', async () => {
    api.getHostWebhooks.mockResolvedValueOnce(reply({ webhooks: [hook()] }));
    api.deleteHostWebhook.mockResolvedValue({ status: 204 });
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'Delete' }));
    expect(api.deleteHostWebhook).not.toHaveBeenCalled();
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    expect(api.deleteHostWebhook).toHaveBeenCalledWith('w1');
    await waitFor(() => expect(screen.queryByText('hook.make.com')).toBeNull());
    expect(document.activeElement).toBe(screen.getByRole('heading', { name: 'Webhooks' }));
  });
});

describe('Webhooks card: recent deliveries', () => {
  const sent = (i, over = {}) => ({ id: `d${i}`, event: 'booking.confirmed', guest_name: `Guest ${i}`, status: 'delivered', attempts: 1, created_at: new Date().toISOString(), ...over });

  it('shows five, then all, and falls back to "Guest"', async () => {
    api.getHostWebhooks.mockResolvedValue(reply({ webhooks: [hook()], deliveries: [sent(1, { guest_name: null, status: 'pending' }), ...[2, 3, 4, 5, 6, 7].map((i) => sent(i))] }));
    show();
    const list = await screen.findByRole('list', { name: 'Recent' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(5);
    expect(within(list).getByText('Guest')).toBeInTheDocument();
    expect(within(list).getByText('Retrying')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Show all' }));
    expect(within(list).getAllByRole('listitem')).toHaveLength(7);
  });

  it('is hidden when nothing was sent yet', async () => {
    api.getHostWebhooks.mockResolvedValue(reply({ webhooks: [hook()] }));
    show();
    await screen.findByRole('button', { name: 'Edit' });
    expect(screen.queryByText('Recent')).toBeNull();
  });
});

describe('Webhooks card: overlapping work', () => {
  const A = hook({ id: 'a', url: 'https://a.example.com/1' });
  const B = hook({ id: 'b', url: 'https://b.example.com/2' });
  const typeNew = async () => {
    await userEvent.type(screen.getByLabelText('Webhook URL'), 'https://b.example.com/2');
    await click(screen.getByRole('button', { name: 'Save' }));
  };

  it('keeps every new secret until its own Done', async () => {
    api.createHostWebhook.mockResolvedValueOnce({ data: { webhook: A, secret: 'whsec_a' } }).mockResolvedValueOnce({ data: { webhook: B, secret: 'whsec_b' } });
    show();
    await screen.findByLabelText('Webhook URL');
    await typeNew();
    await screen.findByText('whsec_a');
    await click(screen.getByRole('button', { name: 'Add another' }));
    await typeNew();
    expect(await screen.findByText('whsec_b')).toBeInTheDocument();
    expect(screen.getByText('whsec_a')).toBeInTheDocument();
    await click(row('b.example.com').getByRole('button', { name: 'Done' }));
    expect(screen.queryByText('whsec_b')).toBeNull();
    expect(screen.getByText('whsec_a')).toBeInTheDocument();
  });

  it('ignores a read that started before a save and lands after it', async () => {
    const old = later();
    const fresh = later();
    api.getHostWebhooks.mockResolvedValueOnce(reply({ webhooks: [A] })).mockReturnValueOnce(old.promise).mockReturnValueOnce(fresh.promise);
    api.createHostWebhook.mockResolvedValue({ data: { webhook: B, secret: 'whsec_b' } });
    showWithPull();
    await click(await screen.findByRole('button', { name: 'Add another' }));
    await click(screen.getByRole('button', { name: 'Pull' }));
    await typeNew();
    await screen.findByText('whsec_b');
    old.resolve(reply({ webhooks: [A] }));
    await waitFor(() => expect(api.getHostWebhooks).toHaveBeenCalledTimes(3)); // asks again instead
    expect(screen.getByText('whsec_b')).toBeInTheDocument();
    fresh.resolve(reply({ webhooks: [A, B] }));
    await waitFor(() => expect(screen.getAllByRole('button', { name: 'Edit' })).toHaveLength(2));
    expect(screen.getByText('whsec_b')).toBeInTheDocument();
  });

  it('shows a new webhook once when a read already brought it', async () => {
    const saving = later();
    api.getHostWebhooks.mockResolvedValueOnce(reply({ webhooks: [A] })).mockResolvedValueOnce(reply({ webhooks: [A, B] }));
    api.createHostWebhook.mockReturnValue(saving.promise);
    showWithPull();
    await click(await screen.findByRole('button', { name: 'Add another' }));
    await typeNew();
    await click(screen.getByRole('button', { name: 'Pull' }));
    await screen.findByText('b.example.com');
    saving.resolve({ data: { webhook: B, secret: 'whsec_b' } });
    await screen.findByText('whsec_b');
    expect(screen.getAllByText('b.example.com')).toHaveLength(1);
  });

  it('reloads Recent after a delete, without a loading flash', async () => {
    const again = later();
    const sentTo = (id, guest_name) => ({ id, event: 'booking.confirmed', guest_name, status: 'pending', attempts: 1, created_at: new Date().toISOString() });
    api.getHostWebhooks.mockResolvedValueOnce(reply({ webhooks: [A, B], deliveries: [sentTo('1', 'Guest of A'), sentTo('2', 'Guest of B')] })).mockReturnValueOnce(again.promise);
    api.deleteHostWebhook.mockResolvedValue({ status: 204 });
    show();
    await screen.findByText('Guest of A');
    await click(row('a.example.com').getByRole('button', { name: 'Delete' }));
    await click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(api.getHostWebhooks).toHaveBeenCalledTimes(2));
    expect(screen.queryByText('Loading your webhooks')).toBeNull();
    expect(screen.queryByText('a.example.com')).toBeNull();
    again.resolve(reply({ webhooks: [B], deliveries: [sentTo('2', 'Guest of B')] }));
    await waitFor(() => expect(screen.queryByText('Guest of A')).toBeNull());
    expect(screen.getByText('Guest of B')).toBeInTheDocument();
  });

  it.each(['resume', 'save', 'failed save', 'new secret', 'delete'])('a finished %s leaves the cursor in another form', async (what) => {
    const slow = later();
    api.getHostWebhooks.mockResolvedValue(reply({ webhooks: [{ ...A, status: 'paused' }, B] }));
    for (const f of [api.updateHostWebhook, api.rotateHostWebhookSecret, api.deleteHostWebhook]) f.mockReturnValue(slow.promise);
    show();
    await screen.findByText('a.example.com');
    const a = row('a.example.com');
    if (what === 'resume') await click(a.getByRole('button', { name: 'Resume' }));
    else if (what === 'delete') {
      await click(a.getByRole('button', { name: 'Delete' }));
      await click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));
    } else {
      await click(a.getByRole('button', { name: 'Edit' }));
      if (what === 'new secret') {
        await click(a.getByRole('button', { name: 'New signing secret' }));
        await click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Make a new one' }));
      } else await click(a.getByRole('button', { name: 'Save' }));
    }
    await click(row('b.example.com').getByRole('button', { name: 'Edit' }));
    const typing = row('b.example.com').getByLabelText('Webhook URL');
    await click(typing);
    if (what === 'failed save') slow.reject(httpError(400, 'Use a link that starts with https://'));
    else slow.resolve({ data: { webhook: A, secret: 'whsec_a' } });
    if (what === 'resume') await screen.findByText(/^Resumed/);
    if (what === 'save') await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Webhook saved'));
    if (what === 'failed save') await screen.findByText('Use a link that starts with https://');
    if (what === 'new secret') await screen.findByText('whsec_a');
    if (what === 'delete') await waitFor(() => expect(api.getHostWebhooks).toHaveBeenCalledTimes(2));
    expect(document.activeElement).toBe(typing);
  });

  it.each([
    ['Send test', 'testHostWebhook'], ['Resume', 'updateHostWebhook'], ['Save', 'updateHostWebhook'], ['New signing secret', 'rotateHostWebhookSecret'],
  ])('%s says a webhook deleted elsewhere is gone, and drops it', async (button, call) => {
    api.getHostWebhooks.mockResolvedValueOnce(reply({ webhooks: [{ ...A, status: 'paused' }, B] })).mockResolvedValue(reply({ webhooks: [B] }));
    api[call].mockRejectedValue(httpError(404, 'Not found'));
    show();
    await screen.findByText('a.example.com');
    const a = row('a.example.com');
    if (button === 'Save' || button === 'New signing secret') await click(a.getByRole('button', { name: 'Edit' }));
    await click(a.getByRole('button', { name: button }));
    if (button === 'New signing secret') await click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Make a new one' }));
    await waitFor(() => expect(screen.queryByText('a.example.com')).toBeNull());
    expect(toast.error).toHaveBeenCalledWith('This webhook was already deleted.');
    expect(screen.queryByText('Not found')).toBeNull();
    expect(api.getHostWebhooks).toHaveBeenCalledTimes(2);
  });

  it('keeps the list and says so when a refresh fails', async () => {
    api.getHostWebhooks.mockResolvedValueOnce(reply({ webhooks: [A] })).mockRejectedValue(httpError(500));
    showWithPull();
    await screen.findByText('a.example.com');
    await click(screen.getByRole('button', { name: 'Pull' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('We could not refresh your webhooks.'));
    expect(screen.getByText('a.example.com')).toBeInTheDocument();
  });
});

describe('Webhooks card: requests that fail', () => {
  it('shows a 403 from Save under the buttons', async () => {
    api.createHostWebhook.mockRejectedValue(httpError(403, 'You can have up to 3 webhooks on your plan.'));
    show();
    await userEvent.type(await screen.findByLabelText('Webhook URL'), 'https://x.com');
    await click(screen.getByRole('button', { name: 'Save' }));
    expect((await screen.findByRole('alert')).textContent).toBe('You can have up to 3 webhooks on your plan.');
    expect(screen.getByRole('button', { name: 'Save' })).toBeEnabled();
  });

  it('says when copying the secret failed, and keeps it on screen', async () => {
    api.createHostWebhook.mockResolvedValue({ data: { webhook: hook(), secret: 'whsec_once' } });
    show();
    await userEvent.type(await screen.findByLabelText('Webhook URL'), 'https://x.com');
    await click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText('whsec_once');
    const user = userEvent.setup();
    const copy = vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
    await user.click(screen.getByRole('button', { name: 'Copy' }));
    await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Could not copy. Select the text and copy it.'));
    copy.mockRestore();
    expect(screen.getByText('whsec_once')).toBeInTheDocument();
  });

  it.each([
    ['Send test', 'testHostWebhook', 'We could not send the test. Please try again.'],
    ['Resume', 'updateHostWebhook', 'We could not resume this. Please try again.'],
  ])('%s says why beside the webhook and can be tried again', async (button, call, text) => {
    api.getHostWebhooks.mockResolvedValue(reply({ webhooks: [hook({ status: 'paused' })] }));
    api[call].mockRejectedValue(httpError(500));
    show();
    await click(await screen.findByRole('button', { name: button }));
    expect(await screen.findByText(text)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: button })).toBeEnabled();
  });
});
