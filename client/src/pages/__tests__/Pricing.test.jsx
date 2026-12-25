import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import Pricing from "../Pricing";
import { PRICES } from "../../data/plans";
import { EXAMPLE_PAYOUTS } from "../../lib/morPricing";

vi.mock("../../hooks/useFoundingSpots", () => ({ default: () => null }));
const region = vi.fn(() => "IN");
vi.mock("../../lib/pricingRegion", () => ({ getPricingRegion: () => region() }));

const setup = () => render(<MemoryRouter><Pricing /></MemoryRouter>);

describe("/pricing", () => {
  beforeEach(() => {
    region.mockReturnValue("IN");
    // The public config never answers: the page must still be the normal two-plan page.
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new Error("offline"))));
  });

  it("is the two-plan page from the first paint, whatever the config call does", async () => {
    const { container } = setup();
    for (const wait of [0, 20]) {
      await new Promise((r) => setTimeout(r, wait));
      expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Pay nothing until you get paid.");
      expect(container.querySelector("#calculator")).not.toBeNull();
      expect(container.textContent).not.toContain("practice.");
    }
  });

  it("prints the worked example from the fee engine", () => {
    const keep = setup().container.querySelector("#what-you-keep").textContent;
    expect(keep).toContain(EXAMPLE_PAYOUTS.starter);
    expect(keep).toContain(EXAMPLE_PAYOUTS.pro);
    expect(keep).toContain(PRICES.gateway);
    expect(keep.match(/Included/g)).toHaveLength(2); // Starter's 9% covers the payment charge and TDS
  });

  it("shows the whole bill in India only", () => {
    expect(setup().container.querySelector("#whole-bill").textContent).toBe(`${PRICES.starterCut}. That's the whole bill.`);
    region.mockReturnValue("INTL");
    expect(setup().container.querySelector("#whole-bill")).toBeNull();
  });

  // Search engines and AI assistants read the page's own text: it has to say what is
  // being priced, for whom, and give the whole price in one answer.
  it("says what it prices and answers the cost question first", () => {
    const { container } = setup();
    expect(container.textContent).toContain("appointment booking software for independent professionals in India");
    expect(container.querySelector("#faq .faq-q").textContent).toContain("How much does Meeticulous cost?");
    for (const price of [PRICES.starterCut, PRICES.starterGoods, PRICES.proMonth, PRICES.proYear, PRICES.proCut, PRICES.proGoods, PRICES.founding]) {
      expect(container.querySelector("#faq").textContent).toContain(price);
    }
    for (const to of ["/compare/calendly-alternative", "/compare/topmate-alternative"]) {
      expect(container.querySelector(`a[href="${to}"]`)).not.toBeNull();
    }
  });

  it("answers nine questions and starts with the table closed", () => {
    const { container } = setup();
    expect(container.querySelectorAll("#faq .faq-q")).toHaveLength(9);
    expect(container.querySelectorAll(".compare-group[open]")).toHaveLength(0);
  });

  it("has no rupee sums outside India", () => {
    region.mockReturnValue("INTL");
    const { container } = setup();
    expect(container.querySelector("#what-you-keep")).toBeNull();
    expect(container.querySelector("#calculator")).toBeNull();
  });
});
