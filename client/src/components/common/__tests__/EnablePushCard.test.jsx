import { render, screen } from '@testing-library/react';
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

  test('blocked permission explains how to unblock', async () => {
    globalThis.Notification = { permission: 'denied' };
    render(<EnablePushCard />);
    expect(await screen.findByText(/Alerts are blocked/)).toBeInTheDocument();
  });
});
