import { it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import ScrollToTop from '../ScrollToTop';

const Go = () => {
  const navigate = useNavigate();
  return <>
    <button onClick={() => navigate('/b')}>plain</button>
    <button onClick={() => navigate('/b?x=1', { replace: true, state: { keepScroll: true } })}>keep</button>
  </>;
};

it('goes to the top on navigation, unless the navigation asks to keep the position', () => {
  const scrollTo = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
  render(<MemoryRouter><ScrollToTop /><Go /></MemoryRouter>);
  scrollTo.mockClear();
  fireEvent.click(screen.getByText('keep'));
  expect(scrollTo).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('plain'));
  expect(scrollTo).toHaveBeenCalled();
  scrollTo.mockRestore();
});
