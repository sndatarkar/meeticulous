import { Info } from "lucide-react";
import Tooltip from "../common/Tooltip";
import { ALL_IN_NOTE } from "../../data/allIn";
import { PRICES } from "../../data/plans";

/**
 * The small i beside Starter's 9%: tap, hover or focus it to read what the 9% covers.
 * Starter appointments only, never beside Pro. It is a button, so never put it inside a
 * button or a link. It takes the colour of the text around it.
 */
export default function AllInNote({ className = "" }) {
  return (
    <Tooltip
      wide
      content={ALL_IN_NOTE}
      label={`What the ${PRICES.starterCut} covers`}
      className={`align-middle ${className}`}
      // The after: box grows the tap area to 44px without moving the text around it.
      buttonClassName="relative ml-1 rounded-full after:absolute after:-inset-3.5 after:content-['']"
    >
      <Info size={16} strokeWidth={2} aria-hidden="true" />
    </Tooltip>
  );
}
