import { render, screen, fireEvent } from '@testing-library/react';
import { vi } from 'vitest';
import { useState } from 'react';
import Modal from '../components/booking/Modal';

test('renders children and closes on backdrop + ESC', () => {
  const onClose = vi.fn();
  render(<Modal open title="Hi" onClose={onClose}><p>body</p></Modal>);
  expect(screen.getByText('body')).toBeInTheDocument();
  fireEvent.click(screen.getByTestId('modal-backdrop'));
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(onClose).toHaveBeenCalled();
});

test('renders the dialog outside the transformed booking page', () => {
  const { container } = render(
    <div style={{ transform: 'translateY(0)', overflow: 'hidden' }}>
      <Modal open title="Review your guest"><p>Review form</p></Modal>
    </div>
  );
  const dialog = screen.getByRole('dialog', { name: 'Review your guest' });
  expect(container.contains(dialog)).toBe(false);
  expect(dialog.parentElement.parentElement).toBe(document.body);
});

test('renders nothing when closed', () => {
  const { container } = render(<Modal open={false} onClose={() => {}}><p>x</p></Modal>);
  expect(container).toBeEmptyDOMElement();
});


test('keeps keyboard focus inside the dialog and restores it when closed', () => {
  function Example() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button onClick={() => setOpen(true)}>Open</button>
        <Modal open={open} title="Review" onClose={() => setOpen(false)}>
          <button>First</button>
          <button>Last</button>
        </Modal>
      </>
    );
  }
  render(<Example />);
  const opener = screen.getByRole('button', { name: 'Open' });
  opener.focus();
  fireEvent.click(opener);
  const dialog = screen.getByRole('dialog', { name: 'Review' });
  const first = screen.getByRole('button', { name: 'First' });
  const last = screen.getByRole('button', { name: 'Last' });
  expect(document.activeElement).toBe(dialog);
  fireEvent.keyDown(document, { key: 'Tab' });
  expect(document.activeElement).toBe(first);
  fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
  expect(document.activeElement).toBe(last);
  fireEvent.keyDown(document, { key: 'Tab' });
  expect(document.activeElement).toBe(first);
  fireEvent.keyDown(document, { key: 'Escape' });
  expect(document.activeElement).toBe(opener);
});
