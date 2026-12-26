/* Four prints taped to the wall beside the founder's letter (founder, 2026-12-24).
   They stay blank until real photos are chosen: put `{ src, alt }` in `problem.photos`
   (aboutContent.js) and that print shows the photo. */

// Where each print hangs on the wall, and how crooked.
const SPOTS = [
  "left-[3%] top-[3%] w-[50%] -rotate-[5deg]",
  "right-[2%] top-[11%] w-[42%] rotate-[4deg]",
  "left-[9%] bottom-[5%] w-[42%] rotate-[3deg]",
  "right-[4%] bottom-[2%] w-[48%] -rotate-[3deg]",
];
const TAPE = ["-rotate-[8deg]", "rotate-[5deg]", "-rotate-[4deg]", "rotate-[9deg]"];

export default function WallCollage({ photos }) {
  return (
    <div className="relative mx-auto aspect-[1/1.05] w-full max-w-[620px]">
      {photos.map((p, i) => (
        <div
          key={SPOTS[i]}
          data-print
          className={`absolute rounded-md border border-ink/10 bg-white p-[3%] pb-[9%] shadow-sm ${SPOTS[i]}`}
        >
          <span aria-hidden="true" className={`absolute left-1/2 top-0 z-10 h-6 w-[38%] -translate-x-1/2 -translate-y-1/2 rounded-xs bg-pink/60 ${TAPE[i]}`} />
          <div className="aspect-[4/5] overflow-hidden rounded-sm bg-blush">
            {p && <img src={p.src} alt={p.alt} loading="lazy" className="h-full w-full object-cover" />}
          </div>
        </div>
      ))}
    </div>
  );
}
