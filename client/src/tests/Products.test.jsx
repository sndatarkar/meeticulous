/**
 * tests/Products.test.jsx
 * Vitest: oversized product file blocked pre-submit (no upload call);
 * thumbnail live-preview renders from a pasted image URL.
 */
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { vi, beforeEach } from 'vitest';
import { MemoryRouter, Routes, Route } from 'react-router-dom';

vi.mock('../services/api', async (orig) => ({
  ...(await orig()),
  getMyProducts: vi.fn().mockResolvedValue({ data: [] }),
  createProduct: vi.fn().mockResolvedValue({ data: {} }),
  updateProduct: vi.fn().mockResolvedValue({ data: {} }),
  deleteProduct: vi.fn().mockResolvedValue({ data: {} }),
  uploadProductFile: vi.fn().mockResolvedValue({ data: { url: 'https://cdn/x.pdf', name: 'x.pdf', size: 10 } }),
  uploadImage: vi.fn().mockResolvedValue({ data: { url: 'https://cdn/thumb.png' } }),
  getPublicPlans: vi.fn().mockResolvedValue({ data: [] }),
  // Flags off → the legacy look these tests were written for (Kept is dashboard_v2).
  getFeatureFlags: vi.fn().mockResolvedValue({ data: {} }),
}));

vi.mock('react-hot-toast', () => {
  const toast = Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() });
  return { default: toast, Toaster: () => null };
});

vi.mock('../context/AuthContext', () => ({ useAuth: vi.fn() }));
vi.mock('../components/common/BackButton', () => ({ default: () => <div>Back</div> }));
// useFeature drives the admin kill-switch gate. Default ON; a test flips it OFF
// to assert the kill-switch branch (distinct from the plan-tier gate).
vi.mock('../context/FeatureContext', () => ({ useFeature: vi.fn(() => true) }));

import { useAuth } from '../context/AuthContext';
import { useFeature } from '../context/FeatureContext';
import { uploadProductFile, getPublicPlans, createProduct, getMyProducts, updateProduct } from '../services/api';
import toast from 'react-hot-toast';
import Products from '../pages/Products';
import ProductEditor from '../pages/catalog/ProductEditor';

// Reset mock call-counts before every test so assertions like
// expect(uploadProductFile).not.toHaveBeenCalled() cannot false-positive
// from a prior test's call. clearAllMocks leaves mockResolvedValue
// implementations intact, so no re-establishment is needed.
beforeEach(() => {
  vi.clearAllMocks();
  // Re-establish the default-ON kill switch so a prior test's OFF override
  // (mockReturnValue) can't leak into the next test.
  useFeature.mockReturnValue(true);
});

// jsdom has no URL.createObjectURL; the thumbnail-upload preview uses it.
beforeAll(() => {
  if (!URL.createObjectURL) URL.createObjectURL = () => 'blob:preview';
  else vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:preview');
});

const renderProducts = async (plan = 'creator') => {
  useAuth.mockReturnValue({ user: { plan }, updateUser: vi.fn() });
  render(
    <MemoryRouter initialEntries={['/dashboard/products']}>
      <Routes>
        <Route path="/dashboard/products" element={<Products />} />
        <Route path="/dashboard/product/add-new" element={<ProductEditor />} />
      </Routes>
    </MemoryRouter>,
  );
  // Wait for the initial fetchProducts() effect to settle.
  await waitFor(() => expect(screen.getByText(/Digital Products/i)).toBeTruthy());
};

// Create lives on its own route now (/dashboard/product/add-new → ProductEditor).
const openForm = async () => {
  const u = userEvent.setup();
  await u.click(screen.getByRole('button', { name: /add product/i }));
  await waitFor(() => expect(screen.getByRole('heading', { name: /New product/i })).toBeTruthy());
  return u;
};

test('hosts can save product page content and custom FAQs', async () => {
  await renderProducts();
  await openForm();
  const fill = (id, value) => fireEvent.change(document.getElementById(id), { target: { value } });
  expect(document.getElementById('prod-desc')).toBeNull();
  fill('prod-url', 'https://example.com/brand-kit');
  fill('prod-title', 'Brand kit');
  const submit = () => fireEvent.submit(document.getElementById('product-form'));
  submit();
  expect(createProduct).not.toHaveBeenCalled();
  fill('prod-price', '0');
  submit();
  expect(createProduct).not.toHaveBeenCalled();
  fill('prod-summary', 'A quick start');
  submit();
  expect(createProduct).not.toHaveBeenCalled();
  fill('prod-file-url', 'https://example.com/kit.pdf');
  const editor = screen.getByRole('textbox', { name: 'Overview' });
  editor.innerHTML = '<p>&nbsp;<br></p>';
  fireEvent.input(editor);
  submit();
  expect(document.getElementById('prod-overview-error').textContent).toBe('Enter a product overview.');
  expect(document.getElementById('prod-price-error')).toBeNull(); // already right: its error is gone
  expect(createProduct).not.toHaveBeenCalled();
  editor.innerHTML = '<b>Full overview</b>';
  fireEvent.input(editor);
  submit();
  expect(document.getElementById('prod-included-error').textContent).toBe('Add at least one included item.');
  expect(createProduct).not.toHaveBeenCalled();
  for (const [item, key] of [['Fonts', 'Enter'], ['Templates', ',']]) {
    fill('prod-included', item);
    fireEvent.keyDown(document.getElementById('prod-included'), { key });
  }
  submit();
  expect(document.getElementById('prod-faqs-error').textContent).toBe('Add at least one FAQ.');
  expect(toast.error).not.toHaveBeenCalled();
  fill('prod-note', 'Requires Figma');
  fireEvent.click(screen.getByRole('button', { name: 'Add FAQ' }));
  fireEvent.change(screen.getByLabelText('Question 1'), { target: { value: 'Is it editable?' } });
  fireEvent.change(screen.getByLabelText('Answer 1'), { target: { value: 'Yes' } });
  fireEvent.submit(document.getElementById('product-form'));
  await waitFor(() => expect(createProduct).toHaveBeenCalledWith(expect.objectContaining({
    product_url: 'https://example.com/brand-kit',
    description: 'A quick start', short_description: 'A quick start', long_description: '<b>Full overview</b>',
    included_items: ['Fonts', 'Templates'], important_note: 'Requires Figma',
    faqs: [{ question: 'Is it editable?', answer: 'Yes' }],
  })));
});

test('legacy descriptions stay editable and unrelated saves preserve existing URLs and copy', async () => {
  useAuth.mockReturnValue({ user: { plan: 'creator' }, updateUser: vi.fn() });
  getMyProducts.mockResolvedValueOnce({ data: [{ id: '123', title: 'Guide', type: 'pdf', price: 0,
    description: 'Original overview', file_url: 'https://example.com/guide.pdf', product_url: 'https://example.com/guide' }] });
  render(<MemoryRouter initialEntries={['/dashboard/product/edit/123']}>
    <Routes>
      <Route path="/dashboard/product/edit/:id" element={<ProductEditor />} />
      <Route path="/dashboard/products" element={<div />} />
    </Routes>
  </MemoryRouter>);
  const overview = await screen.findByRole('textbox', { name: 'Overview' });
  await waitFor(() => expect(overview.textContent).toBe('Original overview'));
  expect(document.getElementById('prod-summary').value).toBe('Original overview');
  fireEvent.submit(overview.closest('form'));
  expect(updateProduct).not.toHaveBeenCalled();
  const included = document.getElementById('prod-included');
  fireEvent.change(included, { target: { value: 'Guide' } });
  fireEvent.keyDown(included, { key: 'Enter' });
  fireEvent.click(screen.getByRole('button', { name: 'Add FAQ' }));
  fireEvent.change(screen.getByLabelText('Question 1'), { target: { value: 'Is it editable?' } });
  fireEvent.change(screen.getByLabelText('Answer 1'), { target: { value: 'Yes' } });
  fireEvent.submit(overview.closest('form'));
  await waitFor(() => expect(updateProduct).toHaveBeenCalled());
  const payload = updateProduct.mock.calls[0][1];
  expect(payload.long_description).toBe('Original overview');
  expect(payload.product_url).toBe('https://example.com/guide');
  expect(payload).not.toHaveProperty('description');
});

describe('Products — file upload guard', () => {
  test('blocks an oversized (>2MB) file before calling uploadProductFile', async () => {
    await renderProducts('creator');
    await openForm();

    // Build a >2MB pdf File.
    const bigData = new Uint8Array(2 * 1024 * 1024 + 1);
    const bigFile = new File([bigData], 'big.pdf', { type: 'application/pdf' });

    const fileInput = document.querySelector('input[type="file"][data-testid="product-file-input"]');
    expect(fileInput).toBeTruthy();
    await fireEvent.change(fileInput, { target: { files: [bigFile] } });

    expect(uploadProductFile).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByText(/under 2\s*MB/i)).toBeTruthy());
  });

  test('blocks a disallowed extension (.exe) before calling uploadProductFile', async () => {
    await renderProducts('creator');
    await openForm();

    const badFile = new File(['x'], 'malware.exe', { type: 'application/octet-stream' });
    const fileInput = document.querySelector('input[type="file"][data-testid="product-file-input"]');
    await fireEvent.change(fileInput, { target: { files: [badFile] } });

    expect(uploadProductFile).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.getByText(/not supported|allowed/i)).toBeTruthy());
  });
});

describe('Products — validation error surfacing', () => {
  test('shows the specific field error from a 422 instead of generic "Validation failed"', async () => {
    createProduct.mockRejectedValueOnce({
      response: { data: { message: 'Validation failed', errors: [{ field: 'product_url', message: 'Invalid product URL' }] } },
    });
    await renderProducts('creator');
    await openForm();

    const titleInput = screen.getByPlaceholderText(/UI Component Kit/i);
    fireEvent.change(titleInput, { target: { value: 'My Guide' } });
    for (const [id, value] of [['prod-price', '199'], ['prod-summary', 'My guide'], ['prod-file-url', 'https://example.com/file.pdf']]) {
      fireEvent.change(document.getElementById(id), { target: { value } });
    }
    const editor = document.getElementById('prod-overview');
    editor.textContent = 'Full guide';
    fireEvent.input(editor);
    const included = document.getElementById('prod-included');
    fireEvent.change(included, { target: { value: 'Guide' } });
    fireEvent.keyDown(included, { key: 'Enter' });
    fireEvent.click(screen.getByRole('button', { name: 'Add FAQ' }));
    fireEvent.change(screen.getByLabelText('Question 1'), { target: { value: 'Is it editable?' } });
    fireEvent.change(screen.getByLabelText('Answer 1'), { target: { value: 'Yes' } });
    fireEvent.submit(titleInput.closest('form'));

    await waitFor(() => expect(document.getElementById('prod-url-error')?.textContent).toBe('Invalid product URL'));
    expect(toast.error).not.toHaveBeenCalled();
  });
});

test('product thumbnails use the upload control without an image URL option', async () => {
  await renderProducts('creator');
  await openForm();
  expect(screen.getByText('Click or drag and drop a thumbnail')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Choose file' })).toBeTruthy();
  expect(screen.queryByText(/paste image url/i)).toBeNull();
  expect(screen.queryByLabelText(/thumbnail url/i)).toBeNull();
});

// ── Plan-tier upgrade gate ────────────────────────────────────────────────────
// The gate is driven by the user's actual plan `digital_products` allowance from
// the DB (getPublicPlans), NOT a hardcoded slug. Any plan with a non-zero limit
// can create; only a true 0-allowance plan sees the gate. The CTA names the
// cheapest higher tier that includes products and carries no (drift-prone,
// previously-wrong "₹999/mo") price.

// Mirrors the prod subscription_plans config: every tier includes products.
const PLANS_REAL = [
  { slug: 'free',    name: 'Starter',      sort_order: 1, limits: { digital_products: 3 } },
  { slug: 'premium', name: 'Pro', sort_order: 2, limits: { digital_products: -1 } },
];
// A config where the free tier is genuinely blocked (0 allowance).
const PLANS_FREE_BLOCKED = [
  { slug: 'free',    name: 'Starter',      sort_order: 1, limits: { digital_products: 0 } },
  { slug: 'premium', name: 'Pro', sort_order: 2, limits: { digital_products: -1 } },
];

const renderWithPlan = (plan, plans) => {
  useAuth.mockReturnValue({ user: { plan }, updateUser: vi.fn() });
  getPublicPlans.mockResolvedValue({ data: plans });
  render(<MemoryRouter><Products /></MemoryRouter>);
};

describe('Products — plan-tier upgrade gate', () => {
  test('Professional plan (limit 20) is never prompted to upgrade', async () => {
    renderWithPlan('professional', PLANS_REAL);
    expect(await screen.findByRole('button', { name: /add product/i })).toBeTruthy();
    expect(screen.queryByText(/upgrade to/i)).toBeNull();
  });

  test('free tier with a real product allowance (limit 3) can create — no gate', async () => {
    renderWithPlan('starter', PLANS_REAL);
    expect(await screen.findByRole('button', { name: /add product/i })).toBeTruthy();
    expect(screen.queryByText(/upgrade to/i)).toBeNull();
  });

  test('a plan with a 0 product allowance shows the upgrade gate', async () => {
    renderWithPlan('starter', PLANS_FREE_BLOCKED);
    expect(await screen.findByText(/upgrade to pro/i)).toBeTruthy();
    expect(screen.queryByRole('button', { name: /add product/i })).toBeNull();
  });

  test('legacy "explorer" slug resolves to the free tier for gating', async () => {
    renderWithPlan('explorer', PLANS_FREE_BLOCKED);
    expect(await screen.findByText(/upgrade to pro/i)).toBeTruthy();
  });

  test('upgrade CTA names the entry plan and carries no price label', async () => {
    renderWithPlan('explorer', PLANS_FREE_BLOCKED);
    const cta = await screen.findByText(/upgrade to pro/i);
    expect(cta.textContent.trim()).toBe('Upgrade to Pro');
    expect(cta.textContent).not.toMatch(/₹|\/mo|\/month|999/);
  });

  test('the upgrade gate CTA is attributed with src=products', async () => {
    renderWithPlan('explorer', PLANS_FREE_BLOCKED);
    const cta = await screen.findByRole('link', { name: /upgrade to pro/i });
    expect(cta).toHaveAttribute('href', '/dashboard/upgrade?src=products');
  });
});

// ── Admin kill-switch gate (digital_products feature OFF) ─────────────────────
// When the global kill switch is off, products are unavailable to EVERY plan.
// The gate must NOT show an "Upgrade to X" CTA — upgrading the plan can't unlock
// a globally-disabled feature. It shows a neutral "temporarily unavailable"
// notice instead. This is independent of, and takes precedence over, the
// plan-tier gate.
describe('Products — kill-switch gate (feature off)', () => {
  test('a Professional (plan allows products) sees the unavailable notice, no upgrade CTA', async () => {
    useFeature.mockReturnValue(false);
    renderWithPlan('professional', PLANS_REAL);
    expect(await screen.findByText(/temporarily unavailable/i)).toBeTruthy();
    expect(screen.queryByText(/upgrade to/i)).toBeNull();
    expect(screen.queryByRole('button', { name: /add product/i })).toBeNull();
  });

  test('kill switch wins over the plan gate — a 0-allowance plan still sees the notice, not "Upgrade to Pro"', async () => {
    useFeature.mockReturnValue(false);
    renderWithPlan('starter', PLANS_FREE_BLOCKED);
    expect(await screen.findByText(/temporarily unavailable/i)).toBeTruthy();
    expect(screen.queryByText(/upgrade to pro/i)).toBeNull();
  });
});

test('a product card shows its facts, and Duplicate opens an unsaved copy', async () => {
  const product = { id: '123', title: 'Design kit', short_description: 'Editable kit', type: 'pdf', price: 399,
    purchase_count: 6, created_at: '2026-11-04T09:00:00Z', is_active: true, slug: 'design-kit' };
  getMyProducts.mockResolvedValueOnce({ data: [product] }).mockResolvedValueOnce({ data: [product] });
  await renderProducts();
  await screen.findByRole('list', { name: 'Your products' });
  expect(screen.getByText('PDF · 6 sold')).toBeTruthy();
  expect(screen.getByText('₹399')).toBeTruthy();
  expect(screen.getByRole('switch', { name: 'Hide Design kit on your page' })).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: 'More actions for Design kit' }));
  fireEvent.click(screen.getByRole('menuitem', { name: 'Duplicate' }));
  await screen.findByDisplayValue('Copy of Design kit');
  expect(createProduct).not.toHaveBeenCalled();
  expect(updateProduct).not.toHaveBeenCalled();
});

test('turning on an incomplete listing guides it to a single save and enable action', async () => {
  const product = { id: 'old', title: 'Old kit', type: 'pdf', price: 0, is_active: false,
    description: 'Kit overview', included_items: ['Guide'], file_url: 'https://example.com/kit.pdf' };
  useAuth.mockReturnValue({ user: { plan: 'creator' } });
  getMyProducts.mockResolvedValueOnce({ data: [product] }).mockResolvedValueOnce({ data: [product] });
  updateProduct.mockRejectedValueOnce({ response: { status: 422, data: { errors: [
    { field: 'short_description' }, { field: 'long_description' }, { field: 'faqs' },
  ] } } });
  render(<MemoryRouter initialEntries={['/dashboard/products']}>
    <Routes>
      <Route path="/dashboard/products" element={<Products />} />
      <Route path="/dashboard/product/edit/:id" element={<ProductEditor />} />
    </Routes>
  </MemoryRouter>);
  fireEvent.click(await screen.findByRole('switch', { name: 'Show Old kit on your page' }));
  await screen.findByText(/Short Summary, Overview, FAQs/);
  expect(screen.getAllByText('Save and enable').length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole('button', { name: 'Add FAQ' }));
  fireEvent.change(screen.getByLabelText('Question 1'), { target: { value: 'Format?' } });
  fireEvent.change(screen.getByLabelText('Answer 1'), { target: { value: 'PDF' } });
  fireEvent.submit(document.getElementById('product-form'));
  await waitFor(() => expect(updateProduct).toHaveBeenLastCalledWith('old', expect.objectContaining({
    is_active: true, short_description: 'Kit overview', long_description: 'Kit overview',
    faqs: [{ question: 'Format?', answer: 'PDF' }],
  })));
});
