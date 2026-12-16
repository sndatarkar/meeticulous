/**
 * Product + course pages on the slug scheme (/:u/products/:slug, /:u/courses/:slug):
 * an id / legacy slug in the URL is replaced by the canonical slug URL (query kept),
 * and the canonical page carries its own SEO, JSON-LD, summary and visible FAQ.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';

vi.mock('../services/api', () => ({
  getProductPublic: vi.fn(),
  getCoursePublic: vi.fn(),
  getCourseContent: vi.fn().mockRejectedValue(new Error('not owned')),
  resolveUsername: vi.fn().mockResolvedValue({ data: { found: true, current: 'jane' } }),
  sendOtp: vi.fn(), createProductOrder: vi.fn(), verifyProductPayment: vi.fn(),
  freeDownloadProduct: vi.fn(), downloadProduct: vi.fn(), resendProductLink: vi.fn(),
  createCourseOrder: vi.fn(), verifyCoursePayment: vi.fn(),
}));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ user: null }) }));

import { getProductPublic, getCoursePublic, resolveUsername, sendOtp } from '../services/api';
import ProductPurchase from '../pages/ProductPurchase';
import CoursePage from '../pages/CoursePage';

const UUID = '3f2b8c1e-9d4a-4e6b-8f1a-2c3d4e5f6a7b';
const HOST = { name: 'Jane Doe', username: 'jane', profession: 'Designer', is_verified: true, social_links: { website: 'https://jane.design' } };
const PRODUCT = { id: UUID, slug: 'brand-kit', title: 'Brand kit', type: 'template', price: 499, description: 'Fonts, colours and logo rules in one Figma file.', thumbnail_url: 'https://img/kit.webp', purchase_count: 3, profiles: HOST, platform_fee: 0, platform_fee_gst: 0, total: 499, created_at: '2026-10-01T09:00:00Z', updated_at: '2026-11-20T09:00:00Z' };
const COURSE = { id: 'c1', slug: 'ux-101', title: 'UX 101', price: 999, lesson_count: 2, purchase_count: 0, description: 'Learn UX basics.', course_lessons: [{ id: 'a', title: 'One' }, { id: 'b', title: 'Two' }], profiles: HOST, total: 999 };

const Where = () => { const l = useLocation(); return <div data-testid="where">{l.pathname + l.search}</div>; };
const renderAt = (path) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes>
      <Route path="/:profileSlug/products/:productSlug/checkout" element={<ProductPurchase checkoutPage />} />
      <Route path="/:profileSlug/products/:productSlug" element={<><ProductPurchase /><Where /></>} />
      <Route path="/:username/courses/:slug" element={<><CoursePage /><Where /></>} />
      <Route path="/:profileSlug/product/:productSlug" element={<><ProductPurchase /><Where /></>} />
      <Route path="/:username/course/:slug" element={<><CoursePage /><Where /></>} />
    </Routes>
  </MemoryRouter>,
);
const ldTypes = () => [JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)].flat()[0]['@graph'].map((n) => n['@type']);

beforeEach(() => vi.clearAllMocks());

test('checkout requires a recognized state for typed and selected values', async () => {
  getProductPublic.mockResolvedValue({ data: PRODUCT });
  renderAt('/jane/products/brand-kit/checkout');
  const state = await screen.findByLabelText(/^State/);
  const type = (input, value) => fireEvent.change(input, { target: { value } });
  type(screen.getByPlaceholderText('Enter your name'), 'Test Buyer');
  type(screen.getByPlaceholderText('Enter your email'), 'buyer@example.com');
  const phone = screen.getByLabelText(/WhatsApp number/);
  expect(phone.required).toBe(true);
  const send = screen.getByRole('button', { name: 'Send OTP' });
  type(state, 'ma');
  expect(screen.queryByText('Maharashtra')).toBeNull();
  type(state, 'mah');
  expect(send.disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'Maharashtra' }));
  expect(state.value).toBe('Maharashtra');
  expect(send.disabled).toBe(true);
  type(phone, '123');
  expect(send.disabled).toBe(true);
  type(phone, '+91 98765 43210');
  expect(send.disabled).toBe(false);
  type(state, 'unknown');
  expect(send.disabled).toBe(true);
  type(state, ' goa ');
  expect(state.value).toBe('Goa');
  expect(send.disabled).toBe(false);

  sendOtp.mockResolvedValueOnce({ data: {} });
  fireEvent.click(send);
  await screen.findByRole('heading', { name: 'Check your email' });
  expect(screen.getByText(/Resend code in/)).toBeTruthy();
  expect(screen.getAllByRole('textbox')).toHaveLength(6);
  expect(sendOtp).toHaveBeenCalledWith({ email: 'buyer@example.com', name: 'Test Buyer' });
  expect(screen.getByRole('complementary').textContent).toContain(PRODUCT.title);
  const verify = screen.getByRole('button', { name: 'Verify & Continue to Payment' });
  expect(verify.disabled).toBe(true);
  fireEvent.paste(screen.getByLabelText('Digit 1 of 6'), { clipboardData: { getData: () => '123456' } });
  expect(verify.disabled).toBe(false);
  fireEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(screen.getByLabelText(/^State/).value).toBe('Goa');
  expect(screen.getByLabelText(/WhatsApp number/).value).toBe('+91 98765 43210');
});

describe('product page', () => {
  test('renders host-authored details in the corresponding product sections', async () => {
    getProductPublic.mockResolvedValue({ data: {
      ...PRODUCT, short_description: 'A quick start', long_description: '<p><strong>Full overview</strong><script>bad()</script></p>',
      included_items: ['Fonts', 'Templates'], important_note: 'Requires Figma',
      faqs: [{ question: 'Is it editable?', answer: 'Yes' }],
    } });
    renderAt('/jane/products/brand-kit');
    await screen.findByText('A quick start');
    expect(document.querySelector('#product-about strong').textContent).toBe('Full overview');
    expect(document.querySelector('#product-about script')).toBeNull();
    expect(document.querySelector('#product-included li').textContent).toBe('Fonts');
    expect(document.querySelector('#product-delivery').textContent).toContain('Requires Figma');
    expect(document.querySelector('#product-faq').textContent).toContain('Is it editable?');
  });
  test('an id in the URL is replaced by the slug URL, keeping ?dl=', async () => {
    getProductPublic.mockResolvedValue({ data: PRODUCT });
    renderAt(`/jane/products/${UUID}?dl=tok`);
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/jane/products/brand-kit?dl=tok'));
  });

  test('canonical page: title, canonical, indexable, Product JSON-LD, summary, FAQ, alt text', async () => {
    getProductPublic.mockResolvedValue({ data: PRODUCT });
    renderAt('/jane/products/brand-kit');
    await waitFor(() => expect(document.title).toBe('Brand kit — Template by Jane Doe'));
    expect(document.querySelector('link[rel="canonical"]').getAttribute('href')).toBe('https://meeticulous.com/jane/products/brand-kit');
    expect(document.querySelector('meta[name="robots"]').getAttribute('content')).toBe('index,follow');
    expect(ldTypes()).toEqual(expect.arrayContaining(['Product', 'BreadcrumbList', 'FAQPage', 'Person']));
    expect(screen.getByText(/^Template by Jane Doe\./)).toBeTruthy();
    expect(screen.getByText('How do I get access after paying?')).toBeTruthy();
    expect(screen.getByAltText('Brand kit cover')).toBeTruthy();
    expect(document.querySelectorAll('h1')).toHaveLength(1);
  });

  test.each([[0, 3], [499, 4]])('delivery steps for price %i', async (price, count) => {
    getProductPublic.mockResolvedValue({ data: { ...PRODUCT, price, total: price ? price + 10 : 0, platform_fee: price ? 8 : 0, platform_fee_gst: price ? 2 : 0 } });
    renderAt('/jane/products/brand-kit');
    await screen.findByRole('heading', { name: 'How you get it' });
    const card = screen.getByRole('region', { name: 'Product summary' });
    expect(card.querySelector('.sd-mobile-price-total strong').textContent).toBe(price ? '₹509' : 'Free');
    expect(card.querySelector('.sd-mobile-footer-cta').getAttribute('href')).toBe('/jane/products/brand-kit/checkout');
    const bar = document.querySelector('.mt-buybar');
    expect(bar.querySelector('a').textContent).toBe(price ? 'Buy now' : 'Get it for free');
    expect(bar.querySelector('a').getAttribute('href')).toBe('/jane/products/brand-kit/checkout');
    const summary = document.querySelector('.cd-slim');
    expect(summary.querySelector('.cd-slim-title').textContent).toBe(PRODUCT.title);
    expect(summary.querySelector('.cd-slim-pill').textContent).toBe('Template');
    expect(summary.textContent).toContain(price ? 'by Jane Doe · ₹499 · Download after payment' : 'by Jane Doe · Free · Instant download after a quick email check');
    const delivery = document.getElementById('product-delivery');
    expect(delivery.querySelectorAll('ol > li')).toHaveLength(count);
    expect(delivery.textContent.includes('Razorpay')).toBe(price > 0);
    expect(delivery.querySelector('a').getAttribute('href')).toBe('/refund');
  });

  test('headed sections, FAQ questions as h3, visible + JSON-LD freshness', async () => {
    getProductPublic.mockResolvedValue({ data: PRODUCT });
    renderAt('/jane/products/brand-kit');
    await waitFor(() => expect(screen.getByRole('heading', { level: 2, name: "What's included" })).toBeTruthy());
    const nav = screen.getByRole('navigation', { name: 'Product sections' });
    expect([...nav.querySelectorAll('a.sd-section-nav-item')].map(link => link.hash)).toEqual([
      '#product-about', '#product-included', '#product-maker', '#product-delivery', '#product-faq', '#product-reviews',
    ]);
    expect(nav.querySelector('[aria-current="true"] .sd-section-nav-ico svg')).toBeTruthy();
    expect(nav.querySelector('[href="#product-faq"] .sd-section-nav-count')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Host' })).toBeTruthy();
    const maker = document.querySelector('#product-maker .sd-host-card');
    expect(maker.querySelector('h3').textContent).toBe(HOST.name);
    expect(maker.querySelector('.sd-host-btn-outline').getAttribute('href')).toBe('/jane');
    const getIt = maker.querySelector('.sd-host-btn-primary');
    expect(getIt.textContent).toContain('Get it');
    expect(getIt.getAttribute('href')).toBe('/jane/products/brand-kit/checkout');
    expect(screen.getByRole('heading', { level: 2, name: 'How you get it' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 3, name: 'How do I get access after paying?' })).toBeTruthy();
    expect(screen.getByText('Updated 20 Nov 2026')).toBeTruthy();
    // <Seo> writes the JSON-LD in an effect, which can flush after the headings paint.
    await waitFor(() => {
      const graph = [JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent)].flat()[0]['@graph'];
      expect(graph.find((n) => n['@type'] === 'ItemPage')).toMatchObject({ datePublished: '2026-10-01T09:00:00Z', dateModified: '2026-11-20T09:00:00Z' });
    });
  });
});

describe('product page counts', () => {
  test('a free product says "4 downloads" and a friendly delivery line; a paid one still says "sold"', async () => {
    getProductPublic.mockResolvedValue({ data: { ...PRODUCT, price: 0, total: 0, purchase_count: 4 } });
    const { unmount } = renderAt('/jane/products/brand-kit');
    await waitFor(() => expect(screen.getAllByText(/4 downloads/).length).toBeGreaterThan(0));
    expect(screen.queryByText(/4 sold/)).toBeNull();
    expect(screen.getAllByText(/Instant download after a quick email check/).length).toBeGreaterThan(0);
    expect(document.body.textContent).not.toMatch(/Download after verification/);
    unmount();
    getProductPublic.mockResolvedValue({ data: PRODUCT });
    renderAt('/jane/products/brand-kit');
    await waitFor(() => expect(screen.getAllByText(/3 sold/).length).toBeGreaterThan(0));
  });
});

describe('course page', () => {
  test('a legacy slug in the URL is replaced by the current slug URL', async () => {
    getCoursePublic.mockResolvedValue({ data: COURSE });
    renderAt('/jane/courses/demo-ux-101');
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/jane/courses/ux-101'));
  });

  test('canonical page: title, canonical, Course JSON-LD, summary, FAQ', async () => {
    getCoursePublic.mockResolvedValue({ data: COURSE });
    renderAt('/jane/courses/ux-101');
    await waitFor(() => expect(document.title).toBe('UX 101 — course by Jane Doe'));
    expect(document.querySelector('link[rel="canonical"]').getAttribute('href')).toBe('https://meeticulous.com/jane/courses/ux-101');
    expect(ldTypes()).toEqual(expect.arrayContaining(['Course', 'BreadcrumbList', 'FAQPage']));
    expect(screen.getByText(/^2 video lessons by Jane Doe\./)).toBeTruthy();
    expect(screen.getByText("What's included in UX 101?")).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: "What you'll learn" })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'How access works' })).toBeTruthy();
  });
});

describe('one-hop redirects in the SPA', () => {
  test('old /:u/product/<id>?dl= → /:u/products/<slug>?dl= directly', async () => {
    getProductPublic.mockResolvedValue({ data: PRODUCT });
    renderAt(`/jane/product/${UUID}?dl=tok`);
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/jane/products/brand-kit?dl=tok'));
  });

  test('old /:u/course/<canonical slug> still moves to /:u/courses/<slug>', async () => {
    getCoursePublic.mockResolvedValue({ data: COURSE });
    renderAt('/jane/course/ux-101');
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/jane/courses/ux-101'));
  });

  test('a renamed host: /old/products/x 404s, then lands on /new/products/x', async () => {
    getProductPublic.mockImplementation(async (u) => {
      if (u === 'old-jane') throw Object.assign(new Error('nf'), { response: { status: 404 } });
      return { data: PRODUCT };
    });
    resolveUsername.mockResolvedValueOnce({ data: { found: true, current: 'jane' } });
    renderAt('/old-jane/products/brand-kit');
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe('/jane/products/brand-kit'));
  });

  test('a genuinely unknown product still shows not-found', async () => {
    getProductPublic.mockRejectedValue(Object.assign(new Error('nf'), { response: { status: 404 } }));
    resolveUsername.mockResolvedValueOnce({ data: { found: true, current: 'jane' } });
    renderAt('/jane/products/nope');
    await waitFor(() => expect(screen.getByText('Product not found')).toBeTruthy());
  });
});
