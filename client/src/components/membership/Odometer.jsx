// Price odometer: each digit rolls to its new value; symbols (₹ , /) sit still.
// Digits are keyed from the right, so units stay in place when the length changes.
const DIGITS = '0123456789'.split('');

export default function Odometer({ value }) {
  const text = String(value);
  const chars = [...text];
  return (
    <span className="odo">
      <span className="sr-only">{text}</span>
      {chars.map((ch, i) => {
        const pos = chars.length - i;
        if (!/\d/.test(ch)) return <span key={`s${pos}`} className="odo-ch" aria-hidden="true">{ch}</span>;
        return (
          <span key={`d${pos}`} className="odo-ch odo-digit" aria-hidden="true">
            {/* sizes the box to the digit shown, so a narrow 1 leaves no gap */}
            <span className="odo-size">{ch}</span>
            <span className="odo-reel" style={{ transform: `translateY(${-Number(ch)}em)` }}>
              {DIGITS.map((d) => <span key={d}>{d}</span>)}
            </span>
          </span>
        );
      })}
    </span>
  );
}
