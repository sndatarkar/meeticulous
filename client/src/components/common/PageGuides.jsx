import { Link, useLocation } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { PAGE_GUIDES } from "../../data/pageGuides";

// /for/* and /features/* pages render <PageGuides /> themselves, directly above
// their FAQ (the /for pages also draw their own footer, so an App-level mount
// landed BELOW it). App skips these routes to avoid a double render.
export const GUIDES_IN_PAGE = /^\/(for|features)\//;

/**
 * "Guides" strip on product, tool, profession and glossary pages that have an
 * entry in PAGE_GUIDES. App mounts it above the footer for most routes; /for and
 * /features place it above their FAQ. Renders nothing on unmapped routes.
 */
export default function PageGuides({ pathname, titleSizeClassName = "text-2xl" }) {
  const location = useLocation();
  const path = (pathname ?? location.pathname).replace(/\/+$/, "");
  let guides = PAGE_GUIDES[path];
  if (!guides?.length) return null;
  // Feature pages show at most 3 guides.
  if (/^\/features\//.test(path)) guides = guides.slice(0, 3);

  return (
    <section aria-labelledby="page-guides-title" className="bg-canvas px-5 py-14 sm:px-8">
      <div className="mx-auto max-w-6xl">
        <h2 id="page-guides-title" className={`font-heading ${titleSizeClassName} font-extrabold text-ink`}>Guides</h2>
        <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {guides.map((g) => (
            <li key={g.to || g.slug}>
              <Link
                to={g.to || `/blog/${g.slug}`}
                className="group flex h-full items-start justify-between gap-3 rounded-[24px] border border-black/5 bg-white p-5 shadow-[0_8px_30px_rgba(26,26,26,0.04)] transition-colors hover:border-primary/30 hover:no-underline"
              >
                <span className="font-heading text-[15px] font-bold leading-snug text-ink">{g.title}</span>
                <ArrowRight size={16} className="mt-0.5 flex-shrink-0 text-primary-cta transition group-hover:translate-x-0.5" />
              </Link>
            </li>
          ))}
        </ul>
        {/^\/features\//.test(path) && (
          <p className="mt-6 max-w-3xl text-[15px] leading-relaxed text-muted">
            The same page can take{" "}
            <Link to="/features/online-scheduling" className="font-semibold text-primary-cta">appointments</Link> and sell{" "}
            <Link to="/features/digital-products" className="font-semibold text-primary-cta">digital products</Link>,{" "}
            <Link to="/features/courses" className="font-semibold text-primary-cta">courses</Link> and{" "}
            <Link to="/features/memberships" className="font-semibold text-primary-cta">memberships</Link>. See{" "}
            <Link to="/features" className="font-semibold text-primary-cta">all features</Link>.
          </p>
        )}
      </div>
    </section>
  );
}
