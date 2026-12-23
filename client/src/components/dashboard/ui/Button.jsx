import { forwardRef } from 'react';
import { cn } from './cn';

// Loop & Slot buttons: maroon fill, pill radius, warm-neutral never grey, outline/
// ghost tint pink on hover, 3px rose focus ring (applied in buttonClasses base).
const VARIANTS = {
  primary: 'bg-maroon text-white hover:bg-maroon-700 border-2 border-transparent',
  secondary: 'bg-white text-maroon border-2 border-maroon hover:bg-pink-100',
  outline: 'bg-transparent text-maroon border-2 border-maroon hover:bg-pink-100',
  ghost: 'bg-transparent text-maroon border-2 border-transparent hover:bg-pink-100',
  // Destructive actions are brand maroon, never the error red (founder call, 2026-12-23): the words say what is lost.
  danger: 'bg-maroon text-white hover:bg-maroon-700 active:bg-maroon-800 border-2 border-transparent',
  'danger-outline': 'bg-transparent text-maroon border-2 border-maroon hover:bg-pink-100',
};

const SIZES = {
  // Kept: rounded rectangles, not pills — hover fills and focus rings sit cleanly
  // on a 10-12px corner (founder call, 2026-11-25).
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-[10px]',
  md: 'h-10 px-4 text-sm gap-2 rounded-[12px]',
  lg: 'h-11 px-5 text-sm gap-2 rounded-[12px]',
  icon: 'h-10 w-10 p-0',
};

export function buttonClasses({ variant = 'primary', size = 'md', full = false, className = '' } = {}) {
  return cn(
    'inline-flex items-center justify-center font-semibold whitespace-nowrap transition select-none',
    'active:translate-y-px',
    'focus:outline-none focus-visible:ring-[3px] focus-visible:ring-rose focus-visible:ring-offset-2',
    'disabled:opacity-50 disabled:pointer-events-none',
    VARIANTS[variant] || VARIANTS.primary,
    SIZES[size] || SIZES.md,
    full && 'w-full',
    className,
  );
}

export const Button = forwardRef(function Button(
  { variant, size, full, className, type = 'button', children, ...props },
  ref,
) {
  return (
    <button ref={ref} type={type} className={buttonClasses({ variant, size, full, className })} {...props}>
      {children}
    </button>
  );
});

export default Button;
