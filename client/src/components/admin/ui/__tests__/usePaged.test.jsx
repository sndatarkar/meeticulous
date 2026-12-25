import { act, renderHook } from '@testing-library/react';
import { expect, test } from 'vitest';
import { usePaged } from '../Pager';

const list = (n) => Array.from({ length: n }, (_, i) => i);

test('a new search starts at page 1; a reload keeps the page', () => {
  const { result, rerender } = renderHook(({ items, q }) => usePaged(items, 10, q), { initialProps: { items: list(40), q: '' } });
  act(() => result.current.pager.onPage(3));
  rerender({ items: list(39), q: '' }); // reloaded after an action
  expect(result.current.pager.page).toBe(3);
  rerender({ items: list(25), q: 'a' }); // still has a page 3
  expect(result.current.pager.page).toBe(1);
  expect(result.current.rows[0]).toBe(0);
});
