// "How do I switch from Zoho Bookings?" on /compare/zoho-bookings-alternative (redesign step 4d,
// 2026-12-23). Same parts as the payment lanes above it (round number, pill, title, copy; filled
// maroon because every step here is the host's own), but laid out as one strip with a line running
// from step to step: across on desktop, down on phones and tablets.

// steps: [{ icon, title, body }]
export default function SwitchSteps({ steps }) {
  return (
    <section className="bg-blush px-5 py-16 sm:px-8 lg:px-10 lg:py-[90px]">
      <div className="mx-auto max-w-[1186px]">
        <h2 className="text-center text-[clamp(1.875rem,3vw,2.625rem)] font-extrabold leading-[1.15] tracking-[-0.03em] [text-wrap:balance]">How do I switch from Zoho Bookings?</h2>
        <ol className="mt-10 rounded-xl bg-white p-6 sm:p-[30px] lg:mt-[50px] lg:grid lg:grid-cols-3 lg:gap-x-10 lg:p-10">
          {steps.map((s, i) => (
            <li key={s.title} className="relative flex gap-4 pb-9 last:pb-0 sm:gap-6 lg:block lg:pb-0">
              {i < steps.length - 1 && (
                <span aria-hidden className="absolute bottom-2 left-[21px] top-[52px] w-0.5 sm:left-[27px] sm:top-16 bg-pink-300 lg:-right-8 lg:bottom-auto lg:left-16 lg:top-[27px] lg:h-0.5 lg:w-auto" />
              )}
              <span aria-hidden className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-maroon text-base font-semibold tabular-nums text-white sm:h-14 sm:w-14 sm:text-xl">{i + 1}</span>
              <div className="min-w-0 lg:mt-6">
                <p className="inline-flex items-center gap-1.5 rounded-full bg-blush px-3 py-1 text-[13px] font-semibold leading-normal text-maroon">
                  <s.icon size={16} aria-hidden />Step {i + 1}
                </p>
                <h3 className="mb-0 mt-3 text-[21px] font-semibold leading-[1.3] text-ink [text-wrap:balance] lg:text-2xl lg:leading-[1.3]">{s.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-ink lg:text-base lg:leading-relaxed">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
