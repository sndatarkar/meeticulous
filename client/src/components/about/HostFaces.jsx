import { testimonials } from "./aboutContent";

// Real hosts set around the About headline: loose tiles either side on a wide screen, one
// row under the buttons on anything smaller. Same people (and photos) as "What hosts tell us."
// The photos are 112px files, so a tile is never drawn larger than 76px.

const HOSTS = testimonials.items.slice(0, 6);

// Wide screens only: where each tile sits. Uneven on purpose, clear of the copy.
const SPOTS = [
  "xl:left-0 xl:top-[14%]",
  "xl:left-[7%] xl:top-[43%]",
  "xl:left-[1%] xl:top-[72%]",
  "xl:right-0 xl:top-[14%]",
  "xl:right-[7%] xl:top-[43%]",
  "xl:right-[1%] xl:top-[72%]",
];

export default function HostFaces() {
  return (
    <ul aria-label="Some of the hosts on Meeticulous" className="mx-auto mt-12 flex max-w-md md:max-w-3xl flex-wrap justify-center gap-x-3 gap-y-5 xl:pointer-events-none xl:absolute xl:inset-0 xl:mt-0 xl:block xl:max-w-none">
      {HOSTS.map((h, i) => (
        <li key={h.name} className={`w-[104px] text-center xl:absolute xl:w-[132px] ${SPOTS[i]}`}>
          <img src={h.avatar} alt="" width="112" height="112" className="mx-auto h-16 w-16 rounded-[20px] object-cover object-top xl:h-[76px] xl:w-[76px]" />
          <p className="mt-2 text-xs font-semibold leading-snug text-ink">{h.name}</p>
          <p className="text-xs leading-snug text-ink/70">{h.role}</p>
        </li>
      ))}
    </ul>
  );
}
