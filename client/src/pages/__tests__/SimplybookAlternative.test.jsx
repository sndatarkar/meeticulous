import { describe, it, expect, vi } from "vitest";
import { render, screen, within, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import SimplybookAlternative, { FAQ } from "../compare/SimplybookAlternative";
import { COMPETITORS, COMPETITOR_LIST, NOT_YET, SELL_MORE, STRIPE_INDIA } from "../../data/competitors";
import { FREE_PLAN, PREMIUM_PLAN, STARTER_COMMISSION_PCT } from "../../data/plans";
import { analytics } from "../../services/analytics";

vi.mock("../../hooks/useUtm", () => ({ default: () => ({}) }));
vi.mock("../../services/analytics", () => ({
  analytics: { page: vi.fn(), track: vi.fn() },
  EVENTS: { LP_VIEWED: "LP_VIEWED" },
}));

const SB = COMPETITORS.simplybook;
const renderPage = () => render(<MemoryRouter><SimplybookAlternative /></MemoryRouter>);

describe("SimplybookAlternative (/compare/simplybook-alternative)", () => {
  it("keeps its search tags, structured data and page-view event", () => {
    renderPage();
    const url = "https://meeticulous.com/compare/simplybook-alternative";
    expect(document.title).toBe("SimplyBook.me Alternative for India (UPI, ₹) | Meeticulous");
    expect(document.head.querySelector('meta[name="description"]').content).toBe("SimplyBook.me's free plan stops at 10 bookings a month. Meeticulous's free plan has no booking cap, takes UPI at booking and bills in rupees.");
    expect(document.head.querySelector('link[rel="canonical"]').getAttribute("href")).toBe(url);
    expect(document.head.querySelector('meta[property="og:image"]').content).toContain("lp-simplybook-alternative");
    const ld = [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent).join("");
    FAQ.forEach(({ q, a }) => {
      expect(ld).toContain(JSON.stringify(q));
      expect(ld).toContain(JSON.stringify(a));
    });
    expect(analytics.track).toHaveBeenCalledWith("LP_VIEWED", expect.objectContaining({ slug: "simplybook-alternative" }));
  });

  it("has exactly one h1", () => {
    renderPage();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  // Founder call 2026-12-23: the redesigned page carries "Start free" again.
  it("hero offers sign-up first, then the comparison", () => {
    renderPage();
    const hero = within(screen.getByRole("region", { name: /simplybook\.me alternative with no booking cap/i }));
    expect(hero.getByRole("link", { name: /^start free$/i }).getAttribute("href")).toBe("/become-a-host");
    expect(hero.getByRole("link", { name: /see the comparison/i }).getAttribute("href")).toBe("#side-by-side");
  });

  it("hero says each free plan's limit in text, not only in the gauge", () => {
    renderPage();
    const plans = within(screen.getByRole("list", { name: /free-plan bookings per month/i }));
    const [sb, mt] = plans.getAllByRole("listitem");
    expect(sb.textContent).toMatch(/SimplyBook\.me free plan.*Up to 10/);
    expect(mt.textContent).toMatch(/Meeticulous free plan.*Unlimited/);
  });

  it("short answer gives three reasons for each side, SimplyBook.me first", () => {
    renderPage();
    const section = screen.getByRole("region", { name: "The short answer" });
    const headings = within(section).getAllByRole("heading", { level: 3 });
    expect(headings.map((h) => h.textContent)).toEqual(["Pick SimplyBook.me if…", "Pick Meeticulous if…"]);
    expect(within(section).getAllByRole("list")).toHaveLength(2);
    // Each list is named by its own heading and holds that product's reasons, in order.
    const reasons = (name) => within(within(section).getByRole("list", { name })).getAllByRole("listitem").map((li) => li.textContent);
    expect(reasons("Pick SimplyBook.me if…")).toEqual([
      "You stay under 10 bookings a month",
      "You need a specific international gateway",
      "You want no commission on bookings",
    ]);
    expect(reasons("Pick Meeticulous if…")).toEqual([
      "You get more than 10 bookings a month",
      "Clients pay by UPI at booking",
      SELL_MORE,
    ]);
    expect(section.textContent).toContain("Over 10 bookings a month, or clients pay by UPI? Pick Meeticulous. Under 10 and want no commission? Pick SimplyBook.me.");
  });

  it("shows SimplyBook's published paid price and Pro's monthly price in the table", () => {
    renderPage();
    const table = within(screen.getByRole("table"));
    expect(table.getByText(SB.paidFrom)).toBeTruthy();
    expect(table.getByText(new RegExp(`₹${PREMIUM_PLAN.monthly.toLocaleString("en-IN")} / month`))).toBeTruthy();
    // null upi in competitors.js must read "Not listed", never "No".
    expect(table.getByText("Not listed")).toBeTruthy();
  });

  it("table has the nine rows in order, and no value can wrap to a line starting with a slash", () => {
    renderPage();
    const [, body] = within(screen.getByRole("table")).getAllByRole("rowgroup");
    expect(within(body).getAllByRole("rowheader").map((h) => h.textContent)).toEqual([
      "Free plan",
      "Bookings a month on the free plan",
      "Paid plan from",
      "Billing currency",
      "Commission on bookings",
      "Taking payments",
      "UPI at booking",
      "WhatsApp reminders",
      "Free trial",
    ]);
    expect(within(body).getAllByRole("row")).toHaveLength(9);
    within(body).getAllByRole("cell").forEach((cell) => expect(cell.textContent).not.toContain(" /"));
  });

  it("table keeps its table roles when CSS restacks it, and names the product above every value", () => {
    renderPage();
    const table = screen.getByRole("table", { name: /SimplyBook\.me and Meeticulous compared/ });
    expect(within(table).getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["What you get", "Meeticulous", "SimplyBook.me"]);
    // display: block or grid drops the implicit roles in some browsers, so each part states its own.
    [["thead, tbody", "rowgroup"], ["tr", "row"], ["thead th", "columnheader"], ["tbody th", "rowheader"], ["td", "cell"]].forEach(([parts, role]) => {
      table.querySelectorAll(parts).forEach((el) => expect(el.getAttribute("role")).toBe(role));
    });
    expect(table.getAttribute("role")).toBe("table");
    table.querySelectorAll("tbody tr").forEach((tr) => {
      const names = [...tr.querySelectorAll("td")].map((td) => td.querySelector("[aria-hidden=true]")?.textContent);
      expect(names).toEqual(["Meeticulous", "SimplyBook.me"]);
    });
    // The row's accessible name is what is read out. The phone-only product names must not be in it.
    expect(within(table).getByRole("row", { name: "UPI at booking Yes Not listed" })).toBeTruthy();
  });

  describe("what's different accordion", () => {
    const TITLES = [
      "UPI at checkout, no gateway of your own",
      "Rupee pricing, GST included",
      "No booking cap on either plan",
      "Every fee, written down",
    ];
    const open = () => {
      renderPage();
      const section = screen.getByRole("region", { name: /what.s different for hosts in india/i });
      const buttons = TITLES.map((name) => within(section).getByRole("button", { name }));
      return { section, buttons, bodies: buttons.map((b) => document.getElementById(b.getAttribute("aria-controls"))) };
    };
    // Exactly one item is open, and every closed one is inert: not focusable, not announced.
    const expectOnlyOpen = ({ buttons, bodies }, i) => {
      expect(buttons.map((b) => b.getAttribute("aria-expanded"))).toEqual(TITLES.map((_, n) => String(n === i)));
      expect(bodies.map((b) => b.hasAttribute("inert"))).toEqual(TITLES.map((_, n) => n !== i));
    };

    it("has four buttons, each in an h3, with the first item open at load", () => {
      const view = open();
      expect(within(view.section).getAllByRole("button")).toHaveLength(4);
      view.buttons.forEach((b) => expect(b.closest("h3")).toBeTruthy());
      expectOnlyOpen(view, 0);
    });

    it("opens the pressed item and closes the one before it; pressing the open one keeps it open", () => {
      const view = open();
      fireEvent.click(view.buttons[2]);
      expectOnlyOpen(view, 2);
      fireEvent.click(view.buttons[2]);
      expectOnlyOpen(view, 2);
      fireEvent.click(view.buttons[0]);
      expectOnlyOpen(view, 0);
    });

    it("keeps all four texts and the three links in the page, whichever item is open", () => {
      const { section, bodies } = open();
      [
        /^Clients pay by UPI or card through Razorpay when they book, on both plans\. Meeticulous collects the payment and settles it to your Indian bank account after a one-time KYC\./,
        /^Pro is ₹199 a month or ₹1,199 a year, GST included\./,
        /^Unlimited paid services and bookings on Starter and Pro\. Starter is free with 9% commission per paid booking, payment charge and tax included; Pro takes 0% on appointments\./,
        /^Clients pay a flat ₹10 Platform Fee \(GST included, appointments of ₹300\+\) on top of your price\. On Starter, our 9% covers the payment charge, GST, TDS and TCS: you get ₹910 of ₹1,000\. On Pro, you pay only the payment charge of about 2\.36% \(Razorpay's 2% plus 18% GST\) and TDS of 0\.1% \(plus 0\.5% TCS if GST-registered\): you get ₹975\.16\./,
      ].forEach((text, i) => expect(bodies[i].textContent).toMatch(text));
      // Why "no gateway of your own" matters here: read from competitors.js, whole.
      expect(bodies[0].querySelector("p").textContent.endsWith(` after a one-time KYC. ${STRIPE_INDIA}`)).toBe(true);
      expect([...section.querySelectorAll("a")].map((a) => [a.textContent.trim(), a.getAttribute("href")])).toEqual([
        ["How payments work", "/features/payments"],
        ["See both plans", "/pricing"],
        ["Read the host fees", "/host-fees"],
      ]);
    });

    it("pictures are decoration: hidden from assistive tech, nothing in them can take focus", () => {
      const { section, buttons } = open();
      const art = () => [...section.querySelectorAll("[data-art]")];
      // One picture inside each item (phones) and one in the side panel (desktop), which follows the open item.
      expect(art().map((a) => a.dataset.art)).toEqual(["upi", "pricing", "cap", "fees", "upi"]);
      fireEvent.click(buttons[3]);
      expect(art().at(-1).dataset.art).toBe("fees");
      art().forEach((a) => {
        expect(a.closest("[aria-hidden=true]")).toBeTruthy();
        expect(a.querySelectorAll("a, button, input, select, textarea, [tabindex]")).toHaveLength(0);
      });
    });
  });

  describe("where SimplyBook.me is the better choice", () => {
    const better = () => {
      renderPage();
      return screen.getByRole("region", { name: "Where SimplyBook.me is the better choice" });
    };
    // Prices are glued with no-break spaces so they never split over two lines.
    const text = (el) => el.textContent.replace(/\u00a0/g, " ").trim();

    it("opens with what we don't do yet, from competitors.js, word for word", () => {
      const intro = within(better()).getByRole("heading", { level: 2 }).nextElementSibling;
      expect(intro.textContent).toBe(`${NOT_YET} Here is where SimplyBook.me fits better, going by its own pricing page.`);
    });

    it("never leaves a rate's slash at the end or start of a line", () => {
      const cards = within(within(better()).getByRole("list")).getAllByRole("listitem");
      cards.forEach((c) => expect(c.textContent).not.toMatch(/ \/|\/ /));
      expect(cards[0].textContent).toContain("10\u00a0bookings\u00a0/\u00a0month");
    });

    it("credits SimplyBook.me with three reasons, word for word, prices from competitors.js", () => {
      const cards = within(better()).getAllByRole("listitem");
      expect(cards.map((c) => [text(within(c).getByRole("heading", { level: 3 })), text(c.querySelector("p"))])).toEqual([
        ["A free plan, with no commission", `SimplyBook.me's free plan covers ${SB.freePlan.replace("Yes: ", "")}, and SimplyBook.me takes no commission on bookings. If you stay under 10 bookings a month, the free plan may be all you need.`],
        ["More payment gateways", `It connects to ${SB.payments}. That helps if you already have one of those accounts, or take clients outside India.`],
        ["A 7-day trial of paid features", `You can try its paid plans for ${SB.trial} before deciding. Paid plans start at ${SB.paidFrom}.`],
      ]);
    });

    it("says what SMS and WhatsApp reminders cost there, from competitors.js", () => {
      const note = within(better()).getByText(/^Good to know:/);
      expect(text(note)).toBe(`Good to know: on SimplyBook.me, SMS reminders are ${SB.sms.toLowerCase()} and WhatsApp reminders are ${SB.whatsapp.toLowerCase()}.`);
    });

    it("pictures beside the heading are decoration: no alt text, hidden from assistive tech", () => {
      const art = [...better().querySelectorAll("img")];
      expect(art).toHaveLength(4);
      art.forEach((img) => {
        expect(img.getAttribute("alt")).toBe("");
        expect(img.closest("[aria-hidden=true]")).toBeTruthy();
      });
    });
  });

  it("renders one FAQ item per FAQ entry (same array feeds JSON-LD)", () => {
    const { container } = renderPage();
    expect(FAQ.length).toBeGreaterThanOrEqual(6);
    expect(container.querySelectorAll("#faq details")).toHaveLength(FAQ.length);
  });

  describe("closing section", () => {
    const closing = () => {
      renderPage();
      return screen.getByRole("region", { name: "Start free, with no booking cap" });
    };

    it("asks for the sign-up, then offers the plans, with the cost written from plans.js", () => {
      const section = closing();
      expect(within(section).getByRole("heading", { level: 2 }).textContent).toBe("Start free, with no booking cap");
      expect(within(section).getAllByRole("link").map((a) => [a.textContent.trim(), a.getAttribute("href")])).toEqual([
        ["Start free", "/become-a-host"],
        ["See both plans", "/pricing"],
      ]);
      expect(section.querySelector("p").textContent).toBe(
        `The ${FREE_PLAN.name} plan has no monthly fee and takes UPI and cards at booking. You pay ${STARTER_COMMISSION_PCT}% per paid booking, payment charge and tax included.`,
      );
    });

    it("carries the page's only mascot, as decoration", () => {
      const section = closing();
      const mascots = [...document.querySelectorAll('img[src*="mascot-"]')];
      expect(mascots).toHaveLength(1);
      expect(section.contains(mascots[0])).toBe(true);
      expect(mascots[0].getAttribute("alt")).toBe("");
    });
  });

  it("offers sign-up twice: in the hero and in the closing section", () => {
    renderPage();
    const links = screen.getAllByRole("link", { name: /^start free$/i });
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["/become-a-host", "/become-a-host"]);
  });

  describe("more comparisons", () => {
    const more = () => {
      renderPage();
      return within(screen.getByRole("region", { name: "More comparisons" }));
    };

    it("links every other comparison once, and never this page", () => {
      const links = within(more().getByRole("list")).getAllByRole("link");
      expect(links.map((a) => [a.textContent.trim(), a.getAttribute("href")])).toEqual(
        COMPETITOR_LIST.filter((c) => c.key !== "simplybook").map((c) => [`Meeticulous vs ${c.name}`, c.path]),
      );
      expect(document.querySelectorAll(`a[href="${SB.path}"]`)).toHaveLength(0);
    });

    it("keeps the closing sentence and its two links", () => {
      const line = more().getByText(/^See/);
      expect(line.textContent).toBe("See every booking tool compared side by side, or how to get set up on Meeticulous.");
      expect([...line.querySelectorAll("a")].map((a) => a.getAttribute("href"))).toEqual(["/compare", "/blog/get-started-with-meeticulous"]);
    });
  });

  it("carries the trademark / not-affiliated line and the source link", () => {
    renderPage();
    expect(screen.getByText(/SimplyBook\.me is a trademark of its owner\. Meeticulous isn.t affiliated with SimplyBook\.me/)).toBeTruthy();
    expect(screen.getByRole("link", { name: /SimplyBook\.me pricing page/i }).getAttribute("href")).toBe(SB.source);
  });
});
