import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import AuthorChip from '../AuthorChip';

const author = { display_name: 'Ravi', profile_url: '/ravi', role: 'host' };
const collab = (over) => ({ id: 'a', display_name: 'Ava', profile_url: '/ava', ...over });
const r = (ui) => render(<MemoryRouter>{ui}</MemoryRouter>);

it('links each collaborator next to the author', () => {
  r(<AuthorChip author={author} collaborators={[collab(), collab({ id: 'b', display_name: 'Bo', profile_url: '/bo' })]} />);
  expect(screen.getByRole('link', { name: 'Ava' })).toHaveAttribute('href', '/ava');
  expect(screen.getByRole('link', { name: 'Bo' })).toHaveAttribute('href', '/bo');
});

it('renders no collaborator row when empty', () => {
  r(<AuthorChip author={author} />);
  expect(screen.queryByRole('link', { name: 'Ava' })).not.toBeInTheDocument();
});

it('renders a collaborator without a profile as plain text, not a link', () => {
  r(<AuthorChip author={author} collaborators={[collab({ profile_url: null, display_name: 'Guesty' })]} />);
  expect(screen.getByText('Guesty')).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: 'Guesty' })).not.toBeInTheDocument();
});

it('collaboration header: no @handle, co-author and time share the second line', () => {
  const { container } = r(<AuthorChip author={author} meta="17m ago" collaborators={[collab()]} />);
  expect(screen.queryByText('@ravi')).not.toBeInTheDocument();
  const line2 = container.querySelector('.mt-identity__line2');
  expect(line2.contains(screen.getByRole('link', { name: 'Ava' }))).toBe(true);
  expect(line2.contains(screen.getByText('17m ago'))).toBe(true);
  expect(line2.contains(screen.getByRole('link', { name: 'Ravi' }))).toBe(false);
});

const avatars = (c) => [...c.querySelectorAll('.mt-avatar-pair .mt-avatar')];

it('no collaborators: single avatar on one line, handle kept, headline and action ignored', () => {
  const { container } = r(<AuthorChip author={{ ...author, headline: 'Coach' }} meta="1d ago" action={<button type="button">Menu</button>} />);
  expect(container.querySelector('.mt-avatar-pair')).toBeNull();
  expect(container.querySelectorAll('.mt-avatar')).toHaveLength(1);
  expect(screen.getByText('@ravi')).toBeInTheDocument();
  expect(screen.queryByText('Coach')).not.toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Menu' })).not.toBeInTheDocument();
});

it('one collaborator: author avatar first, headline, menu on the author line', () => {
  const { container } = r(<AuthorChip author={{ ...author, headline: 'Coach' }} action={<button type="button">Menu</button>} collaborators={[collab({ avatar_url: 'ava.png' })]} />);
  const [first, second, ...rest] = avatars(container);
  expect(rest).toHaveLength(0);
  expect(first.textContent).toBe('R');
  expect(second.querySelector('img')).toHaveAttribute('src', 'ava.png');
  expect(container.querySelector('.mt-avatar-pair')).toHaveAttribute('aria-hidden', 'true');
  expect(container.querySelector('.mt-identity__headline').textContent).toBe('Coach');
  expect(container.querySelector('.mt-identity').contains(screen.getByRole('button', { name: 'Menu' }))).toBe(true);
});

it('two collaborators: three avatars with initials fallback, "with A and B", no empty headline line', () => {
  const { container } = r(<AuthorChip author={author} collaborators={[collab(), collab({ id: 'b', display_name: 'Bo Li', profile_url: '/bo' })]} />);
  expect(avatars(container).map((a) => a.textContent)).toEqual(['R', 'A', 'BL']);
  expect(container.querySelector('.mt-avatar-pair--3')).not.toBeNull();
  expect(container.querySelector('.mt-identity__line2').textContent).toBe('withAvaandBo Li');
  expect(container.querySelector('.mt-identity__headline')).toBeNull();
});
