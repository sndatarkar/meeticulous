import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';

vi.mock('../services/api', () => ({
  svcCreate: vi.fn(),
  svcUpdate: vi.fn(),
  uploadImage: vi.fn(),
  hostGetCategories: vi.fn(),
  listServiceCategories: vi.fn(),
  updateProfile: vi.fn(),
  // Flags off → the legacy shell these tests were written for (Kept is dashboard_v2).
  getFeatureFlags: vi.fn(() => Promise.resolve({ data: {} })),
}));
// FeatureGate → render children so the gated sections (Overview, FAQ, etc.) show,
// except flags a test switches off through mockOffFlags.
const { mockOffFlags, mockAuth } = vi.hoisted(() => ({ mockOffFlags: new Set(), mockAuth: {} }));
// No provider by default (useAuth() → {}), as before; a test may set mockAuth.user.
vi.mock('../context/AuthContext', () => ({ useAuth: () => mockAuth }));
vi.mock('../components/common/FeatureGate', () => ({
  default: ({ flag, children, fallback = null }) => (mockOffFlags.has(flag) ? fallback : children),
}));

import { hostGetCategories, listServiceCategories } from '../services/api';
import ServiceForm from '../pages/services/ServiceForm';

// The host's profession + its bookable service categories.
const SERVICE_CATS = [
  { id: 'sc1', slug: 'wedding-photography', name: 'Wedding Photography' },
  { id: 'sc2', slug: 'portrait-photography', name: 'Portrait Photography' },
];

beforeEach(() => {
  vi.clearAllMocks();
  mockOffFlags.clear();
  delete mockAuth.user;
  hostGetCategories.mockResolvedValue({ data: { categories: ['photographer'], primary_category: 'photographer' } });
  listServiceCategories.mockResolvedValue({ data: { categories: SERVICE_CATS } });
});

test('service category picker is scoped to the host profession', async () => {
  render(<MemoryRouter><ServiceForm /></MemoryRouter>);

  // The picker fetches by the host's primary_category slug.
  await waitFor(() => expect(listServiceCategories).toHaveBeenCalledWith('photographer'));

  // Category is a MeetDropdown now — open it to see the profession-scoped options.
  fireEvent.click(await screen.findByLabelText('Category'));
  await screen.findByRole('option', { name: 'Wedding Photography' });
  expect(screen.getByRole('option', { name: 'Portrait Photography' })).toBeInTheDocument();
});

test('Overview and FAQ sections both render (FAQ moved beside Overview)', async () => {
  render(<MemoryRouter><ServiceForm /></MemoryRouter>);
  await waitFor(() => screen.getByText('Overview'));
  expect(screen.getByText('Overview')).toBeInTheDocument();
  expect(screen.getByText('FAQs')).toBeInTheDocument();

  // Overview precedes FAQs in document order (left column, stacked).
  const overview = screen.getByText('Overview');
  const faqs = screen.getByText('FAQs');
  expect(overview.compareDocumentPosition(faqs) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
});

const completeService = {
  title: 'Portrait photography', short_description: 'Studio session', duration: 30,
  category: 'portrait-photography', thumbnail_url: 'https://example.com/photo.jpg',
  long_description: '<p>Studio portraits</p>', included_items: ['Photos'], excluded_items: ['Prints'],
  faqs: [{ question: 'Where?', answer: 'Studio' }], price: 0,
};

test.each([
  ['thumbnail_url', ''], ['long_description', '<p>&nbsp;<br></p>'],
  ['included_items', []], ['excluded_items', ['  ']], ['faqs', []],
])('blocks saving without %s', async (field, value) => {
  const { svcUpdate } = await import('../services/api');
  render(<MemoryRouter><ServiceForm serviceId="abc" initialData={{ ...completeService, [field]: value }} /></MemoryRouter>);
  await screen.findByLabelText('Category');
  fireEvent.submit(document.getElementById('service-form'));
  expect(svcUpdate).not.toHaveBeenCalled();
});

test('allows saving without Important Notes', async () => {
  const { svcUpdate } = await import('../services/api');
  render(<MemoryRouter><ServiceForm serviceId="abc" initialData={completeService} /></MemoryRouter>);
  await screen.findByLabelText('Category');
  fireEvent.submit(document.getElementById('service-form'));
  expect(svcUpdate).toHaveBeenCalledWith('abc', expect.objectContaining({ important_note: '' }));
});

test('Price on request expands the explanation below the checkbox', async () => {
  render(<MemoryRouter><ServiceForm /></MemoryRouter>);
  await screen.findByLabelText('Category');
  const toggle = screen.getByRole('checkbox', { name: 'Price on request' });
  expect(document.getElementById(toggle.getAttribute('aria-describedby')).textContent).toContain('let guests request a quote');
  expect(screen.queryByText(/Guests book without paying/)).toBeNull();
  fireEvent.click(toggle);
  const help = screen.getByText(/Guests book without paying/);
  expect(toggle.compareDocumentPosition(help) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  fireEvent.click(toggle);
  expect(screen.queryByText(/Guests book without paying/)).toBeNull();
});

// Audit B / F15: the presets only mean something once pro_cancellation_policy is
// on (the booking uses the default tiers until then), so the picker hides.
describe('cancellation policy picker follows its flag', () => {
  const paid = { ...completeService, price: 500 };
  beforeEach(() => { mockAuth.user = { plan: 'premium', fee_only_mode: false }; });
  test('flag OFF → no policy picker', async () => {
    mockOffFlags.add('pro_cancellation_policy');
    render(<MemoryRouter><ServiceForm serviceId="abc" initialData={paid} /></MemoryRouter>);
    await screen.findByLabelText('Category');
    expect(screen.queryByText(/Cancellation policy/)).toBeNull();
  });
  test('flag ON → picker shows on a paid service', async () => {
    render(<MemoryRouter><ServiceForm serviceId="abc" initialData={paid} /></MemoryRouter>);
    await screen.findByLabelText('Category');
    expect(screen.getByText(/Cancellation policy/)).toBeInTheDocument();
  });
});
