// client/src/components/admin/ui/FilterBar.jsx
// The boxed strip that holds a page's search and filters, above its table.
import Ic from '../Ic';
import { IC } from '../adminNav';

export const SearchBox = ({ value, onChange, placeholder = 'Search', className = '', ...rest }) => (
  <label className={`relative block min-w-0 ${className}`}>
    <span className="sr-only">{placeholder}</span>
    <Ic d={IC.search} size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 adm-t3" />
    <input type="search" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder}
      className="h-9 w-full sm:!min-h-0 rounded-[var(--radius-input)] border adm-border bg-[var(--adm-bg)] pl-9 pr-3 text-[13px] adm-t1 adm-focus" {...rest} />
  </label>
);

const FilterBar = ({ children, className = '' }) => (
  <div className={`adm-card mb-4 flex flex-wrap items-center gap-3 rounded-md p-3 ${className}`}>{children}</div>
);
export default FilterBar;
