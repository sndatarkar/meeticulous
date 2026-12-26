import { describe, test, expect, afterEach } from 'vitest';
import { existsSync } from 'node:fs';
import { render, screen, fireEvent, cleanup, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { PublicCenterNav, PUBLIC_MENUS } from '../Navbar';
import { editorialLabels, editorialIconFiles } from '../NavbarEditorialIcons';

afterEach(cleanup);

const renderNav = () => render(<MemoryRouter><PublicCenterNav /></MemoryRouter>);
const openCount = (c) => [...c.querySelectorAll('[role="menu"]')].filter((m) => m.getAttribute('aria-hidden') === 'false').length;

describe('<PublicCenterNav> mega-menus', () => {
  test('every public menu item has a dedicated editorial glyph', () => {
    const items = Object.values(PUBLIC_MENUS).flatMap(menu => menu.columns.flatMap(column => column.items));
    expect(items.length).toBeGreaterThan(35);
    expect(items.filter(item => !editorialLabels.has(item.label)).map(item => item.label)).toEqual([]);
    expect(items.filter(item => !existsSync(`public/nav/editorial/${editorialIconFiles[item.label]}`)).map(item => item.label)).toEqual([]);
  });
  test('renders the four mega-menu triggers + Pricing', () => {
    renderNav();
    ['Product', "Who it's for", 'Resources', 'Company'].forEach((name) =>
      expect(screen.getByRole('button', { name: new RegExp(name, 'i') })).toBeTruthy());
    expect(screen.getByRole('link', { name: 'Pricing' }).getAttribute('href')).toBe('/pricing');
  });

  test('all panels start closed', () => {
    const { container } = renderNav();
    expect(openCount(container)).toBe(0);
  });

  // The panels are visually hidden until opened, but their <a> links MUST be in the
  // DOM from the first render — otherwise the prerendered HTML has no nav links and
  // these pages read as orphaned in the SEO audit (crawlers/Google never open a menu).
  // NOTE: the Crimson nav redesign dropped the Compare mega-menu, so the /compare/*
  // competitor pages are no longer linked from the top nav (they remain in the sitemap
  // + footer). Restore Compare under Resources if nav SEO for those pages matters.
  test('mega-menu links are in the DOM without opening any menu (crawlable)', () => {
    const { container } = renderNav();
    ['/for/lawyers', '/for/business-consultant', '/about', '/earnings-calculator', '/wall-of-love']
      .forEach((href) => expect(container.querySelector(`a[href="${href}"]`), `${href} link missing from prerendered nav`).toBeTruthy());
  });

  test('hovering a trigger opens exactly one panel', () => {
    const { container } = renderNav();
    const wrappers = container.querySelectorAll('[data-navmenu]');
    fireEvent.mouseEnter(wrappers[0]); // Product
    expect(openCount(container)).toBe(1);
  });

  test('switching triggers hands off — never two panels open at once', () => {
    const { container } = renderNav();
    const wrappers = container.querySelectorAll('[data-navmenu]');
    fireEvent.mouseEnter(wrappers[0]); // Product
    fireEvent.mouseEnter(wrappers[2]); // Resources — opening this must close Features
    expect(openCount(container)).toBe(1);
    // and it is Resources, not Product, that is open
    const panels = [...container.querySelectorAll('[role="menu"]')];
    const openPanel = panels.find((p) => p.getAttribute('aria-hidden') === 'false');
    expect(openPanel.textContent).toMatch(/Free Tools/i);
  });

  test('closed menus are out of the keyboard order; the open one is not', () => {
    const { container } = renderNav();
    const panels = [...container.querySelectorAll('[role="menu"]')];
    expect(panels.every((p) => p.hasAttribute('inert'))).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Company' }));
    expect(panels.filter((p) => !p.hasAttribute('inert')).map((p) => p.getAttribute('aria-label'))).toEqual(['Company']);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(openCount(container)).toBe(0);
  });

  test('Tab goes from an open trigger into its menu, and out to the next trigger', async () => {
    const { container } = renderNav();
    const trigger = screen.getByRole('button', { name: 'Company' });
    trigger.focus();
    fireEvent.click(trigger);
    fireEvent.keyDown(trigger, { key: 'Tab' });
    const links = [...container.querySelectorAll('[data-pane="company"] a')];
    await waitFor(() => expect(document.activeElement).toBe(links[0]));

    fireEvent.keyDown(links[0], { key: 'ArrowDown' });
    expect(document.activeElement).toBe(links[1]);
    fireEvent.keyDown(links[1], { key: 'End' });
    expect(document.activeElement).toBe(links.at(-1));
    fireEvent.keyDown(links.at(-1), { key: 'Tab' });
    expect(document.activeElement).toBe(screen.getByRole('link', { name: 'Pricing' }));
    expect(openCount(container)).toBe(0);
  });

  test('Shift+Tab on the first link goes back to the trigger', async () => {
    const { container } = renderNav();
    const trigger = screen.getByRole('button', { name: 'Product' });
    fireEvent.keyDown(trigger, { key: 'ArrowDown' });
    const first = container.querySelector('[data-pane="product"] a');
    await waitFor(() => expect(document.activeElement).toBe(first));
    fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(trigger);
    expect(openCount(container)).toBe(0);
  });

  test('Resources links the YouTube channel in a new tab', () => {
    renderNav();
    const links = screen.getAllByRole('menuitem', { name: 'YouTube Channel', hidden: true });
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('href')).toBe('https://www.youtube.com/@Meeticulous');
    expect(links[0].getAttribute('target')).toBe('_blank');
    expect(links[0].closest('[role="menu"]').getAttribute('aria-label')).toBe('Resources');
  });
});
