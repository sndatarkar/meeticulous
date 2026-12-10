import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, test, vi, beforeEach } from 'vitest';

let flags = {};
vi.mock('../../../context/FeatureContext', () => ({ useFeatures: () => ({ flags }) }));

const pushMock = vi.hoisted(() => ({
  isIos: vi.fn(() => false),
  isStandalone: vi.fn(() => false),
  pushSupported: vi.fn(() => true),
  currentSubscription: vi.fn(() => Promise.resolve(null)),
  enablePush: vi.fn(),
  disablePush: vi.fn(),
  getMarketingOptIn: vi.fn(() => Promise.resolve(false)),
  setMarketingOptIn: vi.fn(() => Promise.resolve(true)),
}));
vi.mock('../../../utils/push', () => pushMock);

import EnablePushCard from '../EnablePushCard';

beforeEach(() => {
  flags = { web_push: true };
  pushMock.isIos.mockReturnValue(false);
  pushMock.isStandalone.mockReturnValue(false);
  pushMock.pushSupported.mockReturnValue(true);
  globalThis.Notification = { permission: 'default' };
});

describe('EnablePushCard', () => {
  test('flag off (or missing) renders nothing — FeatureContext fails open, this must not', () => {
    flags = {};
    const { container } = render(<EnablePushCard />);
    expect(container).toBeEmptyDOMElement();
  });

  test('iPhone Safari tab gets the Add to Home Screen guide, not a button', () => {
    pushMock.isIos.mockReturnValue(true);
    render(<EnablePushCard />);
    expect(screen.getByText(/Add to Home Screen/)).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });

  test('supported browser shows Turn on', () => {
    render(<EnablePushCard />);
    expect(screen.getByRole('button', { name: 'Turn on' })).toBeInTheDocument();
  });

  test('unsupported browser renders nothing', () => {
    pushMock.pushSupported.mockReturnValue(false);
    const { container } = render(<EnablePushCard />);
    expect(container).toBeEmptyDOMElement();
  });

  test('offers switch: hidden while marketing_push is off, shown + saved when on', async () => {
    globalThis.Notification = { permission: 'granted' };
    pushMock.currentSubscription.mockResolvedValue({});
    const { unmount } = render(<EnablePushCard />);
    await screen.findByText('Booking alerts are on');
    expect(screen.queryByText(/Offers & tips/)).toBeNull();
    unmount();

    flags = { web_push: true, marketing_push: true };
    render(<EnablePushCard />);
    const box = await screen.findByRole('checkbox', { name: /Offers & tips/ });
    expect(box.checked).toBe(false);
    fireEvent.click(box);
    await waitFor(() => expect(pushMock.setMarketingOptIn).toHaveBeenCalledWith(true));
    pushMock.currentSubscription.mockResolvedValue(null);
  });

  test('blocked permission explains how to unblock', async () => {
    globalThis.Notification = { permission: 'denied' };
    render(<EnablePushCard />);
    expect(await screen.findByText(/Alerts are blocked/)).toBeInTheDocument();
  });
});
