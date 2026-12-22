import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { GoalTip } from '../pages/TodayV2';

describe('GoalTip', () => {
  it.each([
    ['first_clients', 'Add the paid session people book after the free call.', 'Add a paid session', '/dashboard/services'],
    [null, 'Add the paid session people book after the free call.', 'Add a paid session', '/dashboard/services'],
    ['paid_upfront', 'Verify payouts so paid bookings reach your bank.', 'Verify now', '/dashboard/kyc'],
    ['fuller_week', 'Add a photo and a one-line intro so new people pick you.', 'Edit your page', '/dashboard/profile'],
  ])('%s', (goal, text, cta, to) => {
    const go = vi.fn();
    render(<GoalTip goal={goal} category="life-coach" go={go} onCopy={vi.fn()} />);
    expect(screen.getByText(text)).toBeTruthy();
    expect(screen.getByText('For coaches')).toBeTruthy();
    fireEvent.click(screen.getByText(cta));
    expect(go).toHaveBeenCalledWith(to);
  });
  it('no_back_and_forth copies the link; unknown profession = "For you"', () => {
    const go = vi.fn(); const onCopy = vi.fn();
    render(<GoalTip goal="no_back_and_forth" go={go} onCopy={onCopy} />);
    expect(screen.getByText('Put your booking link in your WhatsApp Business quick reply.')).toBeTruthy();
    expect(screen.getByText('For you')).toBeTruthy();
    fireEvent.click(screen.getByText('Copy booking link'));
    expect(onCopy).toHaveBeenCalled(); expect(go).not.toHaveBeenCalled();
  });
});
