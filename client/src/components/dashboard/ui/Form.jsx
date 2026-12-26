import { forwardRef, createContext, useContext } from 'react';
import { cn } from './cn';
import MeetDropdown from '../../ui/MeetDropdown';
import { optionsFromChildren } from '../../ui/selectChildren';
import { FieldError, useFieldError } from './fieldErrors';

// Minimalist: a clean bottom border instead of a full frame, transparent, no
// ring — paired with a label above (see Label / FormField). Matches the
// user-facing form style (.fb-input).
const fieldBase =
  'block w-full border-solid border-x-0 border-t-0 border-b-[1.5px] rounded-none border-neutral-300 bg-transparent text-sm text-neutral-900 placeholder:text-neutral-400 transition-colors ' +
  'focus:border-primary focus:outline-none focus:shadow-none ' +
  'disabled:cursor-not-allowed disabled:text-neutral-400';

// Opt-in Kept look (dashboard_v2 pages): a filled cream field with a 12px
// radius and the rose focus ring, instead of the underline. A page wraps its
// form in <FieldStyle.Provider value="filled">; everything else keeps the
// underline, so no existing screen changes.
export const FieldStyle = createContext('line');
const filledBase =
  'block w-full rounded-[12px] border-0 bg-cream text-[14.5px] text-ink placeholder:text-faint transition-colors ' +
  'focus:bg-white focus:outline-none focus:ring-[3px] focus:ring-rose ' +
  'disabled:cursor-not-allowed disabled:opacity-60';

// Inside <FieldErrors>, a field with an id knows its own error.
const useInvalid = (id, invalid) => {
  const error = useFieldError(id);
  return [invalid || !!error, error && { 'aria-invalid': true, 'aria-describedby': `${id}-error` }];
};

export const Input = forwardRef(function Input({ className = '', invalid = false, ...props }, ref) {
  const [bad, aria] = useInvalid(props.id, invalid);
  const filled = useContext(FieldStyle) === 'filled';
  return (
    <input
      ref={ref}
      className={filled
        ? cn(filledBase, 'h-11 px-3.5', bad && 'ring-[3px] ring-red-300', className)
        : cn(fieldBase, 'h-10 px-0.5', bad && 'border-red-400 focus:border-red-500', className)}
      {...aria}
      {...props}
    />
  );
});

export const Textarea = forwardRef(function Textarea({ className = '', invalid = false, rows = 4, ...props }, ref) {
  const [bad, aria] = useInvalid(props.id, invalid);
  const filled = useContext(FieldStyle) === 'filled';
  return (
    <textarea
      ref={ref}
      rows={rows}
      className={filled
        ? cn(filledBase, 'px-3.5 py-3', bad && 'ring-[3px] ring-red-300', className)
        : cn(fieldBase, 'px-0.5 py-2', bad && 'border-red-400', className)}
      {...aria}
      {...props}
    />
  );
});

// Branded dropdown: wraps MeetDropdown but keeps this component's native-<select>
// API — <option> children and an event-shaped onChange — so no caller changes.
// A native select's value is always a string, so we stringify to match, and the
// onChange handler still receives { target: { value, name } }.
export const Select = forwardRef(function Select(
  { className = '', invalid = false, children, value, onChange, name, id, disabled, ...props },
  _ref,
) {
  const [bad] = useInvalid(id, invalid);
  return (
    <MeetDropdown
      id={id}
      name={name}
      disabled={disabled}
      ariaLabel={props['aria-label']}
      className={cn(bad && 'mt-dd--invalid', className)}
      value={value == null ? '' : String(value)}
      onChange={(v) => onChange?.({ target: { value: v, name } })}
      options={optionsFromChildren(children)}
    />
  );
});

export function Label({ htmlFor, required, children, className = '' }) {
  const filled = useContext(FieldStyle) === 'filled';
  return (
    <label htmlFor={htmlFor} className={cn(filled ? 'mb-1.5 block text-[13.5px] font-semibold text-ink' : 'mb-1.5 block text-sm font-medium text-neutral-700', className)}>
      {children}
      {required && <span className="ml-0.5 text-red-500">*</span>}
    </label>
  );
}

export function FormField({ label, htmlFor, required, hint, error, children, className = '' }) {
  const found = useFieldError(htmlFor);
  const text = error || found;
  return (
    <div className={cn('mb-4', className)}>
      {label && (
        <Label htmlFor={htmlFor} required={required}>
          {label}
        </Label>
      )}
      {children}
      {text ? (
        <FieldError id={htmlFor} message={text} />
      ) : hint ? (
        <p className="mt-1 text-xs text-neutral-500">{hint}</p>
      ) : null}
    </div>
  );
}

export default FormField;
