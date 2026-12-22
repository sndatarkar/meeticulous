import { describe, it, expect, afterEach } from 'vitest';
import { render, cleanup, fireEvent } from '@testing-library/react';
import { HostAvatar, HostCover, HostPhoto } from '../HostAvatar';

afterEach(cleanup);

describe('HostAvatar', () => {
  it('renders an <img> with the src and lazy-loads by default', () => {
    const { container } = render(<HostAvatar src="https://x.supabase.co/i.jpg" name="Asha" size={40} />);
    const img = container.querySelector('img');
    expect(img).toBeTruthy();
    expect(img.getAttribute('src')).toBe('https://x.supabase.co/i.jpg');
    expect(img.getAttribute('loading')).toBe('lazy');
    expect(img.getAttribute('alt')).toBe("Asha's profile photo");
  });

  it('loads eagerly when eager', () => {
    const { container } = render(<HostAvatar src="https://x/i.jpg" name="Asha" eager />);
    expect(container.querySelector('img').getAttribute('loading')).toBe('eager');
  });

  it('falls back to the local mascot (no network) when src is empty', () => {
    const { container } = render(<HostAvatar src="" name="Bhola" />);
    expect(container.querySelector('img').getAttribute('src')).toBe('/about/mascot-ankur.png');
  });

  it('falls back to initials ("?" with no name) only if the mascot fails too', () => {
    const { container } = render(<HostAvatar src="" name="" />);
    fireEvent.error(container.querySelector('img'));
    expect(container.textContent).toBe('?');
  });

  it('emits empty alt when decorative', () => {
    const { container } = render(<HostAvatar src="https://x/i.jpg" name="Asha" decorative />);
    expect(container.querySelector('img').getAttribute('alt')).toBe('');
  });
});

describe('HostCover', () => {
  it('renders an <img> when a src is given', () => {
    const { container } = render(<HostCover src="https://x/c.jpg" themeColor="#2E1065" />);
    expect(container.querySelector('img')).toBeTruthy();
  });

  it('renders the branded default cover img when src is empty', () => {
    const { container } = render(<HostCover src="" themeColor="#2E1065" />);
    const img = container.querySelector('img');
    expect(img).toBeTruthy();
    expect(img.getAttribute('src')).toContain('default-cover');
  });

  it('sets fetchpriority high only when eager', () => {
    const { container } = render(<HostCover src="https://x/c.jpg" eager />);
    expect(container.querySelector('img').getAttribute('fetchpriority')).toBe('high');
  });
});

describe('HostPhoto', () => {
  it('sends no referrer (Google photos reject some) and falls back when the photo fails', () => {
    const { container } = render(<HostPhoto src="https://lh3.googleusercontent.com/a" fallback={<b>AN</b>} />);
    const img = container.querySelector('img');
    expect(img.getAttribute('referrerpolicy')).toBe('no-referrer');
    fireEvent.error(img);
    expect(container.querySelector('img')).toBeNull();
    expect(container.textContent).toBe('AN');
  });

  it('tries again when the photo changes, and shows the fallback when there is none', () => {
    const { container, rerender } = render(<HostPhoto src="a.jpg" fallback="AN" />);
    fireEvent.error(container.querySelector('img'));
    rerender(<HostPhoto src="b.jpg" fallback="AN" />);
    expect(container.querySelector('img').getAttribute('src')).toBe('b.jpg');
    rerender(<HostPhoto src={null} fallback="AN" />);
    expect(container.textContent).toBe('AN');
  });
});
