import SwitchRow from './ui/SwitchRow';

/* Guest reviews on the host's page, on or off. Same words in Settings and the profile editor.
 * Off hides reviews, ratings and the host's own quotes; nothing is deleted. */
export default function GuestReviewsSwitch({ value, onChange }) {
  return (
    <SwitchRow checked={value} onChange={onChange} label="Show and collect guest reviews"
      detail={value
        ? 'Guests can review you after a booking or purchase, and reviews show on your page.'
        : "Reviews, ratings and quotes are hidden from your page, and guests aren't asked for one. Nothing is deleted: turn this on to bring them back."} />
  );
}
