// Illustrations for /compare/cal-com-alternative, in the look of our blog pictures: maroon line
// art on cream, a ribbon in one corner, a wave in the other, and one plush mascot in front.
//
// The line art is drawn here with brand tokens, so it stays sharp at every size. The mascots are
// the official files, never redrawn. Marigold follows the blog pictures. Decorative only.

const LINE = 'stroke-ink [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:3]';
const PRICE = 'fill-maroon font-display font-extrabold';
const Star = ({ x, y, r = 9 }) => (
  <path d={`M${x} ${y - r}q${r * 0.15} ${r * 0.85} ${r} ${r}q${-r * 0.85} ${r * 0.15} ${-r} ${r}q${-r * 0.15} ${-r * 0.85} ${-r} ${-r}q${r * 0.85} ${-r * 0.15} ${r} ${-r}z`} />
);
const Lines = ({ x, y, widths, gap = 16 }) => widths.map((w, i) => <path key={i} d={`M${x} ${y + i * gap}h${w}`} />);

const DRAWINGS = {
  // A phone that says the booking is paid.
  upi: (
    <>
      <rect x="96" y="66" width="156" height="280" rx="24" className={`fill-white ${LINE}`} />
      <path d="M96 118V90a24 24 0 0 1 24-24h108a24 24 0 0 1 24 24v28z" className={`fill-maroon ${LINE}`} />
      <path d="M154 88h40" className="stroke-pink [stroke-linecap:round] [stroke-width:6]" />
      <circle cx="174" cy="176" r="32" className={`fill-pink ${LINE}`} />
      <path d="m160 177 10 10 20-22" className="fill-none stroke-maroon [stroke-linecap:round] [stroke-linejoin:round] [stroke-width:7]" />
      <text x="174" y="248" textAnchor="middle" fontSize="30" className={PRICE}>₹1,010</text>
      <g className="stroke-pink [stroke-linecap:round] [stroke-width:6]"><Lines x={136} y={278} widths={[76, 50]} /></g>
      <path d="M290 74h84a16 16 0 0 1 16 16v44a16 16 0 0 1-16 16h-58l-24 20v-20a16 16 0 0 1-16-16V90a16 16 0 0 1 14-16z" className={`fill-maroon ${LINE}`} />
      <text x="333" y="121" textAnchor="middle" fontSize="26" className="fill-white font-sans font-semibold">UPI</text>
    </>
  ),
  // Rupees on their way into a bank.
  bank: (
    <>
      <path d="m66 172 112-76 112 76z" className={`fill-maroon ${LINE}`} />
      <circle cx="178" cy="144" r="14" className="fill-pink" />
      <rect x="78" y="172" width="200" height="22" className={`fill-pink ${LINE}`} />
      {[94, 142, 190, 238].map((x, i) => <rect key={x} x={x} y="194" width="24" height="112" className={`${i % 2 ? 'fill-pink' : 'fill-white'} ${LINE}`} />)}
      <path d="M66 306h224v40H66z" className={`fill-maroon ${LINE}`} />
      <path d="M390 112c-26-40-76-46-112-20m0 0 22 2m-22-2 6-22" className={`fill-none ${LINE}`} />
      {[[330, 130], [372, 164]].map(([x, y]) => (
        <g key={x}><circle cx={x} cy={y} r="19" className={`fill-marigold ${LINE}`} /><text x={x} y={y + 8} textAnchor="middle" fontSize="22" className="fill-ink font-sans font-semibold">₹</text></g>
      ))}
    </>
  ),
  // A small shop with a file, a course and a membership card on the shelf.
  sell: (
    <>
      <rect x="70" y="130" width="296" height="216" rx="8" className={`fill-white ${LINE}`} />
      {[0, 1, 2, 3, 4, 5].map((i) => <path key={i} d={`M${62 + i * 52} 82h52v54a26 26 0 0 1-52 0z`} className={`${i % 2 ? 'fill-pink' : 'fill-maroon'} ${LINE}`} />)}
      <path d="M92 188h52l16 16v72H92z" className={`fill-pink ${LINE}`} />
      <path d="M126 212v34m-13-13 13 13 13-13" className={`fill-none ${LINE}`} />
      <path d="M182 192h62a10 10 0 0 1 10 10v74h-62a10 10 0 0 1-10-10z" className={`fill-maroon ${LINE}`} />
      <path d="m208 216 26 16-26 16z" className="fill-white" />
      <rect x="274" y="206" width="78" height="70" rx="10" className={`fill-marigold ${LINE}`} />
      <path d="M70 280h296" className={LINE} />
      <g className="stroke-pink [stroke-linecap:round] [stroke-width:6]"><Lines x={96} y={306} widths={[130, 84]} /></g>
    </>
  ),
  // The plan's bill, beside a calendar.
  plan: (
    <>
      <rect x="66" y="84" width="180" height="186" rx="16" className={`fill-white ${LINE}`} />
      <path d="M66 128v-28a16 16 0 0 1 16-16h148a16 16 0 0 1 16 16v28z" className={`fill-maroon ${LINE}`} />
      {[106, 156, 206].map((x) => <path key={x} d={`M${x} 70v28`} className="stroke-ink [stroke-linecap:round] [stroke-width:7]" />)}
      {Array.from({ length: 12 }, (_, i) => (
        <rect key={i} x={84 + (i % 4) * 38} y={144 + Math.floor(i / 4) * 38} width="28" height="28" rx="8" className={`${i === 6 ? 'fill-marigold' : i % 5 === 1 ? 'fill-pink' : 'fill-white'} stroke-ink [stroke-width:2.5]`} />
      ))}
      <path d="M212 158h140v188l-20-14-20 14-20-14-20 14-20-14-20 14-20-14-20 14z" transform="translate(12 0)" className={`fill-white ${LINE}`} />
      <text x="294" y="218" textAnchor="middle" fontSize="36" className={PRICE}>₹199</text>
      <g className="stroke-pink [stroke-linecap:round] [stroke-width:6]"><Lines x={248} y={248} widths={[90, 64, 78]} gap={20} /></g>
    </>
  ),
  // A question and its answer.
  faq: (
    <>
      <path d="M86 78h174a20 20 0 0 1 20 20v92a20 20 0 0 1-20 20H146l-38 36v-36H86a20 20 0 0 1-20-20V98a20 20 0 0 1 20-20z" className={`fill-maroon ${LINE}`} />
      <text x="173" y="172" textAnchor="middle" fontSize="84" className="fill-white font-display font-extrabold">?</text>
      <path d="M216 232h138a18 18 0 0 1 18 18v58a18 18 0 0 1-18 18H216a18 18 0 0 1-18-18v-58a18 18 0 0 1 18-18z" className={`fill-white ${LINE}`} />
      <g className="stroke-pink [stroke-linecap:round] [stroke-width:7]"><Lines x={222} y={262} widths={[100, 78, 90]} gap={18} /></g>
      <path d="M314 120c32 6 46 34 42 68m0 0-14-14m14 14 16-12" className={`fill-none ${LINE}`} />
    </>
  ),
};
// [file, width, height, how tall it stands]
const MASCOTS = {
  upi: ['/about/mascot-pal.png', 400, 400, 'h-[64%]'],
  bank: ['/home/pay.webp', 360, 309, 'h-[54%]'], // Rupy with a coin
  sell: ['/about/mascot-ankur.png', 400, 400, 'h-[64%]'],
  plan: ['/about/mascot-tara.png', 400, 400, 'h-[64%]'],
  faq: ['/about/mascot-tara.png', 400, 400, 'h-[64%]'],
};

export default function Scene({ name, className = '' }) {
  const [src, width, height, size] = MASCOTS[name];
  return (
    <div aria-hidden="true" className={`relative aspect-[3/2] overflow-hidden rounded-xl bg-cream ${className}`}>
      <svg viewBox="0 0 600 400" className="absolute inset-0 h-full w-full">
        <path d="M468 0h132v132l-36-36V36h-60z" className="fill-pink" />
        <path d="M528 0h72v96l-36-36V36z" className="fill-maroon" />
        <path d="M0 262c40 0 44 36 62 66s62 22 96 72H0z" className="fill-marigold" />
        <path d="M0 280c32 4 34 36 52 62s52 20 76 58H0z" className="fill-pink" />
        <path d="M0 304c22 4 24 30 40 50s36 18 54 46H0z" className="fill-maroon" />
        <circle cx="46" cy="50" r="15" className="fill-marigold" />
        <g className="fill-maroon"><Star x={438} y={62} r={11} /></g>
        <g className="fill-marigold"><Star x={556} y={176} r={9} /></g>
        <path d="M84 346h460" className={LINE} />
        {DRAWINGS[name]}
      </svg>
      <img src={src} alt="" width={width} height={height} loading="lazy" className={`absolute bottom-[7%] right-[5%] w-auto max-w-none ${size}`} />
    </div>
  );
}
