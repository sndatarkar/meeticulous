/** The product file field: today's 2 MB upload, or a direct upload when the API offers it. */
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';

const api = vi.hoisted(() => ({
  getMyProducts: vi.fn(), createProduct: vi.fn(), updateProduct: vi.fn(), deleteProduct: vi.fn(),
  getProductFileOptions: vi.fn(), uploadProductFile: vi.fn(), uploadProductFileDirect: vi.fn(),
}));
vi.mock('../services/api', () => api);
vi.mock('../components/common/ThumbnailCropper', () => ({ default: () => null }));
vi.mock('../components/dashboard/SellerKycNotice', () => ({ default: () => null }));
vi.mock('../pages/catalog/useProductGate', () => ({ default: () => ({ canCreate: true, plansLoaded: true }) }));

import ProductEditor from '../pages/catalog/ProductEditor';

const MB = 1024 * 1024;
const fileOf = (bytes) => {
  const file = new File(['x'], 'big.pdf', { type: 'application/pdf' });
  Object.defineProperty(file, 'size', { value: bytes });
  return file;
};
const open = () => render(<MemoryRouter><ProductEditor /></MemoryRouter>);
const pick = (file) => fireEvent.change(screen.getByTestId('product-file-input'), { target: { files: [file] } });
const direct = () => api.getProductFileOptions.mockResolvedValue({ data: { direct: true, max_bytes: 100 * MB } });
const uploaded = { data: { url: 'https://x/y.pdf', name: 'big.pdf', size: 3 * MB } };

beforeEach(() => {
  vi.clearAllMocks(); // reset would also wipe the setup file's matchMedia
  localStorage.clear();
  api.uploadProductFile.mockResolvedValue(uploaded);
});

test.each([
  ['the switch is off', () => api.getProductFileOptions.mockResolvedValue({ data: { direct: false, max_bytes: 2 * MB } })],
  ['the options call fails', () => api.getProductFileOptions.mockRejectedValue(new Error('offline'))],
])('keeps 2 MB and the current upload when %s', async (_name, setup) => {
  setup();
  open();
  await act(async () => {});
  expect(screen.getByText(/max 2 MB/)).toBeTruthy();

  pick(fileOf(2 * MB + 1));
  expect(screen.getByText('File must be under 2 MB.')).toBeTruthy();

  pick(fileOf(MB));
  await waitFor(() => expect(api.uploadProductFile).toHaveBeenCalledTimes(1));
  expect(api.uploadProductFileDirect).not.toHaveBeenCalled();
});

test('uses the direct upload and its limit, and shows the percentage', async () => {
  direct();
  let finish; let progress;
  api.uploadProductFileDirect.mockImplementation((file, onProgress) => {
    progress = onProgress;
    return new Promise((resolve) => { finish = resolve; });
  });
  open();
  await screen.findByText(/max 100 MB/);

  pick(fileOf(100 * MB + 1));
  expect(screen.getByText('File must be under 100 MB.')).toBeTruthy();

  pick(fileOf(3 * MB));
  act(() => progress(42));
  // Only the word is announced; the number can be read but does not interrupt.
  expect(screen.getByRole('status').textContent).toBe('Uploading…');
  expect(screen.getByRole('status').parentElement.textContent).toBe('Uploading… 42%');

  await act(async () => finish(uploaded));
  expect(screen.getByText('big.pdf · 3.0 MB')).toBeTruthy();
  expect(api.uploadProductFile).not.toHaveBeenCalled();
});

test.each([
  ['a failed PUT', { putFailed: true }, 'Upload failed. Check your connection and try again.'],
  ['an API error', { response: { data: { message: 'File content is not a valid file of the declared type.' } } },
    'File content is not a valid file of the declared type.'],
])('explains %s', async (_name, error, text) => {
  direct();
  api.uploadProductFileDirect.mockRejectedValue(error);
  open();
  await screen.findByText(/max 100 MB/);
  pick(fileOf(MB));
  expect(await screen.findByText(text)).toBeTruthy();
});
