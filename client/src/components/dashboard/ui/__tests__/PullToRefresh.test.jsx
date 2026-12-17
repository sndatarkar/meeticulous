import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { PullToRefresh } from '../PullToRefresh';
import { RefreshProvider, useNoPullRefresh } from '../refreshContext';
import { mockViewport } from '../../../../tests/viewport';

let view;
afterEach(() => { view?.restore(); view = null; });

function Form({ guarded }) {
  const [v, setV] = useState('');
  if (guarded) return <GuardedForm />;
  return <input aria-label="Title" value={v} onChange={(e) => setV(e.target.value)} />;
}
function GuardedForm() { useNoPullRefresh(); return <p>Form</p>; }

const pull = () => {
  fireEvent.touchStart(window, { touches: [{ clientY: 10 }] });
  fireEvent.touchMove(window, { touches: [{ clientY: 400 }] });
  fireEvent.touchEnd(window);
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

  it('refreshes a page that can refresh, and never reloads one with a form in it', () => {
    view = mockViewport(375);
    const onRefresh = vi.fn(async () => {});
    const first = render(<RefreshProvider><PullToRefresh onRefresh={onRefresh}><Form /></PullToRefresh></RefreshProvider>);
    pull();
    expect(onRefresh).toHaveBeenCalledTimes(1);
    first.unmount();
    render(<RefreshProvider><PullToRefresh onRefresh={onRefresh}><Form guarded /></PullToRefresh></RefreshProvider>);
    pull();
    expect(onRefresh).toHaveBeenCalledTimes(1);
  });
});
