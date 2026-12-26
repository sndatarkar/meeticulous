// ServiceCategoryCard — one bookable service on a /services/:profession SEO page.
// Soft card, hairline edge, no hard shadow and no lift (founder, 2026-12-24).
import { Link } from 'react-router-dom';
import { iconFor } from '../../config/professionIcons';

export default function ServiceCategoryCard({ service, profession }) {
  const Icon = iconFor(profession, service.icon);
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-[var(--border-1)] bg-white p-5">
      <div className="flex items-center gap-3">
        <span className="flex items-center justify-center w-10 h-10 rounded-md bg-blush">
          <Icon size={20} className="text-maroon" aria-hidden="true" />
        </span>
        <h3 className="font-heading text-[15px] font-bold text-ink leading-tight">{service.name}</h3>
      </div>
      <p className="text-[13px] text-muted leading-snug">{service.description}</p>
      <Link
        to={`/explore?category=${encodeURIComponent(profession)}&service=${encodeURIComponent(service.slug)}`}
        className="btn-primary mt-auto text-center text-[13px] px-4"
      >
        Find Professionals
      </Link>
    </div>
  );
}
