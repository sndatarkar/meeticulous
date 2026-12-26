import { describe, test, expect, afterEach } from 'vitest';
import { useState } from 'react';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { tabKeys } from '../tabKeys';

afterEach(cleanup);

function Tabs() {
  const [active, setActive] = useState(0);
  return (
    <div role="tablist">
      {['A', 'B', 'C'].map((name, i) => (
        <button key={name} type="button" role="tab" aria-selected={i === active} {...tabKeys(i, active, 3, setActive)}>{name}</button>
      ))}
    </div>
  );
}
const selected = () => screen.getAllByRole('tab').find((t) => t.getAttribute('aria-selected') === 'true').textContent;

describe('tabKeys', () => {
  test('arrows, Home and End select and focus a tab, wrapping at the ends', () => {
    render(<Tabs />);
    screen.getByText('A').focus();
    for (const [key, name] of [['ArrowRight', 'B'], ['End', 'C'], ['ArrowRight', 'A'], ['ArrowLeft', 'C'], ['Home', 'A']]) {
      fireEvent.keyDown(document.activeElement, { key });
      expect(selected()).toBe(name);
      expect(document.activeElement.textContent).toBe(name);
    }
  });

  test('only the selected tab is a Tab stop', () => {
    render(<Tabs />);
    expect(screen.getAllByRole('tab').map((t) => t.tabIndex)).toEqual([0, -1, -1]);
  });
});
