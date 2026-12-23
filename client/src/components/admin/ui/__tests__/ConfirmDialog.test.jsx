import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { ConfirmHost, confirmDialog } from '../ConfirmDialog';

describe('confirmDialog', () => {
  it('falls back to window.confirm when no host is mounted', async () => {
    const spy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    await expect(confirmDialog('Sure?')).resolves.toBe(true);
    spy.mockRestore();
  });

  it('resolves true on Confirm and false on Cancel', async () => {
    render(<ConfirmHost />);
    let p;
    act(() => { p = confirmDialog('Delete this note?'); });
    const ok = await screen.findByRole('button', { name: 'Confirm', hidden: true });
    expect(ok.className).toContain('active:bg-maroon-800'); // "Delete" gets the danger variant
    expect(ok.className).not.toContain('red-');
    fireEvent.click(ok);
    await expect(p).resolves.toBe(true);

    act(() => { p = confirmDialog('Move to Pro?'); });
    fireEvent.click(await screen.findByRole('button', { name: 'Cancel', hidden: true }));
    await expect(p).resolves.toBe(false);
  });
});
