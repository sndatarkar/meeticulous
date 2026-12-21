import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import QrShareKit from '../components/qr-system/QrShareKit';

test('share kit binds the host URL and switches QR style and card independently', async () => {
  const url = 'https://meeticulous.com/diksha-karpe';
  const { container } = render(<QrShareKit url={url} username="diksha-karpe" name="Diksha Karpe" profession="Web developer" />);
  // defaults: QR 02 Signature on the Countertop card
  expect(container.querySelector('[data-qr-style="qr-02"]')).toBeTruthy();
  expect(container.querySelector('[data-holder-id="bg-03"]')).toBeTruthy();
  expect(container.textContent).toContain('Diksha Karpe');

  await userEvent.click(screen.getAllByRole('button', { name: 'Minimal' })[0]);
  expect(container.querySelector('[data-qr-style="qr-01"]')).toBeTruthy();
  expect(container.querySelector('[data-holder-id="bg-03"]')).toBeTruthy();

  await userEvent.click(screen.getByRole('button', { name: /Visiting card/ }));
  expect(container.querySelector('[data-holder-format="visiting"]')).toBeTruthy();
});
