import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { addDays, bucketRows, niceMax, summarise, todayIst, windowOf } from '../chartMath';
import { AnalyticsChart, DetailHost, Pager, StatRow, openDetail } from '../index';
import { pageNumbers } from '../Pager';

const S = [{ key: 'a', mode: 'sum' }, { key: 'bal', mode: 'latest' }];
const days = (n, to, f) => Array.from({ length: n }, (_, i) => ({ date: addDays(to, i - n + 1), ...f(i) }));

describe('chart maths', () => {
  it('uses the IST day and inclusive windows', () => {
    expect(todayIst(Date.parse('2026-12-24T18:31:00Z'))).toBe('2026-12-25');
    expect(windowOf('7d', '2026-12-25')).toEqual({ from: '2026-12-19', to: '2026-12-25' });
    expect(windowOf('mtd', '2026-12-25').from).toBe('2026-12-01');
    expect(windowOf('custom', '2026-12-25', { from: '2026-12-09', to: '2026-12-02' })).toEqual({ from: '2026-12-02', to: '2026-12-09' });
  });
  it('sums events, takes the last balance, and gives no change without a full earlier period', () => {
    const rows = days(14, '2026-12-25', (i) => ({ a: i < 7 ? 1 : 2, bal: i }));
    const [a, bal] = summarise(rows, S, windowOf('7d', '2026-12-25')).totals;
    expect([a.total, a.before, a.change, bal.total]).toEqual([14, 7, 100, 13]);
    expect(summarise(rows.slice(1), S, windowOf('7d', '2026-12-25')).totals[0].change).toBeNull();
  });
  it('groups long periods without losing anything', () => {
    const out = bucketRows(days(90, '2026-12-25', () => ({ a: 1, bal: 5 })), S);
    expect(out.length).toBeLessThanOrEqual(31);
    expect(out.reduce((t, r) => t + r.a, 0)).toBe(90);
    expect(out.at(-1).to).toBe('2026-12-25');
  });
  it('rounds the axis top up', () => { expect([niceMax(0), niceMax(7), niceMax(21), niceMax(1000)]).toEqual([1, 10, 25, 1000]); });
});

describe('admin chart, panel and paging', () => {
  beforeEach(() => { HTMLDialogElement.prototype.showModal = vi.fn(function open() { this.setAttribute('open', ''); }); });
  afterEach(() => { delete HTMLDialogElement.prototype.showModal; });

  it('never plots money and counts on one axis', () => {
    render(<AnalyticsChart title="T" rows={days(30, todayIst(), () => ({ m: 100, n: 2 }))}
      series={[{ key: 'm', label: 'Money', unit: 'currency' }, { key: 'n', label: 'Bookings' }]} />);
    expect(screen.getByRole('img').getAttribute('aria-label')).toMatch(/^Money, /);
    fireEvent.click(screen.getByRole('button', { name: /Bookings/ }));
    expect(screen.getByRole('img').getAttribute('aria-label')).toMatch(/^Bookings, /);
  });
  it('shows a skeleton while loading and a retry on failure', () => {
    const onRetry = vi.fn();
    const p = { title: 'T', series: [{ key: 'n', label: 'N' }], onRetry };
    const { rerender } = render(<AnalyticsChart {...p} loading />);
    expect(screen.getByRole('status')).toBeInTheDocument();
    rerender(<AnalyticsChart {...p} error />);
    fireEvent.click(screen.getByText('Try again'));
    expect(onRetry).toHaveBeenCalledOnce();
  });
  it('panel opens with a skeleton, fills in, and closes', async () => {
    let done;
    render(<MemoryRouter><DetailHost /></MemoryRouter>);
    act(() => openDetail({ title: 'Asha Rao', load: () => new Promise((r) => { done = r; }) }));
    expect(screen.getByRole('dialog', { name: 'Asha Rao' })).toBeInTheDocument();
    expect(screen.getByRole('status')).toBeInTheDocument();
    await act(async () => {}); await act(async () => done({ fields: [{ label: 'Plan', value: 'Pro' }] }));
    expect(screen.getByText('Pro')).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText('Close'));
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('a failed load says so instead of showing an empty panel', async () => {
    render(<MemoryRouter><DetailHost /></MemoryRouter>);
    await act(async () => openDetail({ title: 'X', load: () => Promise.reject(new Error('no')) }));
    expect(screen.getByRole('alert').textContent).toMatch(/Could not load/);
  });
  it('number cards: skeletons first, then a pressable card whose "i" is its own button', () => {
    const onClick = vi.fn();
    const cards = [{ label: 'Hosts', value: 12, info: 'Everyone with a host account.', onClick }];
    const { rerender, container } = render(<MemoryRouter><StatRow cards={cards} loading /></MemoryRouter>);
    expect(container.querySelector('.animate-pulse')).toBeTruthy();
    rerender(<MemoryRouter><StatRow cards={cards} /></MemoryRouter>);
    fireEvent.click(screen.getByLabelText('About Hosts'));
    expect(onClick).not.toHaveBeenCalled();
    expect(screen.getByRole('note').textContent).toContain('Everyone with a host account.');
    fireEvent.click(screen.getByLabelText('Hosts: open details'));
    expect(onClick).toHaveBeenCalledOnce();
  });
  it('pager numbers and range text', () => {
    expect(pageNumbers(5, 10)).toEqual([1, '…', 4, 5, 6, '… ', 10]);
    expect(pageNumbers(1, 6)).toEqual([1, 2, '… ', 6]);
    render(<Pager page={2} total={22} pageSize={10} onPage={() => {}} noun="hosts" />);
    expect(screen.getByText(/Showing/).textContent).toBe('Showing 11–20 of 22 hosts');
  });
});

test('the pie is offered only for parts of one total', () => {
  const p = { title: 'T', rows: days(30, todayIst(), () => ({ all: 3, a: 1, b: 2 })), series: [{ key: 'all', label: 'All' }, { key: 'a', label: 'A' }, { key: 'b', label: 'B' }] };
  const { rerender } = render(<AnalyticsChart {...p} />);
  expect(screen.queryByRole('tab', { name: 'Pie' }) || screen.queryByRole('button', { name: 'Pie' })).toBeNull();
  rerender(<AnalyticsChart {...p} parts={['a', 'b']} />);
  fireEvent.click(screen.queryByRole('tab', { name: 'Pie' }) || screen.getByRole('button', { name: 'Pie' }));
  expect(screen.queryByText('180')).toBeNull(); // 30 + 60, without the 90 of "All" on top
  expect(screen.getAllByText('90').length).toBe(2); // the All tile and the pie's middle
});

test('a count axis keeps whole steps', () => {
  [1, 3, 9, 15, 24, 37, 250, 1201].forEach((v) => {
    const top = niceMax(v, true);
    expect(top).toBeGreaterThanOrEqual(v);
    expect(Number.isInteger(top / 4)).toBe(true);
  });
});
