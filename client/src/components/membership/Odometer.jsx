// Animate only the final price so billing changes never show intermediate amounts.
export default function MembershipPrice({ value }) {
  return <span key={value} className="mp-swap">{value}</span>;
}
