/** The product file field: today's 2 MB upload, or a direct upload when the API offers it. */
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter, Routes, Route, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { vi } from 'vitest';

const api = vi.hoisted(() => ({
  getMyProducts: vi.fn(), createProduct: vi.fn(), updateProduct: vi.fn(), deleteProduct: vi.fn(),
  getProductFileOptions: vi.fn(), uploadProductFile: vi.fn(), uploadProductFileDirect: vi.fn(),
}));
vi.mock('../services/api', () => api);
vi.mock('react-hot-toast', () => ({ default: { success: vi.fn(), error: vi.fn() } }));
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

const input = () => screen.getByTestId('product-file-input');
const leaving = () => {
  const event = new Event('beforeunload', { cancelable: true });
  window.dispatchEvent(event);
  return event.defaultPrevented;
};
// A direct upload that stays running until the test settles it.
const hang = () => {
  const run = {};
  api.uploadProductFileDirect.mockImplementation((file, onProgress, signal) => {
    Object.assign(run, { signal });
    return new Promise((resolve, reject) => Object.assign(run, { resolve, reject }));
  });
  return run;
};

test('clears the file input, so the same file can be picked again', async () => {
  open();
  await act(async () => {});
  const clear = vi.fn();
  Object.defineProperty(input(), 'value', { configurable: true, get: () => 'C:\\fakepath\\big.pdf', set: clear });
  pick(fileOf(MB));
  expect(clear).toHaveBeenCalledWith('');
  await act(async () => {});
});

test('warns before the tab closes, only while a file is uploading', async () => {
  direct();
  const run = hang();
  open();
  await screen.findByText(/max 100 MB/);
  expect(leaving()).toBe(false);
  pick(fileOf(MB));
  expect(leaving()).toBe(true);
  await act(async () => run.resolve(uploaded));
  expect(leaving()).toBe(false);
});

test.each([['resolve', uploaded], ['reject', { putFailed: true }]])(
  'leaving the page aborts the upload, and a late %s does nothing', async (how, value) => {
    direct();
    const run = hang();
    const { unmount } = open();
    await screen.findByText(/max 100 MB/);
    pick(fileOf(MB));
    expect(run.signal.aborted).toBe(false);
    unmount();
    expect(run.signal.aborted).toBe(true);
    await act(async () => run[how](value));
    expect(toast.success).not.toHaveBeenCalled();
  },
);

test('switching to another product aborts the upload and leaves its form alone', async () => {
  direct();
  const run = hang();
  api.getMyProducts.mockResolvedValue({ data: [{ id: 1, title: 'First' }, { id: 2, title: 'Second' }] });
  let go;
  const Nav = () => { go = useNavigate(); return null; };
  render(
    <MemoryRouter initialEntries={['/edit/1']}>
      <Nav />
      <Routes><Route path="/edit/:id" element={<ProductEditor />} /></Routes>
    </MemoryRouter>,
  );
  await screen.findByText(/max 100 MB/);
  pick(fileOf(MB));
  await act(async () => go('/edit/2'));
  expect(run.signal.aborted).toBe(true);
  await act(async () => run.resolve(uploaded));
  expect(screen.getByDisplayValue('Second')).toBeTruthy();
  expect(screen.queryByText(/big\.pdf/)).toBeNull();
  expect(input().disabled).toBe(false);
  expect(screen.getByRole('status').textContent).toBe('');
  expect(toast.success).not.toHaveBeenCalled();
});

test('the status region is there before the upload starts', async () => {
  direct();
  hang();
  open();
  await screen.findByText(/max 100 MB/);
  const region = screen.getByRole('status');
  expect(region.textContent).toBe('');
  pick(fileOf(MB));
  expect(screen.getByRole('status')).toBe(region);
  expect(region.textContent).toBe('Uploading…');
});

test('a size error goes away when the options raise the limit', async () => {
  let answer;
  api.getProductFileOptions.mockReturnValue(new Promise((resolve) => { answer = resolve; }));
  open();
  pick(fileOf(3 * MB));
  expect(screen.getByText('File must be under 2 MB.')).toBeTruthy();
  await act(async () => answer({ data: { direct: true, max_bytes: 100 * MB } }));
  expect(screen.queryByText('File must be under 2 MB.')).toBeNull();
});
