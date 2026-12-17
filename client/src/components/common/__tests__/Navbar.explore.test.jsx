import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const auth = { user: null };
vi.mock('../../../context/AuthContext', () => ({ useAuth: () => ({ user: auth.user, mode: 'traveling', setMode: vi.fn(), logout: vi.fn() }) }));
vi.mock('../../../services/api', async importOriginal => {
  const actual = await importOriginal();
  const quiet = () => new Promise(() => {});
  return Object.fromEntries(Object.entries(actual).map(([key, value]) => [key, typeof value === 'function' ? vi.fn(quiet) : value]));
});
import Navbar from '../Navbar';

const setup = path => render(<MemoryRouter initialEntries={[path]}><Navbar /></MemoryRouter>);
beforeEach(() => { auth.user = null; });

describe('top bar on Explore', () => {
  it.each(['/explore', '/explore/', '/explore/services'])('%s has the docked-search slot and no search icon', path => {
    const { container } = setup(path);
    expect(container.querySelector('#explore-navbar-filter-trigger')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Search creators' })).toBeNull();
  });

  it.each(['/explorers', '/pricing'])('%s keeps the normal bar, whose search icon opens Explore', path => {
    const { container } = setup(path);
    expect(container.querySelector('#explore-navbar-filter-trigger')).toBeNull();
    expect(screen.getByRole('link', { name: 'Search creators' }).getAttribute('href')).toBe('/explore');
  });

  it('a signed-in guest keeps notifications, and the photo opens the guest dashboard', () => {
    auth.user = { id: 'g1', role: 'user', name: 'Guest' };
    setup('/explore/services');
    expect(screen.getByRole('button', { name: /^Notifications/ })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Your guest dashboard' }).getAttribute('href')).toBe('/user');
    expect(screen.queryByRole('button', { name: 'Profile and account menu' })).toBeNull();
    expect(screen.queryByRole('link', { name: 'Login' })).toBeNull();
  });

  it('the start page has a link to each list, also in the phone menu; the lists have their tabs', () => {
    const { unmount } = setup('/explore');
    const names = ['Services', 'Hosts', 'Courses', 'Products'];
    expect(within(screen.getByRole('navigation', { name: 'Explore pages' })).getAllByRole('link').map(link => link.textContent)).toEqual(names);
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    const menu = within(document.getElementById('mobile-menu'));
    for (const name of names) expect(menu.getByRole('link', { name }).getAttribute('href')).toBe(`/explore/${name.toLowerCase()}`);
    unmount();
    setup('/explore/services');
    expect(screen.queryByRole('navigation', { name: 'Explore pages' })).toBeNull();
  });

  it('the ee goes to the Explore start page; elsewhere the logo goes home', () => {
    const { unmount } = setup('/explore/services');
    expect(screen.getByRole('link', { name: 'Explore — start page' }).getAttribute('href')).toBe('/explore');
    unmount();
    setup('/pricing');
    expect(screen.getByRole('link', { name: 'Meeticulous — home' }).getAttribute('href')).toBe('/');
  });

  it('a host gets their photo and the same way there; other pages keep the menu', () => {
    auth.user = { id: 'h1', role: 'host', is_host: true, name: 'Asha', profile_image: 'asha.jpg' };
    const { unmount } = setup('/explore');
    const link = screen.getByRole('link', { name: 'Your guest dashboard' });
    expect(link.getAttribute('href')).toBe('/user');
    expect(link.querySelector('img').getAttribute('src')).toBe('asha.jpg');
    unmount();
    setup('/pricing');
    expect(screen.getByRole('button', { name: 'Profile and account menu' })).toBeTruthy();
  });

  it('a signed-out guest can log in, and phones keep the menu', () => {
    setup('/explore');
    expect(screen.getByRole('link', { name: 'Login' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Open navigation menu' })).toBeTruthy();
  });
});
