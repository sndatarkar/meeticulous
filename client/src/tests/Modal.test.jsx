import { render, screen, fireEvent } from '@testing-library/react';
import { vi } from 'vitest';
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
