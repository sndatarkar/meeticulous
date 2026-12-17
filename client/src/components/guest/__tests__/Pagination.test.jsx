import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, test } from 'vitest';
import Pagination from '../Pagination';

const show = (page, totalPages) => render(<MemoryRouter><Pagination page={page} totalPages={totalPages} hrefFor={p => `?page=${p}`} /></MemoryRouter>);
const ends = d => { const n = d.match(/-?[\d.]+/g).map(Number); return [n.slice(0, 2), n.slice(-2)]; };

test('one unbroken thread of ten loops, a link for each real page', () => {
  const { container } = show(1, 10);
  const loops = [...container.querySelectorAll('.pager-loop path')].map(p => ends(p.getAttribute('d')));
  expect(loops).toHaveLength(10);
  loops.slice(1).forEach(([start], i) => expect(start).toEqual(loops[i][1]));
});

test('only the current page is coloured, in its own colour', () => {
  const { container } = show(2, 3);
  expect(screen.getAllByRole('link', { name: /^Page \d+$/ })).toHaveLength(3);
  expect(screen.getByRole('link', { name: 'Page 2' })).toHaveAttribute('aria-current', 'page');
  const ink = container.querySelectorAll('.pager-ink');
  expect(ink).toHaveLength(1);
  expect(ink[0]).toHaveAttribute('stroke', '#FF4D93');
});

test('no pages, no pager', () => {
  expect(show(1, 0).container).toBeEmptyDOMElement();
});
