import { createContext, useContext, useState } from 'react';
import { flushSync } from 'react-dom';
import toast from 'react-hot-toast';

// An error about one field sits right under it, never in a pop-up (founder, 2026-12-25).
//
//   const fields = useFieldErrors(() => ({ 'crs-title': !form.title.trim() && 'Enter a course title.' }));
//   const save = (e) => { e.preventDefault(); if (fields.stop(e.currentTarget)) return; … };
//   <FieldErrors value={fields}><form onSubmit={save} noValidate onInput={fields.onInput}>…
//
// Keys are the fields' DOM ids. Inside <FieldErrors>, FormField, Input, Textarea and Select with that id
// show the error by themselves; anything else gets a <FieldError id="…" /> after it.
const Context = createContext(null);
export const FieldErrors = Context.Provider;
export const useFieldError = (id) => useContext(Context)?.error(id) || '';

const EDITABLE = 'input:not([type="hidden"]):not([type="file"]), textarea, [contenteditable="true"]';
const usable = (el) => !el.disabled;
const focusable = (el) => {
  if (el.matches(`${EDITABLE}, button, select`)) return el;
  const boxes = [...el.querySelectorAll(EDITABLE)].filter(usable);
  return boxes.find((b) => !b.value) || [...el.querySelectorAll('button')].filter(usable)[0] || boxes[0];
};

export default function useFieldErrors(problems) {
  const [asked, setAsked] = useState([]); // the fields that were wrong at the last try; quiet before it
  const [told, setTold] = useState({}); // { id: text } from the browser or the server, until that field is edited
  let now; // worked out at most once per render
  const all = () => (now ??= problems());

  const error = (id) => (id && ((asked.includes(id) && all()[id]) || told[id])) || '';
  const goTo = (ids) => {
    const found = ids.map((id) => document.getElementById(id)).filter(Boolean)
      .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    if (!found.length) return false;
    const target = focusable(found[0]) || found[0];
    target.scrollIntoView?.({ block: 'center' }); // clear of a pinned Save button
    target.focus({ preventScroll: true });
    return true;
  };

  return {
    error,
    /** For a plain input: <input {...fields.mark('acct-name')} />. */
    mark: (id) => ({ id, ...(error(id) && { 'aria-invalid': true, 'aria-describedby': `${id}-error` }) }),
    /** True when something is wrong: every error is then shown and the first field has the focus. */
    stop: (form) => {
      const mine = all();
      const ids = Object.keys(mine).filter((id) => mine[id]);
      // noValidate turned the browser's own checks off (min, max, link…): say those under the field too.
      const rest = {};
      for (const el of form?.elements || []) {
        if (el.id && !mine[el.id] && el.willValidate && !el.validity.valid) rest[el.id] = el.validationMessage || 'Check this field.';
      }
      flushSync(() => { setAsked(ids); setTold(rest); }); // drawn before the scroll, which must leave room for it
      const wrong = [...ids, ...Object.keys(rest)];
      if (!wrong.length) return false;
      if (!goTo(wrong)) toast.error(mine[wrong[0]] || rest[wrong[0]]); // its field is switched off: never fail silently
      return true;
    },
    /** A 422 names its fields: { errors: [{ field, message }] }. False when none of them is on this form. */
    server: (err, idOf) => {
      const list = (err?.response?.data?.errors || []).filter((x) => idOf[x.field] && document.getElementById(idOf[x.field]));
      if (!list.length) return false;
      flushSync(() => setTold(Object.fromEntries(list.map((x) => [idOf[x.field], x.message]))));
      return goTo(list.map((x) => idOf[x.field]));
    },
    onInput: (e) => {
      const { id } = e.target;
      if (told[id]) setTold(({ [id]: _fixed, ...others }) => others);
    },
    clear: () => { setAsked([]); setTold({}); },
  };
}

/** `message` is only needed outside <FieldErrors>. */
export function FieldError({ id, message, className = 'mt-1' }) {
  const found = useFieldError(id);
  const text = message ?? found;
  return text ? <p id={id && `${id}-error`} className={`mb-0 text-xs text-error-fg ${className}`}>{text}</p> : null;
}
