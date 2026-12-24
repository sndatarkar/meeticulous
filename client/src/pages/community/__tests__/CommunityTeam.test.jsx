import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { expect, test, vi } from 'vitest';

vi.mock('../../../components/common/Seo', () => ({ default: () => null }));
import CommunityTeam from '../CommunityTeam';

test('says Tithi is an AI, in the intro and on the card, and never counts Tithi as a person', () => {
  render(<MemoryRouter><CommunityTeam /></MemoryRouter>);
  expect(screen.getByText('The team that keeps the Circle warm, one of us an AI. Say hi any time, we read everything.')).toBeTruthy();
  expect(screen.queryByText(/The people who/)).toBeNull();

  const tithi = screen.getByRole('link', { name: /Tithi/ });
  expect(tithi.textContent).toContain('AI community manager');
  expect(tithi.getAttribute('href')).toBe('/community/tithi');
  expect(tithi.querySelector('img').getAttribute('src')).toBe('/images/team/tithi.webp');

  const founder = screen.getByRole('link', { name: /Shubham Datarkar/ });
  expect(founder.textContent).toContain('Founder');
  expect(founder.textContent).not.toContain('AI');
});
