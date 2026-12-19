import './footerFade.css';

// Bottom-of-section overlay that blends a profession page's final section into
// the site footer. Put it first inside a `relative overflow-hidden` section whose
// content wrappers are `relative`, and add `ft-fade-pad` to that section.
export default function FooterFade() {
  return <div aria-hidden="true" className="ft-fade" />;
}
