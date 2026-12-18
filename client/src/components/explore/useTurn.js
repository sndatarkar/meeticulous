// Remembers what `value` was before it last changed, so the old one can leave as the new one
// arrives. `turn` counts the changes: use it as a key.
import { useState } from 'react';

export default function useTurn(value) {
  const [state, setState] = useState({ now: value, old: null, turn: 0 });
  if (value === state.now) return state;
  const next = { now: value, old: state.now, turn: state.turn + 1 };
  setState(next);
  return next;
}
