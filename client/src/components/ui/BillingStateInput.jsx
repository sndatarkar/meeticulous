import { useId, useLayoutEffect, useRef, useState } from "react";
import { INDIAN_STATES } from "../../lib/indianStates";

// Search field for the billing state. After 3 letters the only state that starts with
// them is picked by itself ("Mah" → Maharashtra); the part we added stays selected, so
// carrying on typing just replaces it. Two or more matches ("Utt") open a short list.
// The parent always gets (name, code): no code means nothing is picked yet.
const MIN = 3;
const lower = (s) => s.trim().toLowerCase();

const matchStates = (typed) => {
  const q = lower(typed);
  if (q.length < MIN) return { starts: [], all: [] };
  const starts = INDIAN_STATES.filter((s) => lower(s.name).startsWith(q));
  const words = INDIAN_STATES.filter((s) => !starts.includes(s) && lower(s.name).split(" ").some((w) => w.startsWith(q)));
  return { starts, all: [...starts, ...words] };
};

export default function BillingStateInput({ id, value, onChange, required = false, invalid = false, describedBy }) {
  const listId = useId();
  const inputRef = useRef(null);
  const selectFrom = useRef(null); // after an auto-pick: where the typed part ends
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const text = value || "";
  const picked = INDIAN_STATES.some((s) => lower(s.name) === lower(text));
  const matches = open && !picked ? matchStates(text).all.slice(0, 6) : [];
  const activeIndex = Math.min(active, matches.length - 1);

  useLayoutEffect(() => {
    if (selectFrom.current == null) return;
    inputRef.current?.setSelectionRange(selectFrom.current, text.length);
    selectFrom.current = null;
  }, [text]);

  const pick = ({ name, code }) => {
    setOpen(false);
    onChange(name, code);
  };

  const onType = (event) => {
    const typed = event.target.value;
    const deleting = /^delete/.test(event.nativeEvent?.inputType || "");
    setActive(0);
    const exact = INDIAN_STATES.find((s) => lower(s.name) === lower(typed));
    if (exact) {
      pick(exact);
      return;
    }
    const { starts } = matchStates(typed);
    // Never complete while deleting, or the letters could not be removed.
    if (starts.length === 1 && !deleting) {
      selectFrom.current = typed.length;
      pick(starts[0]);
      return;
    }
    setOpen(true);
    onChange(typed, "");
  };

  const onKeyDown = (event) => {
    if (event.key === "Escape") setOpen(false);
    if (!matches.length) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setActive((activeIndex + (event.key === "ArrowDown" ? 1 : -1) + matches.length) % matches.length);
    } else if (event.key === "Enter") {
      event.preventDefault();
      pick(matches[activeIndex]);
    }
  };

  return (
    <div className="relative w-full" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <div className="flex items-center gap-2">
        <input
          ref={inputRef}
          id={id}
          role="combobox"
          aria-expanded={matches.length > 0}
          aria-controls={listId}
          aria-autocomplete="both"
          aria-activedescendant={matches.length ? `${listId}-${activeIndex}` : undefined}
          aria-required={required}
          aria-invalid={invalid || undefined}
          aria-describedby={describedBy}
          placeholder="Type the first 3 letters"
          autoComplete="off"
          autoCapitalize="words"
          spellCheck={false}
          className="fb-input fb-input--sm"
          value={text}
          onFocus={(event) => { setOpen(true); event.target.select(); }}
          onChange={onType}
          onKeyDown={onKeyDown}
        />
        {picked && (
          <button type="button"
            onClick={() => { onChange("", ""); inputRef.current?.focus(); }}
            className="min-h-11 shrink-0 px-1 text-sm font-semibold text-[color:var(--profile-accent-ink,var(--mt-maroon))]">
            Change
          </button>
        )}
      </div>
      <ul id={listId} role="listbox" aria-label="Matching states" hidden={!matches.length}
        className="mt-state-list absolute left-0 right-0 top-full z-30 mt-1 max-h-72 overflow-y-auto rounded-md bg-white p-1.5 shadow-lg">
        {matches.map((state, i) => (
          <li
            key={state.code}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === activeIndex}
            className={`flex min-h-11 cursor-pointer items-center rounded-md px-3 text-[15px] text-ink hover:bg-blush ${i === activeIndex ? "bg-blush font-semibold" : ""}`}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => pick(state)}
          >
            {state.name}
          </li>
        ))}
      </ul>
    </div>
  );
}
