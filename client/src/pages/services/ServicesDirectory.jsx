// /services — SEO index of all professions that have bookable services.
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Seo from '../../components/common/Seo';
import { ogCard } from '../../config/ogImages';
import { SITE_URL, collectionPageJsonLd, breadcrumbJsonLd, organizationJsonLd } from '../../utils/seo';
import { getServicesDirectory } from '../../services/api';
import { iconFor } from '../../config/professionIcons';
import { EeStroke } from '../../components/loaders/MeeticulousLoader';

export default function ServicesDirectory() {
  const [groups, setGroups] = useState(null);

  useEffect(() => {
    getServicesDirectory().then((res) => setGroups(res.data.groups)).catch(() => setGroups([]));
  }, []);

  const professionItems = (groups || [])
    .flatMap((g) => g.professions || [])
    .map((p) => ({ name: p.label, url: `/services/${p.slug}` }));

  return (
    <div className="app-container py-12">
      <Seo
        title="Browse Services by Profession | Meeticulous"
        description="Browse services by profession on Meeticulous: photographers, coaches, designers, tutors and more. See who is listed and book online."
        image={ogCard('services')}
        canonical={`${SITE_URL}/services`}
        jsonLd={[
          organizationJsonLd(),
          collectionPageJsonLd({
            name: 'Browse Services by Profession | Meeticulous',
            description: 'Browse services by profession on Meeticulous: photographers, coaches, designers, tutors and more. See who is listed and book online.',
            url: '/services',
            items: professionItems,
          }),
          breadcrumbJsonLd({ items: [{ name: 'Home', path: '/' }, { name: 'Services', path: '/services' }] }),
        ]}
      />
      <h1 className="font-heading text-[2.1rem] font-extrabold leading-[1.12] tracking-tight text-ink xl:text-[2.7rem]">
        What do you want to get done?
      </h1>
      <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-ink">
        Pick a profession to see its services and who is listed. Some professions have no hosts yet. If
        yours is one of them, <Link to="/become-a-host" className="font-semibold text-maroon underline underline-offset-4">create your page</Link>.
        Every host on Meeticulous sets their own price and hours. You choose a time, pay online if
        the service has a price, and get a confirmation by email, and on WhatsApp where available.
      </p>
      {groups === null ? (
        <div className="py-16 flex justify-center"><EeStroke label="Loading services" /></div>
      ) : (
        groups.map((g) => (
          <section key={g.group_label} className="mt-10">
            <h2 className="font-heading text-xl font-bold text-ink">{g.group_label}</h2>
            <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
              {g.professions.map((p) => {
                const Icon = iconFor(p.slug, null);
                return (
                  <Link
                    key={p.slug}
                    to={`/services/${p.slug}`}
                    className="flex items-center gap-3 bg-white border-2 border-ink rounded-[6px] p-4
                               shadow-[4px_4px_0_#2B0A14] transition-transform duration-150 hover:-translate-y-1"
                  >
                    <Icon size={20} className="text-ink shrink-0" aria-hidden="true" />
                    <span className="block font-semibold text-ink">{p.label}</span>
                  </Link>
                );
              })}
            </div>
          </section>
        ))
      )}
      <section className="mt-14 max-w-2xl" aria-labelledby="services-help">
        <h2 id="services-help" className="font-heading text-xl font-bold text-ink">Before you book</h2>
        <h3 className="mt-5 text-base font-semibold text-ink">Do I need an account?</h3>
        <p className="mt-1 text-[15px] leading-relaxed text-ink">No. We confirm it is you with a 6-digit code when you book. See <Link to="/help/docs/booking-a-service" className="font-semibold text-maroon underline underline-offset-4">how booking works</Link>.</p>
        <h3 className="mt-5 text-base font-semibold text-ink">Can I meet in person?</h3>
        <p className="mt-1 text-[15px] leading-relaxed text-ink">Yes, when the host offers it. Use the city and In person filters on <Link to="/explore/services" className="font-semibold text-maroon underline underline-offset-4">all services</Link>.</p>
        <h3 className="mt-5 text-base font-semibold text-ink">What if my plans change?</h3>
        <p className="mt-1 text-[15px] leading-relaxed text-ink">You can cancel from your confirmation email. The refund depends on how early you cancel; read the <Link to="/help/docs/reschedule-or-cancel" className="font-semibold text-maroon underline underline-offset-4">cancellation guide</Link>.</p>
      </section>
    </div>
  );
}
