// Six boxes for a 6-character letter+digit code.
// Typing jumps forward, Backspace on an empty box steps back, arrows move,
// paste anywhere fills all six. Characters outside CODE_CHARS (0/O, 1/I/L,
// symbols) are ignored as typed, so they never become a wrong code.
// Calls onComplete(code) when the sixth character lands.
import { forwardRef, useImperativeHandle, useRef, useState } from 'react';
import { CODE_LENGTH, cleanCode } from './badgeModel';

const CodeBoxes = forwardRef(function CodeBoxes({ onComplete, disabled = false, status = '' }, ref) {
  const [chars, setChars] = useState(() => Array(CODE_LENGTH).fill(''));
  const boxes = useRef([]);
  const focus = (i) => boxes.current[Math.max(0, Math.min(CODE_LENGTH - 1, i))]?.focus();

  useImperativeHandle(ref, () => ({
    clear: () => { setChars(Array(CODE_LENGTH).fill('')); setTimeout(() => focus(0), 0); },
    focus: () => focus(chars.findIndex((c) => !c) === -1 ? CODE_LENGTH - 1 : chars.findIndex((c) => !c)),
  }));

  const fillFrom = (start, text) => {
    const add = cleanCode(text).slice(0, CODE_LENGTH - start);
    if (!add) return;
    const next = [...chars];
    for (let k = 0; k < add.length; k++) next[start + k] = add[k];
    setChars(next);
    const end = start + add.length;
    if (next.every(Boolean)) onComplete?.(next.join(''));
    else focus(end);
  };

  const onKeyDown = (i) => (e) => {
    if (e.key === 'Backspace') {
      e.preventDefault();
      const next = [...chars];
      if (next[i]) { next[i] = ''; setChars(next); } else if (i > 0) { next[i - 1] = ''; setChars(next); focus(i - 1); }
    } else if (e.key === 'ArrowLeft') { e.preventDefault(); focus(i - 1); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); focus(i + 1); }
  };

  return (
    <div className={`bdg-code${status ? ` is-${status}` : ''}`} role="group" aria-label="6-character code">
      {chars.map((c, i) => (
        <input
          key={i}
          ref={(el) => { boxes.current[i] = el; }}
          value={c}
          disabled={disabled}
          className={c ? 'is-filled' : ''}
          inputMode="text"
          autoCapitalize="characters"
          autoCorrect="off"
          spellCheck={false}
          autoComplete={i === 0 ? 'one-time-code' : 'off'}
          maxLength={CODE_LENGTH}
          aria-label={`Character ${i + 1} of ${CODE_LENGTH}`}
          onFocus={(e) => e.target.select()}
          onChange={(e) => {
            // A box may receive one char (typing) or many (autofill into box 1).
            const typed = e.target.value.replace(c, '') || e.target.value;
            fillFrom(i, typed);
          }}
          onKeyDown={onKeyDown(i)}
          onPaste={(e) => { e.preventDefault(); fillFrom(0, e.clipboardData.getData('text')); }}
        />
      ))}
    </div>
  );
});

export default CodeBoxes;
