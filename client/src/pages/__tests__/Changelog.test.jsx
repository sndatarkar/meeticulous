import { describe, it, expect, beforeAll } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Changelog from '../Changelog';
import WhatsNew from '../../components/common/WhatsNew';
import { SORTED_RELEASES, RELEASE_NAMES, MASCOTS, releaseMatches, mascotFor, shareText, tweetLength } from '../../data/changelog';
import { buildRss } from '../../../scripts/changelogRss.mjs';

beforeAll(() => {
  window.matchMedia ||= () => ({ matches: true, addEventListener() {}, removeEventListener() {} });
  window.ResizeObserver ||= class { observe() {} disconnect() {} };
});

const renderPage = () => render(<MemoryRouter><Changelog /></MemoryRouter>);
const offCount = (c) => c.querySelectorAll('li.cl-stop.is-off').length;

describe('releaseMatches', () => {
  const r = { version: '9.9.9', name: 'Agni', title: 'Booking widget', sections: { New: ['Added a widget.'] }, points: ['Added a widget.'] };
  it('filters by category and every search word', () => {
    expect(releaseMatches(r, 'New')).toBe(true);
    expect(releaseMatches(r, 'Fixed')).toBe(false);
    expect(releaseMatches(r, 'all', 'booking WIDGET')).toBe(true);
    expect(releaseMatches(r, 'all', 'booking refund')).toBe(false);
  });
});

describe('/changelog trip planner', () => {
  it('has one town board per release name, in order', () => {
    const { container } = renderPage();
    const towns = [...container.querySelectorAll('.cl-town__name')].map((e) => e.textContent);
    const used = RELEASE_NAMES.map((t) => t.name).filter((n) => SORTED_RELEASES.some((r) => r.name === n));
    expect(towns).toEqual([...used].reverse());
  });

  it('fades stops off the route and can reset', () => {
    const { container } = renderPage();
    expect(offCount(container)).toBe(0);
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search updates' }), { target: { value: 'WordPress' } });
    const expected = SORTED_RELEASES.filter((r) => !releaseMatches(r, 'all', 'WordPress')).length;
    expect(container.querySelectorAll('li.cl-stop.is-off .cl-sign').length).toBe(expected);
    fireEvent.click(screen.getByRole('button', { name: 'Show every stop' }));
    expect(offCount(container)).toBe(0);
  });

  it('search narrows the stops', () => {
    renderPage();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search updates' }), { target: { value: 'zzzz-no-match' } });
    expect(screen.getByText(`0 of ${SORTED_RELEASES.length} stops on this route`)).toBeInTheDocument();
  });
});

describe('WhatsNew', () => {
  it('shows a dot until opened, then remembers', () => {
    localStorage.removeItem('mt:changelog-seen');
    const { unmount } = render(<WhatsNew collapsed={false} />);
    expect(screen.getByLabelText('unread')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /What.s new/ }));
    expect(screen.getByRole('dialog', { name: "What's new" }).textContent).toContain(SORTED_RELEASES[0].title);
    unmount();
    render(<WhatsNew collapsed={false} />);
    expect(screen.queryByLabelText('unread')).toBeNull();
  });
});

describe('changelog RSS', () => {
  it('has one escaped item per release', () => {
    const xml = buildRss();
    expect(xml.match(/<item>/g).length).toBe(SORTED_RELEASES.length);
    expect(xml).toContain(`/changelog/${SORTED_RELEASES[0].version}</guid>`);
    expect(xml).not.toMatch(/<li>/);
  });
});

describe('release mascot', () => {
  it('every release gets one of the four mascots; a new one falls back to keywords', () => {
    SORTED_RELEASES.forEach((r) => expect(MASCOTS).toContain(mascotFor(r)));
    expect(mascotFor({ version: '9.0.0', points: ['Fixed a payout.', 'Changed the commission.', 'Added a badge.'] }).key).toBe('rupy');
  });
});

describe('share text', () => {
  it('every release fits a tweet with its link (23) and a blank line', () => {
    SORTED_RELEASES.forEach((r) => expect(tweetLength(shareText(r)) + 25, r.version).toBeLessThanOrEqual(280));
  });
  it('counts ₹ and emoji as 2, Latin as 1', () => {
    expect(tweetLength('ab')).toBe(2);
    expect(tweetLength('₹')).toBe(2);
    expect(tweetLength('–')).toBe(1);
  });
});

describe('town easter eggs', () => {
  it('done towns grow for 4 taps, settle on the 5th, and never scroll', () => {
    Element.prototype.scrollIntoView = () => { throw new Error('scrolled'); };
    const { container } = renderPage();
    const agni = screen.getByRole('button', { name: /^Agni, done/ });
    [1, 2, 3, 4].forEach((n) => { fireEvent.click(agni); expect(agni.getAttribute('data-fx')).toBe(String(n)); });
    fireEvent.click(agni);
    expect(agni.hasAttribute('data-fx')).toBe(false);
    expect(container).toBeTruthy();
  });
});
