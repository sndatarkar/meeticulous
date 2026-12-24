import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, it, expect } from 'vitest';
import TithiReply from '../TithiReply';

const show = (text) => render(<TithiReply text={text} />, { wrapper: MemoryRouter });

describe('TithiReply', () => {
  it('draws the opening "Nahi." line as Rupy\'s sticker, with the rest below it', () => {
    show('Nahi.\n\nStarter is free, though. See [pricing](/pricing).');
    expect(screen.getByRole('img', { name: /rupy/i })).toHaveAttribute('src', '/brand/mascots/25-rupy-free-call-sideeye.webp');
    expect(screen.getAllByText('Nahi.')).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'pricing' })).toBeInTheDocument();
  });

  it.each(['Nahi. Abhi ek slot mein ek hi guest.', 'Haan ji!\n\nNahi.\n\nBas itna.'])('no sticker for an ordinary reply: %s', (text) => {
    show(text);
    expect(screen.queryByRole('img')).toBeNull();
  });
});
