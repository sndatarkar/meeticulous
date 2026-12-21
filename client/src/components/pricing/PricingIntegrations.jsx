import { WALL_STORIES } from "../../data/wallOfLove";
import ToolLogo from "../../pages/for/toolLogos";
import razorpayLogo from "../../pages/enterprise-v2/assets/logo/razorpay.png";
import "./PricingIntegrations.css";

import cardsImage from "./artwork/cards.svg";
import vimeoImage from "./artwork/vimeo.svg";
import upiImage from "./artwork/upi.svg";
import embedImage from "./artwork/embed.svg";
import bankImage from "./artwork/bank.svg";
import linksImage from "./artwork/links.svg";

const story = WALL_STORIES.find(host => host.photo);

const tools = [
  { name: "YouTube", image: "/assets/brands/youtube.svg" },
  { name: "PhonePe", image: "/images/logos/phonepe.svg" },
  { name: "Google Meet", logo: "google-meet" },
  { name: "Website embed", image: embedImage },
  { name: "Google Drive", logo: "google-drive" },
  { name: "WhatsApp", logo: "whatsapp-icon" },
  { name: "Net banking", image: bankImage },
  { name: "Google Calendar", logo: "google-calendar" },
  { name: "Vimeo", image: vimeoImage },
  { name: "Google sign-in", logo: "google-icon" },
  { name: "Razorpay", image: razorpayLogo },
  { name: "Booking links", image: linksImage },
  { name: "Email", image: "/images/logos/gmail.svg" },
  { name: "Google Pay", logo: "google-pay" },
  { name: "Cards", image: cardsImage },
  { name: "UPI", image: upiImage },
];

export default function PricingIntegrations() {
  return (
    <section id="integrations" aria-labelledby="pricing-tools-title" className="scroll-mt-20 px-5 pt-10 sm:px-8 lg:pt-16">
      <div className="pricing-integrations bg-white mx-auto max-w-[1024px]">
        {story && (
          <figure className="pricing-story bg-maroon text-white">
            <blockquote className="font-display text-xl font-extrabold tracking-[-0.04em] text-white lg:text-2xl">
              “{story.text}”
            </blockquote>
            <figcaption>
              <img src={story.photo} width="56" height="56" alt="" loading="lazy" />
              <div>
                <strong className="block font-semibold text-white">{story.name}</strong>
                <span className="text-sm text-white/80">{story.role}</span>
              </div>
            </figcaption>
          </figure>
        )}
        <div className="pricing-tools">
          <div className="pricing-tools-copy">
            <p className="mb-3 text-xs font-semibold uppercase tracking-[0.14em] text-maroon">Integrations</p>
            <h2 id="pricing-tools-title" className="mb-0 font-display text-3xl font-extrabold tracking-[-0.04em] text-maroon lg:text-4xl">
              Works with the tools you use
            </h2>
          </div>
          {tools.map(({ name, logo, image }) => (
            <div key={name} className="pricing-tool">
              <span className="pricing-tool-mark" aria-hidden="true">
                {image ? <img src={image} alt="" loading="lazy" /> : (
                  <ToolLogo name={logo} size={logo === "google-pay" ? 68 : 44} />
                )}
              </span>
              <span className="sr-only">{name}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
