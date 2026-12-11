import { describe, test, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import PassHero from '../PassHero';
import { passView } from '../../../utils/memberPass';

const host = { name: 'Shubham Datarkar', username: 'sndatarkar' };
const tier = { id: 't', name: 'Inner Circle', type: 'paid', price_inr: 599, price_inr_yearly: 5750, perks: ['Live Q&A', 'Private posts'], pass_colourway: 'emerald' };

describe('PassHero (tier page)', () => {
  test('one heading, host byline, description, every perk, badges and the buy block', () => {
    const view = passView({ tier, program: { pass_family: 'stamp' }, host });
    const { container } = render(
      <MemoryRouter>
        <PassHero view={view} description="The vault." badges={['Popular', '3 of 15 left']} buy={<button type="button">Join Inner Circle</button>} headingId="h" />
      </MemoryRouter>,
    );
    const hero = container.querySelector('.ph');
    expect(hero.getAttribute('data-pass')).toBe('stamp-emerald');
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Inner Circle');
    expect(within(hero).getByRole('link', { name: 'by Shubham Datarkar' }).getAttribute('href')).toBe('/sndatarkar');
    expect(within(hero).getByText('The vault.')).toBeTruthy();
    expect([...hero.querySelectorAll('.ph-perks li')].map((li) => li.textContent)).toEqual(['Live Q&A', 'Private posts']);
    expect(within(hero).getByText('3 of 15 left')).toBeTruthy();
    expect(within(hero.querySelector('.ph-buy')).getByRole('button', { name: 'Join Inner Circle' })).toBeTruthy();
    expect(within(hero).queryByText('Preview')).toBeNull();
  });
});
