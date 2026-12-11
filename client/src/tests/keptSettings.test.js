// Kept Settings / Notifications — pure pieces (no rendering).
import { describe, expect, it } from 'vitest';
import { SETTINGS_GROUPS, SETTINGS_ROWS, kycWord, rowById } from '../pages/settings/settingsModel';
import { groupByDay } from '../pages/notifications/NotificationsPage';
import { iconForType } from '../components/common/NotificationParts';
import { Bell, CalendarCheck2, CalendarClock, CalendarX2, IndianRupee, ShieldCheck } from 'lucide-react';

describe('settings model', () => {
  it('keeps the old URLs for Account, Plan and Verification', () => {
    expect(rowById('plan').to).toBe('/dashboard/upgrade');
    expect(rowById('verification').to).toBe('/dashboard/kyc');
    expect(rowById('account').to).toBe('/dashboard/settings/account');
  });

  it('every row has a label, an icon and a value sentence (never a dash)', () => {
    for (const r of SETTINGS_ROWS) {
      expect(r.label).toBeTruthy();
      expect(r.icon).toBeTruthy();
      const v = r.value({});
      expect(typeof v).toBe('string');
      expect(v).not.toMatch(/^[—-]$/);
    }
  });

  it('points page looks at Grow, not Settings', () => {
    expect(SETTINGS_GROUPS.at(-1).rows[0].to).toBe('/dashboard/grow/page');
  });

  it('says verification status in words', () => {
    expect(kycWord({ kyc_status: 'approved' })).toEqual({ word: 'Verified', tone: 'ok' });
    expect(kycWord({ kyc_status: 'submitted' }).word).toBe('In review');
    expect(kycWord({ kyc_status: 'rejected' }).word).toBe('Needs a fix');
    expect(kycWord({}).word).toBe('Not verified yet');
  });
});

describe('notifications grouped by day', () => {
  const at = (daysAgo, h) => { const d = new Date(); d.setDate(d.getDate() - daysAgo); d.setHours(h, 0, 0, 0); return d.toISOString(); };

  it('groups newest-first input into Today / Yesterday / a date, keeping order', () => {
    const groups = groupByDay([
      { id: 'a', created_at: at(0, 10) },
      { id: 'b', created_at: at(0, 8) },
      { id: 'c', created_at: at(1, 9) },
      { id: 'd', created_at: at(5, 9) },
    ]);
    expect(groups.map((g) => g.label).slice(0, 2)).toEqual(['Today', 'Yesterday']);
    expect(groups[0].items.map((n) => n.id)).toEqual(['a', 'b']);
    expect(groups).toHaveLength(3);
    expect(groups[2].label).not.toMatch(/Today|Yesterday/);
  });

  it('puts undated items under "Earlier"', () => {
    expect(groupByDay([{ id: 'x' }])[0].label).toBe('Earlier');
  });
});

describe('notification type chip', () => {
  it('maps in_app_notifications.type to its icon, specific booking kinds first', () => {
    expect(iconForType('BOOKING_CANCELLED')).toBe(CalendarX2);
    expect(iconForType('BOOKING_RESCHEDULED')).toBe(CalendarClock);
    expect(iconForType('BOOKING_NEW')).toBe(CalendarCheck2);
    expect(iconForType('PAYOUT_SENT')).toBe(IndianRupee);
    expect(iconForType('KYC_APPROVED')).toBe(ShieldCheck);
    expect(iconForType('SOMETHING_NEW')).toBe(Bell);
    expect(iconForType(undefined)).toBe(Bell);
  });
});
