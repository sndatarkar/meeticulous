import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const track = vi.hoisted(() => vi.fn());
vi.mock('../../services/analytics', async () => ({
  ...(await vi.importActual('../../services/analytics/events')),
  analytics: { track },
}));

import MessageCard from '../../components/common/MessageCard';
import RateCalculator from '../../components/blog/RateCalculator';

beforeEach(() => track.mockClear());

describe('MessageCard', () => {
  it('copies the exact message, says so, and counts it', async () => {
    const writeText = vi.fn().mockResolvedValue();
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    render(<ul><MessageCard title="Due today" text={'नमस्ते [Name],\n₹[amount]'} lang="hi" /></ul>);
    expect(screen.getByText(/नमस्ते/)).toHaveAttribute('lang', 'hi');
    fireEvent.click(screen.getByRole('button', { name: 'Copy: Due today' }));
    await waitFor(() => expect(screen.getByText('Copied')).toBeInTheDocument());
    expect(writeText).toHaveBeenCalledWith('नमस्ते [Name],\n₹[amount]');
    expect(track).toHaveBeenCalledWith('template_copied', expect.objectContaining({ title: 'Due today' }));
  });
});

describe('RateCalculator', () => {
  it('starts on the worked example and follows the numbers', () => {
    render(<RateCalculator preset="trainer" />);
    expect(screen.getByText('₹818')).toBeInTheDocument();
    expect(screen.getByText('Charge ₹900')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Paid sessions a month'), { target: { value: '54' } });
    expect(screen.getByText('₹1,000')).toBeInTheDocument();
  });
  it('counts one use, never the figures typed', () => {
    render(<RateCalculator preset="tutor" />);
    const income = screen.getByLabelText(/Income you want/);
    fireEvent.change(income, { target: { value: '50000' } });
    fireEvent.change(income, { target: { value: '51000' } });
    expect(track.mock.calls).toEqual([['rate_calculator_used', { preset: 'tutor' }]]);
  });
  it('asks for numbers instead of showing a wrong rate when a box is empty', () => {
    render(<RateCalculator preset="consultant" />);
    fireEvent.change(screen.getByLabelText('Hours you are paid for a month'), { target: { value: '' } });
    expect(screen.getByText(/at least 1 paid hour/)).toBeInTheDocument();
  });
  it('renders nothing for an unknown preset', () => {
    const { container } = render(<RateCalculator preset="nope" />);
    expect(container).toBeEmptyDOMElement();
  });
});
