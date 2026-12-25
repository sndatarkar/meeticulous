import { render, screen, act } from '@testing-library/react';
import { vi, test, expect, afterEach } from 'vitest';

vi.unmock('react-hot-toast');
const { default: toast } = await vi.importActual('react-hot-toast');
vi.doMock('react-hot-toast', () => vi.importActual('react-hot-toast'));
const { default: BrandToaster } = await import('../components/common/BrandToaster');

const screenIs = (phone) => {
  window.matchMedia = vi.fn().mockImplementation((query) => ({
    matches: phone && /max-width/.test(query), media: query, addEventListener: vi.fn(), removeEventListener: vi.fn(),
  }));
};
const wrapperOf = async (text) => {
  render(<BrandToaster />);
  act(() => { toast.error(text); });
  const message = await screen.findByText(text);
  return [...document.querySelector('[data-rht-toaster]').children].find((el) => el.contains(message));
};
afterEach(() => { act(() => { toast.remove(); }); });

test('phones: messages come in at the top, clear of the pinned button and the keyboard', async () => {
  screenIs(true);
  const el = await wrapperOf('No connection');
  expect(el.style.top).toBe('0px');
  expect(el.style.bottom).toBe('');
});

test('desktop: messages stay at the bottom right', async () => {
  screenIs(false);
  const el = await wrapperOf('Saved');
  expect(el.style.bottom).toBe('0px');
  expect(el.style.top).toBe('');
});
