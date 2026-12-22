import { render, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { vi, test, expect, beforeEach } from 'vitest';

vi.mock('../services/api', () => ({
  getOnboardingStatus: vi.fn(), claimOnboardingSlug: vi.fn(() => Promise.resolve({})),
  saveOnboardingPersona: vi.fn(() => Promise.resolve({})), saveOnboardingDetails: vi.fn(() => Promise.resolve({})),
  activateFreePlan: vi.fn(() => Promise.resolve({})), listServiceCategories: vi.fn(() => Promise.resolve({ data: { categories: [{ slug: 'coaching' }] } })),
  aiGenerateListing: vi.fn(() => Promise.resolve({ data: { fields: {} } })), svcCreate: vi.fn(() => Promise.resolve({})),
  saveOnboardingGoal: vi.fn(() => Promise.resolve({})),
}));
vi.mock('../services/analytics', () => ({ analytics: { track: vi.fn() } }));
vi.mock('../config/aiListing', () => ({ BOLT_ENABLED: false }));
vi.mock('../components/loaders/MeeticulousLoader', () => ({ AgentMarch: () => null }));

import * as api from '../services/api';
import PublishV2 from '../pages/onboarding/v2/PublishV2';
import { saveDraft, readDraft, encodeDraft } from '../utils/onboardingDraft';

const draft = { profession: 'life-coach', goal: 'first_clients', service: { title: 'Free discovery call', duration: 30, price: 0 }, target: 3 };

let where = '';
const Spy = () => { where = useLocation().pathname; return null; };
const renderAt = () => render(
  <MemoryRouter initialEntries={['/start/publish']}>
    <Routes>
      <Route path="/start/publish" element={<PublishV2 />} />
      <Route path="*" element={<Spy />} />
    </Routes>
  </MemoryRouter>,
);

beforeEach(() => { vi.clearAllMocks(); localStorage.clear(); where = ''; });

test('publishes the page built before sign-in and lands on Live', async () => {
  api.getOnboardingStatus.mockResolvedValue({ data: { slug: 'priya', stepCompleted: 1, isComplete: false, draft } });
  renderAt();
  await waitFor(() => expect(where).toBe('/vendor-register/priya/live'));
  expect(api.claimOnboardingSlug).toHaveBeenCalledWith('priya');
  expect(api.saveOnboardingPersona).toHaveBeenCalledWith('life-coach');
  expect(api.svcCreate).toHaveBeenCalledWith(expect.objectContaining({ title: 'Free discovery call', duration: 30, price: 0, category: 'coaching' }));
  expect(api.saveOnboardingGoal).toHaveBeenCalledWith({ goal: 'first_clients', target: 3, clearDraft: true });
});

test('uses the browser copy when the server has none', async () => {
  saveDraft(draft);
  api.getOnboardingStatus.mockResolvedValue({ data: { slug: 'priya', stepCompleted: 2, isComplete: false, draft: null } });
  renderAt();
  await waitFor(() => expect(where).toBe('/vendor-register/priya/live'));
  expect(api.claimOnboardingSlug).not.toHaveBeenCalled(); // link already claimed
  expect(readDraft()).toBeNull(); // cleared once published
});

test('never rebuilds a host whose page is already live', async () => {
  saveDraft(draft);
  api.getOnboardingStatus.mockResolvedValue({ data: { slug: 'priya', isComplete: true, draft } });
  renderAt();
  await waitFor(() => expect(where).toBe('/dashboard'));
  expect(api.svcCreate).not.toHaveBeenCalled();
});

test('no draft → hands over to the old flow', async () => {
  api.getOnboardingStatus.mockResolvedValue({ data: { slug: 'priya', stepCompleted: 1, isComplete: false, draft: null } });
  renderAt();
  await waitFor(() => expect(where).toBe('/vendor-register/priya/claim'));
});

test('a failed save keeps the draft for a retry', async () => {
  saveDraft(draft);
  api.getOnboardingStatus.mockResolvedValue({ data: { slug: 'priya', stepCompleted: 2, isComplete: false, draft: null } });
  api.svcCreate.mockRejectedValueOnce(new Error('boom'));
  const { findByRole } = renderAt();
  expect(await findByRole('button', { name: /try again/i })).toBeTruthy();
  expect(readDraft()).toEqual(draft);
});

test('encodeDraft matches the server (base64url JSON, UTF-8 safe)', () => {
  const d = { ...draft, service: { ...draft.service, title: 'सत्र ₹ call' } };
  const back = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(encodeDraft(d).replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));
  expect(back).toEqual(d);
});
