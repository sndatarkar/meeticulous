// The filters as a guest uses them: open one, pick an option.
import { fireEvent, screen, within } from '@testing-library/react';

export const filter = (name, scope = screen) => scope.getByRole('combobox', { name });
// '' while the filter is not set.
export const valueOf = (name, scope) => (filter(name, scope).hasAttribute('data-set') ? filter(name, scope).querySelector('.xs-value').textContent : '');
export const optionsOf = (name, scope) => {
  fireEvent.click(filter(name, scope));
  const labels = within(screen.getByRole('listbox', { name })).getAllByRole('option').map(option => option.textContent);
  fireEvent.click(filter(name, scope));
  return labels;
};
export const pick = (name, label, scope) => {
  fireEvent.click(filter(name, scope));
  fireEvent.click(within(screen.getByRole('listbox', { name })).getByRole('option', { name: label }));
};
