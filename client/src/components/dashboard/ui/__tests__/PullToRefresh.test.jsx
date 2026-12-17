import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { PullToRefresh } from '../PullToRefresh';
import { RefreshProvider, useRegisterRefresh } from '../refreshContext';
import { mockViewport } from '../../../../tests/viewport';

let view;
afterEach(() => { view?.restore(); view = null; });

function Form() {
  const [v, setV] = useState('');
  return <input aria-label="Title" value={v} onChange={(e) => setV(e.target.value)} />;
}

// Drag down from `el`, and say whether the page followed the finger.
const pull = (el) => {
  fireEvent.touchStart(el, { touches: [{ clientY: 10 }] });
  fireEvent.touchMove(el, { touches: [{ clientY: 400 }] });
  const moved = /translateY/.test(screen.getByTestId('page').parentElement.style.transform);
  fireEvent.touchEnd(el);
  return moved;
};

describe('PullToRefresh', () => {
  it('renders wrapped content', () => {
    render(<PullToRefresh onRefresh={async () => {}}><div>Feed</div></PullToRefresh>);
    expect(screen.getByText('Feed')).toBeInTheDocument();
  });

  it('keeps what was typed when the window crosses the phone breakpoint, both ways', () => {
    view = mockViewport(1280);
    render(<PullToRefresh onRefresh={async () => {}}><Form /></PullToRefresh>);
    fireEvent.change(screen.getByLabelText('Title'), { target: { value: 'Half a form' } });
    view.resize(375);
    expect(screen.getByLabelText('Title').value).toBe('Half a form');
    view.resize(1280);
    expect(screen.getByLabelText('Title').value).toBe('Half a form');
  });

  it('puts no transform on the page at rest, so fixed children are not trapped in it', () => {
    view = mockViewport(375);
    const { container } = render(<PullToRefresh onRefresh={async () => {}}><div>Feed</div></PullToRefresh>);
    expect(screen.getByText('Feed').parentElement.style.transform).toBe('');
    expect(container.querySelector('[aria-hidden="true"]')).not.toBe(null);
  });

  it('never pulls a page with a form on it: with no refetch, the fallback is a reload', () => {
    view = mockViewport(375);
    render(<RefreshProvider><PullToRefresh><div data-testid="page"><Form /></div></PullToRefresh></RefreshProvider>);
    expect(pull(screen.getByTestId('page'))).toBe(false);
  });

  it('still refreshes a page that registered a refetch, search box and all', () => {
    view = mockViewport(375);
    const refetch = vi.fn(async () => {});
    const List = () => { useRegisterRefresh(refetch); return <Form />; };
    render(<RefreshProvider><PullToRefresh><div data-testid="page"><List /></div></PullToRefresh></RefreshProvider>);
    expect(pull(screen.getByTestId('page'))).toBe(true);
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('leaves a drag inside an open sheet to the sheet', () => {
    view = mockViewport(375);
    const onRefresh = vi.fn(async () => {});
    render(<><PullToRefresh onRefresh={onRefresh}><div data-testid="page">Feed</div></PullToRefresh><div role="dialog" aria-modal="true">Sheet</div></>);
    expect(pull(screen.getByRole('dialog'))).toBe(false);
    expect(onRefresh).not.toHaveBeenCalled();
  });
});
