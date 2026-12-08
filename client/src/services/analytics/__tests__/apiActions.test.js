import { describe, it, expect, vi, beforeEach } from 'vitest';

const track = vi.fn();
vi.mock('../index', () => ({ analytics: { track: (...a) => track(...a) } }));

import { routeTemplate, classify, trackApiSuccess, trackApiFailure } from '../apiActions';
import { personProps } from '../person';

const UUID = '3f2a9c1e-1b2c-4d5e-8f90-0a1b2c3d4e5f';

describe('routeTemplate', () => {
  it('collapses ids and strips query/base', () => {
    expect(routeTemplate(`/services/${UUID}/toggle?x=1`)).toBe('/services/:id/toggle');
    expect(routeTemplate('/bookings/42/cancel')).toBe('/bookings/:id/cancel');
    expect(routeTemplate('https://meeticulous-api.onrender.com/api/host/availability')).toBe('/host/availability');
  });
});

describe('classify', () => {
  it('names the actions that matter', () => {
    expect(classify('post', '/products')).toMatchObject({ event: 'catalog_item_created', props: { kind: 'product' } });
    expect(classify('put', `/bookings/${UUID}/reschedule`)).toMatchObject({ event: 'booking_managed', props: { action: 'reschedule' } });
    expect(classify('put', '/host/availability').event).toBe('availability_saved');
  });
  it('falls back to app_action with a template route', () => {
    expect(classify('patch', `/crm/customers/${UUID}/attributes`)).toMatchObject({ event: 'app_action', route: '/crm/customers/:id/attributes' });
  });
  it('ignores reads, admin, auth/OTP and payment verification', () => {
    expect(classify('get', '/services')).toBeNull();
    expect(classify('post', '/admin/crm/leads')).toBeNull();
    expect(classify('post', '/auth/verify-otp')).toBeNull();
    expect(classify('post', '/payment/verify')).toBeNull();
    expect(classify('post', '/host/somehandle/view')).toBeNull();
  });
});

describe('interceptor hooks', () => {
  beforeEach(() => track.mockReset());
  it('tracks a success without reading the body', () => {
    trackApiSuccess({ method: 'post', url: '/kyc', data: { pan: 'SECRET' } });
    expect(track).toHaveBeenCalledWith('kyc_submitted', { route: '/kyc', method: 'post' });
    expect(JSON.stringify(track.mock.calls)).not.toContain('SECRET');
  });
  it('tracks failures but not 401 refreshes', () => {
    trackApiFailure({ config: { method: 'put', url: '/host/profile' }, response: { status: 422 } });
    trackApiFailure({ config: { method: 'put', url: '/host/profile' }, response: { status: 401 } });
    expect(track).toHaveBeenCalledTimes(1);
    expect(track.mock.calls[0][1]).toMatchObject({ status: 422, intended: 'profile_updated' });
  });
});

describe('personProps', () => {
  it('keeps segmentation fields, drops sensitive ones', () => {
    const p = personProps({ email: 'a@b.c', plan: 'premium', is_verified: true, phone: '999', date_of_birth: '2000-01-01', created_at: 'T' }, 'hosting');
    expect(p).toMatchObject({ plan: 'premium', kyc_verified: true, mode: 'hosting', signed_up_at: 'T' });
    expect(p).not.toHaveProperty('phone');
    expect(p).not.toHaveProperty('date_of_birth');
  });
});
