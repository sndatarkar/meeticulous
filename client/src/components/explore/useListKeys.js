import { useRef } from 'react';

// Keyboard for a select-only combobox (ARIA APG): focus stays on the trigger, the
// options are pointed at. `open(index)` and `close()` are told they came from a key,
// because keyboard actions never animate. `typing`: the focus is in the menu's search box,
// which keeps letters, Space, Home and End for itself.
export default function useListKeys({ typing = false, options, isOpen, active, setActive, open, close, choose, selected }) {
  const typed = useRef({ text: '', timer: null });
  const last = options.length - 1;

  const find = (char) => {
    clearTimeout(typed.current.timer);
    typed.current.text += char.toLowerCase();
    typed.current.timer = setTimeout(() => { typed.current.text = ''; }, 600);
    return options.findIndex(option => option.label.toLowerCase().startsWith(typed.current.text));
  };

  return event => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const { key } = event;
    const character = key.length === 1 && key !== ' ';
    if (!isOpen) {
      if (!['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(key) && !character) return;
      event.preventDefault();
      const hit = character ? find(key) : -1;
      open(hit > -1 ? hit : Math.max(0, selected), character ? key : '');
      return;
    }
    const moves = {
      ArrowDown: Math.min(last, active + 1), ArrowUp: Math.max(0, active - 1), Home: 0, End: last,
    };
    if (typing && (character || key === ' ' || key === 'Home' || key === 'End')) return;
    if (key in moves) { event.preventDefault(); setActive(moves[key]); }
    else if (key === 'Enter' || key === ' ') { event.preventDefault(); if (options[active]) choose(options[active].value); }
    else if (key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(); }
    else if (key === 'Tab') close();
    else if (character) { const hit = find(key); if (hit > -1) setActive(hit); }
  };
}
