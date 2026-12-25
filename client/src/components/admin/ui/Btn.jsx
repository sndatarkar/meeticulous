// client/src/components/admin/ui/Btn.jsx
import Ic from '../Ic';
import { IC } from '../adminNav';

const VARIANTS = {
  primary: 'bg-maroon text-white hover:bg-maroon-700 active:translate-y-px',
  outline: 'adm-card adm-t1 adm-hoverable active:translate-y-px',
  ghost:   'adm-t2 adm-hoverable active:translate-y-px',
  danger:  'bg-maroon text-white hover:bg-maroon-700 active:bg-maroon-800 active:translate-y-px', // maroon, not error red
};

const Btn = ({ variant = 'primary', size = 'md', icon, children, className = '', ...rest }) => (
  <button
    className={`inline-flex items-center justify-center gap-2 rounded-[12px] font-semibold transition-colors
      adm-focus
      disabled:opacity-50 disabled:cursor-not-allowed
      ${size === 'sm' ? 'px-3 py-1.5 text-[13px] sm:!min-h-[34px]' : 'px-4 py-2.5 text-sm'}
      ${VARIANTS[variant]} ${className}`}
    {...rest}
  >
    {/* `icon` is an IC key ("ban", "tag"…). Passing the key straight to <Ic d>
        renders <path d="ban" />, which draws nothing — every Btn icon in the
        admin was silently invisible. Raw path data still works. */}
    {icon && <Ic d={IC[icon] || icon} size={size === 'sm' ? 13 : 15} />}
    {children}
  </button>
);
export default Btn;
