import { describe, it, expect, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ConfirmSheet } from '../ConfirmSheet';

const setup = (props = {}) => {
  const onClose = vi.fn();
  render(<ConfirmSheet open danger title="Delete discount?" message="Gone for good." confirmLabel="Delete" onClose={onClose} {...props} />);
  return { onClose };
};

describe('ConfirmSheet', () => {
  it('is a labelled dialog that closes from Close, Cancel and Escape', () => {
    const { onClose } = setup();
    expect(screen.getByRole('dialog', { name: 'Delete discount?' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('paints Delete maroon, never the error red', () => {
    setup();
    const cls = screen.getByRole('button', { name: 'Delete' }).className;
    expect(cls).toContain('bg-maroon');
    expect(cls).not.toMatch(/error-fg|red-\d/);
  });

  it('locks while the work runs: no second delete, no way to close', async () => {
    let finish;
    const onConfirm = vi.fn(() => new Promise((r) => { finish = r; }));
    const { onClose } = setup({ onConfirm });
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const working = screen.getByRole('button', { name: 'Deleting…' });
    fireEvent.click(working);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Close' })).toBeDisabled();
    await act(async () => { finish(); });
    expect(screen.getByRole('button', { name: 'Delete' })).toBeEnabled();
  });

  it('keeps Tab inside', () => {
    setup();
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Close' }));
  });

  it('leaves focus in a field while the caller re-renders with new handlers', async () => {
    const ui = (n) => (
      <ConfirmSheet open title="Report" onClose={() => n}><input aria-label="Reason" data-autofocus /></ConfirmSheet>
    );
    const { rerender } = render(ui(1));
    await waitFor(() => expect(document.activeElement).toBe(screen.getByLabelText('Reason')));
    rerender(ui(2));
    await new Promise((r) => { setTimeout(r, 90); });
    expect(document.activeElement).toBe(screen.getByLabelText('Reason'));
  });

  it('takes focus once on opening, never later, and gives it back to the opener', async () => {
    const ui = (open) => (
      <><button type="button">Opener</button><input aria-label="Elsewhere" /><ConfirmSheet open={open} title="Sure?" onClose={() => {}} /></>
    );
    const { rerender } = render(ui(false));
    screen.getByText('Opener').focus();
    rerender(ui(true));
    expect(document.activeElement).toBe(screen.getByRole('dialog'));
    rerender(ui(false));
    expect(document.activeElement).toBe(screen.getByText('Opener'));
    rerender(ui(true));
    screen.getByLabelText('Elsewhere').focus();
    await new Promise((r) => { setTimeout(r, 90); });
    expect(document.activeElement).toBe(screen.getByLabelText('Elsewhere'));
  });
});
