import { describe, it, expect, beforeEach, vi } from 'vitest';
import pixel from '../adapters/pixel';

describe('pixel adapter — only signal events reach Meta', () => {
  beforeEach(() => { window.fbq = vi.fn(); });

  it('maps money events to Meta standard events', () => {
    pixel.track('booking_paid', { event_id: 'pay_1' });
    expect(window.fbq).toHaveBeenCalledWith('track', 'Purchase', { event_id: 'pay_1' }, { eventID: 'pay_1' });
  });

  it('sends allow-listed custom audience events', () => {
    pixel.track('service_published', {});
    expect(window.fbq).toHaveBeenCalledWith('trackCustom', 'service_published', {}, undefined);
  });

  it('drops noise events (page_viewed duplicated PageView)', () => {
    pixel.track('page_viewed', {});
    pixel.track('error_page_viewed', {});
    expect(window.fbq).not.toHaveBeenCalled();
  });
});
