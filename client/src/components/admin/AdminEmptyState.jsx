// Shared empty state for admin stub pages
import Ic from './Ic';
import { IC } from './icons';

const AdminEmptyState = ({
  icon,
  title,
  description,
  ctaLabel,
  ctaHref,
  ctaOnClick,
  badge,         // e.g. "Coming Soon"
  children,
}) => (
  <div className="adm-card rounded-md">
    <div className="flex flex-col items-center justify-center py-20 px-6 text-center">
      {badge && (
        <span className="adm-badge adm-badge-neutral mb-5">
          <Ic d={IC.lock} size={10} />
          {badge}
        </span>
      )}
      <div className="w-16 h-16 rounded-2xl flex items-center justify-center mb-5 adm-badge-neutral">
        {icon && <Ic d={icon} size={26} />}
      </div>
      <h2 className="text-base font-bold adm-t1 mb-2">{title}</h2>
      <p className="text-sm adm-t3 max-w-md leading-relaxed mb-6">{description}</p>
      {children}
      {ctaLabel && (ctaHref ? (
        <a href={ctaHref}
          className="btn inline-flex items-center gap-2 px-5 py-2.5 bg-maroon text-white text-sm font-semibold hover:bg-maroon-700 transition-colors">
          <Ic d={IC.plus} size={14} />
          {ctaLabel}
        </a>
      ) : (
        <button onClick={ctaOnClick}
          className="btn inline-flex items-center gap-2 px-5 py-2.5 bg-maroon text-white text-sm font-semibold hover:bg-maroon-700 transition-colors">
          <Ic d={IC.plus} size={14} />
          {ctaLabel}
        </button>
      ))}
    </div>
  </div>
);

export default AdminEmptyState;
