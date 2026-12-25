import { describe, expect, it } from 'vitest';
import { MESSAGES, capSentence, headline, inviteRow, rewardSentence, rewardTags, steps, subline } from '../pages/grow/referModel';

const RULES = [
  { cadence: 'monthly', value: 50, minCharges: 2, holdDays: 14, monthlyCap: 10 },
  { cadence: 'annual', value: 150, minCharges: 1, holdDays: 14, monthlyCap: 10 },
];

describe('reward wording follows the live rules', () => {
  it('names both amounts, yearly first', () => {
    expect(rewardSentence(RULES)).toBe('Send them your link. You get ₹150 when they pay for yearly Pro, or ₹50 on monthly.');
    expect(rewardTags(RULES)).toEqual(['₹150 yearly', '₹50 monthly']);
    expect(capSentence(RULES)).toBe('Up to 10 rewards a month.');
    expect(steps(RULES)[2].text).toBe('We review it for 14 days, then pay it to your bank.');
  });
  it('promises no amount when no rule is set, or the rules could not be read', () => {
    for (const rules of [[], null, undefined]) {
      expect([rewardSentence(rules), ...rewardTags(rules), capSentence(rules), ...steps(rules).map((s) => s.text)].join(' ')).not.toMatch(/₹/);
    }
    expect(rewardSentence([])).toMatch(/aren't set yet/);
    expect(rewardSentence(null)).not.toMatch(/aren't set yet/);
  });
  it('one rule only', () => {
    expect(rewardSentence([RULES[1]])).toBe('Send them your link. You get ₹150 when they pay for yearly Pro.');
  });
});

describe('the band says what is true for this host', () => {
  it.each([
    [{}, 'Know someone who should be paid before the session?'],
    [{ total: 1, pending: 1 }, 'One person joined with your link.'],
    [{ total: 2, pendingValue: 50 }, '₹50 is in review.'],
    [{ total: 2, earned: 150 }, '₹150 earned from your invites.'],
    [{ total: 3, earned: 150, pendingValue: 50 }, '₹150 earned. ₹50 more in review.'],
  ])('%j', (stats, words) => expect(headline(stats)).toBe(words));
  it('says who is not on Pro yet', () => {
    expect(subline({ total: 3, pending: 1, earned: 150 }, RULES)).toBe("3 people joined with your link. 1 of them isn't on Pro yet.");
    expect(subline({ total: 4, pending: 2, earned: 150 }, RULES)).toBe("4 people joined with your link. 2 of them aren't on Pro yet.");
    expect(subline({ total: 1, pending: 0, earned: 150 }, RULES)).toBe('One person joined with your link.');
  });
});

describe('each invite', () => {
  const at = '2026-12-23T05:00:00Z';
  it.each([
    [{ status: 'pending', created_at: at }, 1, 'Joined. Not on Pro yet.', ''],
    [{ status: 'qualified', referred_plan: 'premium', cadence: 'annual', reward_value: '150.00', created_at: at, release_at: '2099-01-04T05:00:00Z' }, 2, 'In review until 4 January.', '₹150'],
    [{ status: 'qualified', referred_plan: 'premium', reward_value: 50, created_at: at, release_at: '2020-01-04T05:00:00Z' }, 2, 'In review.', '₹50'],
    [{ status: 'rewarded', referred_plan: 'premium', cadence: 'monthly', reward_value: 50, created_at: at }, 3, 'Reward added to your balance.', '₹50'],
    [{ status: 'rejected', referred_plan: 'premium', reward_value: 50, created_at: at }, null, 'No reward for this invite.', ''],
  ])('%j', (r, done, status, value) => expect(inviteRow(r)).toMatchObject({ done, status, value }));
  it('is titled by its plan, or the day they joined', () => {
    expect(inviteRow({ status: 'rewarded', referred_plan: 'premium', cadence: 'annual', created_at: at }).title).toBe('Pro, yearly');
    expect(inviteRow({ status: 'pending', created_at: at }).title).toBe('Joined 23 Dec');
  });
});

it('the message that mentions Pro says the sender earns something', () => {
  for (const m of MESSAGES) if (/\bPro\b/.test(m.text)) expect(m.text).toMatch(/I get a small reward/);
});
