import { useRef, useState } from 'react';
import { errorMessage } from '../../utils/toastError';
import './otpSlots.css';

// How long each answer takes to read: the shake, and six slots turning green one by one.
export const OTP_BAD_MS = 500;
export const OTP_GOOD_MS = 750;

/**
 * The boxes' answer to a code, for every screen that checks one: `<OtpSlots answer={answer} />`.
 * `good()` once the server accepted the code, `bad(err)` when the call failed: both resolve when
 * the answer has been read. `bad` puts the reason under the boxes (never in a pop-up) until the
 * next digit, and shakes only when the server turned the code down, not when the network or the
 * server failed. Pass `shake` when one call checks more than the code. Green stays until `clear()`.
 */
export function useOtpAnswer() {
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const show = (next, ms) => { setStatus(next); return new Promise((done) => { setTimeout(done, ms); }); };
  return {
    status,
    error,
    good: () => { setError(''); return show('good', OTP_GOOD_MS); },
    bad: async (err, shake = !!err?.response && !(err.response.status >= 500)) => {
      setError(errorMessage(err));
      if (shake) await show('bad', OTP_BAD_MS);
      setStatus('');
    },
    clear: () => { setStatus(''); setError(''); },
  };
}

/**
 * OTP entry rendered as separate digit slots (Loop & Slot).
 *
 * Deliberately ONE real <input> behind the boxes, not six inputs: the boxes are
 * presentation only, so the component keeps the exact contract the callers and
 * their tests rely on — a single `value` string, one `onChange(e)` with
 * `e.target.value`, native paste, `.value` readback, and placeholder/label/id
 * passthrough. Native `autoComplete="one-time-code"` gives mobile OTP autofill
 * for free. Callers still own filtering/slicing and auto-submit.
 *
 * `answer` (useOtpAnswer): a wrong code turns the slots red and shakes them once, an accepted one
 * turns them green one by one, and the reason a code failed sits right under them.
 *
 * ponytail: fake slots over one input, not a 6-input rewrite — same reason the
 * auth/booking OTP tests pass unchanged.
 */
export default function OtpSlots({
  value = '',
  onChange,
  length = 6,
  id,
  placeholder,
  autoFocus = false,
  disabled = false,
  'aria-label': ariaLabel,
  className = '',
  answer,
}) {
  const { status = '', error = '' } = answer || {};
  const inputRef = useRef(null);
  const [focused, setFocused] = useState(false);
  const digits = value.split('').slice(0, length);
  const activeIndex = Math.min(digits.length, length - 1);

  return (<>
    <div
      className={`relative ${className}`}
      onClick={() => inputRef.current?.focus()}
    >
      {/* Real input: transparent, full-area, source of truth for every caller + test.
          The `!` classes beat the app-wide text-field border and focus ring: the six slots are
          the only frame, never a border around the group (BRAND_RULES). The placeholder is
          see-through too: drawn as one string, it ran across the first two slots. */}
      <input
        ref={inputRef}
        id={id}
        aria-label={ariaLabel}
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={length}
        autoFocus={autoFocus}
        disabled={disabled}
        placeholder={placeholder}
        value={value}
        onChange={(e) => { if (error) answer.clear(); onChange(e); }}
        aria-invalid={error ? true : undefined}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        className="absolute inset-0 w-full h-full !border-0 !bg-transparent !shadow-none !outline-none text-transparent placeholder:!text-transparent caret-transparent z-10 disabled:cursor-not-allowed"
      />
      {/* Display boxes (presentation only). */}
      <div className={`otp-slots flex justify-center gap-2 sm:gap-3 ${status ? `is-${status}` : ''}`} aria-hidden="true">
        {Array.from({ length }).map((_, i) => {
          const filled = i < digits.length;
          const isActive = focused && !disabled && i === activeIndex;
          return (
            <div
              key={i}
              style={{ '--slot': i }}
              className={[
                'flex items-center justify-center',
                'flex-1 min-w-0 max-w-11 h-14 sm:max-w-12 sm:h-16 rounded-lg border-2 transition-colors duration-150',
                'font-display text-2xl text-ink tabular-nums',
                disabled ? 'bg-blush/40 border-blush' : 'bg-cream',
                isActive
                  ? 'border-maroon ring-2 ring-rose'
                  : filled
                    ? 'border-maroon/40'
                    : 'border-blush',
              ].join(' ')}
            >
              {filled ? digits[i] : ''}
            </div>
          );
        })}
      </div>
    </div>
    {error && <p role="alert" className="mb-0 mt-3 text-center text-sm text-error-fg">{error}</p>}
  </>);
}
