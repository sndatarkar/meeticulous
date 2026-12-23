import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import OpenRoles from '../OpenRoles';
import { jobs } from '../careersContent';

const openAll = () => jobs.forEach((j) => { j.status = 'open'; });
afterEach(() => jobs.forEach((j) => { j.status = 'closed'; }));


describe('Open role cards', () => {
  it('shows role details and an apply action linked to the actual role', () => {
    openAll();
    render(<MemoryRouter><OpenRoles /></MemoryRouter>);
    const card = screen.getByRole('article', { name: 'Digital Marketeer' });
    expect(within(card).getByRole('link', { name: 'Apply now' }).getAttribute('href')).toBe('/careers/digital-marketeer');
    expect(within(card).getByText('₹6–9 LPA')).toBeTruthy();
    expect(within(card).getByText('Full-time')).toBeTruthy();
  });

  it('omits company dates and save controls', () => {
    openAll();
    render(<MemoryRouter><OpenRoles /></MemoryRouter>);
    expect(screen.queryByRole('button', { name: /save/i })).toBeNull();
    expect(screen.queryByText('Meeticulous')).toBeNull();
    expect(document.querySelector('#open-roles time')).toBeNull();
  });

  it('says so when no role is open, with the address to write to', () => {
    render(<MemoryRouter><OpenRoles /></MemoryRouter>);
    expect(screen.queryByRole('article')).toBeNull();
    expect(screen.getByText(/no open roles right now/i)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'team@meeticulous.com' }).getAttribute('href')).toBe('mailto:team@meeticulous.com');
  });
});
