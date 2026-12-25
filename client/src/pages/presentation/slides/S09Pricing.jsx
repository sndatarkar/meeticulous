import Reveal from '../../../components/home/Reveal';
import PricingCards from '../../../components/pricing/PricingCards';
import { PRICES } from '../../../data/plans.js';
import { ALL_IN_EXAMPLE_LINE, ALL_IN_LINE } from '../../../data/allIn.js';
export default function S09Pricing() {
  return (
    <div>
      <Reveal><h2 className="font-heading text-3xl sm:text-4xl text-center">{ALL_IN_LINE} <span className="text-primary">{PRICES.proCut} appointment commission on Pro.</span></h2></Reveal>
      <Reveal delay={0.1}><p className="mt-3 text-center text-muted">On Starter: {ALL_IN_EXAMPLE_LINE} With your PAN on file.</p></Reveal>
      <div className="mt-8 max-h-[65vh] overflow-y-auto"><PricingCards /></div>
    </div>
  );
}
