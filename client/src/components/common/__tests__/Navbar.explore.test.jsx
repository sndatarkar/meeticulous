import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const auth = { user: null, mode: 'traveling', setMode: vi.fn(), logout: vi.fn() };
vi.mock('../../../context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../../../services/api', async importOriginal => {
  const actual = await importOriginal();
  const quiet = () => new Promise(() => {});
  return Object.fromEntries(Object.entries(actual).map(([key, value]) => [key, typeof value === 'function' ? vi.fn(quiet) : value]));
});

describe('signed-in public navbar', () => {
  const openMenu = () => {
    fireEvent.click(screen.getByRole('button', { name: 'Profile menu' }));
    return within(screen.getByRole('group', { name: 'Account' }));
  };

  it('keeps the public menus and opens the shared host account menu', () => {
    auth.user = { id: 'h1', role: 'host', is_host: true, name: 'Asha', username: 'asha', is_verified: true };
    auth.mode = 'hosting';
    setup('/pricing');
    expect(screen.getByRole('button', { name: 'Product' })).toBeTruthy();
    const openApp = screen.getByRole('link', { name: 'Open App' });
    expect(openApp.getAttribute('href')).toBe('/dashboard');
    // Desktop only: the phone menu has its own (next test).
    expect(openApp.className).toMatch(/\bhidden\b.*\blg:inline-flex\b/);
    expect(openApp.className).not.toMatch(/min-\[/);
    const menu = openMenu();
    expect(menu.getByRole('link', { name: 'View public page' }).getAttribute('href')).toBe('/asha');
    expect(menu.getByRole('link', { name: /Account & Billing/ }).getAttribute('href')).toBe('/dashboard/settings/account');
    fireEvent.click(menu.getByRole('link', { name: 'Switch to Guest' }));
    expect(auth.setMode).toHaveBeenCalledWith('traveling');
  });

  it('shows one menu at a time: account and phone menu replace each other', () => {
    auth.user = { id: 'h1', role: 'host', is_host: true, name: 'Asha', username: 'asha' };
    auth.mode = 'hosting';
    setup('/pricing');
    fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    expect(within(document.getElementById('mobile-menu')).getByRole('link', { name: /Open App/ }).getAttribute('href')).toBe('/dashboard');
    const menu = openMenu();
    expect(document.getElementById('mobile-menu')).toBeNull();
    fireEvent.click(menu.getByRole('button', { name: 'Sign Out' }));
    expect(auth.logout).toHaveBeenCalledOnce();
  });

  it('walks the keyboard through the phone menu and back to its button', () => {
    auth.user = null;
    setup('/pricing');
    const button = screen.getByRole('button', { name: 'Open navigation menu' });
    fireEvent.click(button);
    const menu = document.getElementById('mobile-menu');
    const stops = () => [...menu.querySelectorAll('a[href], button')];
    expect(document.activeElement).toBe(stops()[0]);

    fireEvent.keyDown(document.activeElement, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(button);
    fireEvent.keyDown(button, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(stops().at(-1));

    fireEvent.click(within(menu).getByRole('button', { name: "Who it's for" }));
    expect(document.activeElement.textContent).toMatch(/Go back/);
    fireEvent.click(document.activeElement);
    expect(document.activeElement.textContent).toMatch(/Who it's for/);

    fireEvent.keyDown(document.activeElement, { key: 'Escape' });
    expect(document.getElementById('mobile-menu')).toBeNull();
    expect(document.activeElement).toBe(button);
  });

  it('gives a guest the guest links, their photo and the guest app', () => {
    auth.user = { id: 'g1', role: 'user', name: 'Aarav', email: 'aarav@example.com', profile_image: '/aarav.jpg' };
    setup('/pricing');
    expect(screen.getByRole('link', { name: 'Open App' }).getAttribute('href')).toBe('/user');
    expect(screen.getByRole('button', { name: 'Profile menu' }).querySelector('img').getAttribute('src')).toBe('/aarav.jpg');
    const menu = openMenu();
    expect(menu.getByRole('link', { name: 'My Bookings' }).getAttribute('href')).toBe('/user/my-bookings');
    expect(menu.getByRole('link', { name: 'Library' }).getAttribute('href')).toBe('/user/courses');
  });

  it('paints nothing beside the public bar, so the page colour shows there', () => {
    setup('/pricing');
    expect(document.querySelector('header').className).not.toMatch(/\bbg-/);
    expect(document.querySelector('[data-nav-backdrop]')).toBeTruthy();
  });

  it('uses the same public navbar on profession pages', () => {
    setup('/for/lawyers');
    expect(screen.getByRole('button', { name: 'Product' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Find Experts' })).toBeTruthy();
  });
});
import Navbar from '../Navbar';

const setup = path => render(<MemoryRouter initialEntries={[path]}><Navbar /></MemoryRouter>);
beforeEach(() => { auth.user = null; auth.mode = 'traveling'; auth.setMode.mockClear(); auth.logout.mockClear(); });

describe('top bar on Explore', () => {
  it.each(['/explore', '/explore/', '/explore/services'])('%s has the docked-search slot and no search icon', path => {
    const { container } = setup(path);
    expect(container.querySelector('#explore-navbar-filter-trigger')).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Search creators' })).toBeNull();
  });

  it.each(['/explorers', '/pricing'])('%s keeps the public bar with Find Experts', path => {
    const { container } = setup(path);
    expect(container.querySelector('#explore-navbar-filter-trigger')).toBeNull();
    expect(screen.getAllByRole('link', { name: 'Find Experts' })[0].getAttribute('href')).toBe('/explore');
  });

  it('a signed-in guest keeps notifications, and the photo opens the guest dashboard', () => {
    auth.user = { id: 'g1', role: 'user', name: 'Guest' };
    setup('/explore/services');
    expect(screen.getByRole('button', { name: /^Notifications/ })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Your guest dashboard' }).getAttribute('href')).toBe('/user');
    expect(screen.queryByRole('button', { name: 'Profile menu' })).toBeNull();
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
    expect(screen.getByRole('button', { name: 'Profile menu' })).toBeTruthy();
  });

  it('a signed-out guest can log in, and phones keep the menu', () => {
    setup('/explore');
    expect(screen.getByRole('link', { name: 'Login' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Open navigation menu' })).toBeTruthy();
  });
});
