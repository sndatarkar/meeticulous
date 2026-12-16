import { useEffect, useRef } from 'react';
import { SectionNavIcon } from '../service/ServiceDetailLoopParts';
import '../../styles/service-detail-upgrade.css';

export default function DetailSectionNav({ id, label = 'Sections', sections, activeSection, onSelect, motionOK }) {
  const sectionNavRef = useRef(null);
  const sectionLinkRefs = useRef({});

  // Keep the active section pill centered horizontally inside the sticky nav.
  useEffect(() => {
    const nav = sectionNavRef.current;
    const link = activeSection ? sectionLinkRefs.current[activeSection] : null;
    if (!nav || !link || typeof nav.scrollTo !== 'function') return;
    const targetLeft = link.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2;
    nav.scrollTo({ left: Math.max(0, targetLeft), behavior: (motionOK ?? !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) ? 'smooth' : 'auto' });
  }, [activeSection, motionOK]);

  return (
    <nav id={id} ref={sectionNavRef} className="sd-section-nav" aria-label={label}>
      {sections.map(s => {
        const isActive = activeSection === s.id;
        return (
          <a
            key={s.id}
            ref={(el) => {
              if (el) sectionLinkRefs.current[s.id] = el;
              else delete sectionLinkRefs.current[s.id];
            }}
            href={`#${s.id}`}
            data-nav-id={s.id}
            aria-current={isActive ? 'true' : undefined}
            onClick={onSelect ? (e) => { e.preventDefault(); onSelect(s.id); } : undefined}
            className={`sd-section-nav-item${isActive ? ' is-active' : ''}`}
          >
            <span className="sd-section-nav-ico"><SectionNavIcon id={s.icon || s.id} /></span>
            <span>{s.label}</span>
            {s.count > 0 && <span className="sd-section-nav-count">{s.count}</span>}
          </a>
        );
      })}
    </nav>
  );
}
