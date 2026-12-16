import { useState } from "react";
import { INDIAN_STATES } from "../../lib/indianStates";

export default function BillingStateInput({ id, value, onChange, required = false }) {
  const [open, setOpen] = useState(false);
  const query = value.trim().toLowerCase();
  const matches = open && query.length >= 3
    ? INDIAN_STATES.filter(({ name }) => name.toLowerCase().includes(query))
    : [];

  return (
    <div className="relative" onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }} onKeyDown={(event) => {
      if (event.key === "Escape") setOpen(false);
    }}>
      <input
        id={id}
        placeholder="Start typing your state…"
        autoComplete="off"
        className="fb-input fb-input--sm"
        aria-required={required}
        value={value}
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          const typed = event.target.value;
          const hit = INDIAN_STATES.find(({ name }) => name.toLowerCase() === typed.trim().toLowerCase());
          setOpen(true);
          onChange(hit?.name ?? typed, hit?.code ?? "");
        }}
      />
      {matches.length > 0 && (
        <ul className="absolute left-0 right-0 top-full z-30 mt-1 max-h-56 overflow-y-auto rounded-lg border border-gray-100 bg-white py-1 shadow-lg">
          {matches.map(({ name, code }) => (
            <li key={code}>
              <button
                type="button"
                className="block w-full px-3 py-1.5 text-left text-sm hover:bg-gray-50"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  onChange(name, code);
                  setOpen(false);
                }}
              >
                {name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
