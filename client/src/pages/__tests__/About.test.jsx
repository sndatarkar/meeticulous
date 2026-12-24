import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, it, expect } from "vitest";
import About from "../About";
import * as content from "../../components/about/aboutContent";
import { CALC_PLANS, computeMorBreakdown } from "../../lib/morPricing";

describe("About page", () => {
  it("renders the story sections in order with hero CTAs and FAQ", () => {
    render(<About />, { wrapper: MemoryRouter });
    expect(screen.getAllByRole("link", { name: /join the team/i }).length).toBeGreaterThan(0);
    // "More about us" jumps to the founder's letter, just above the FAQ.
    expect(screen.getByRole("link", { name: /more about us/i }).getAttribute("href")).toBe("#our-story");
    expect(document.getElementById("our-story")).not.toBeNull();
    const h2s = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    const order = [
      content.testimonials.heading,
      content.beliefs.heading,
      content.receipt.heading,
      content.team.heading,
      `${content.problem.heading} ${content.problem.headingLast}`,
      content.faq.heading,
    ].map((h) => h2s.indexOf(h));
    expect(order.every((i) => i >= 0)).toBe(true);
    expect([...order].sort((a, b) => a - b)).toEqual(order);
  });

  it("itemises one booking from the shared pricing maths, for either plan and any price", () => {
    render(<About />, { wrapper: MemoryRouter });
    const [starter, pro] = CALC_PLANS;
    const money = (n) => `₹${n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    const received = () => screen.getByText("You receive").nextSibling.textContent;
    const keeps = (plan, price) => money(computeMorBreakdown({ targetEarning: price, ...plan.charge }).hostConsideration);

    expect(received()).toBe(keeps(starter, 2000));
    fireEvent.click(screen.getByRole("radio", { name: pro.name }));
    expect(received()).toBe(keeps(pro, 2000));
    fireEvent.change(screen.getByRole("slider", { name: /price of one session/i }), { target: { value: "5000" } });
    expect(received()).toBe(keeps(pro, 5000));
  });

  it("signs the letter with the founder's signature above the printed name", () => {
    render(<About />, { wrapper: MemoryRouter });
    const story = document.getElementById("our-story");
    expect(story.querySelector(`img[src="${content.problem.signature.image}"]`)).not.toBeNull();
    expect(story.textContent).toContain("Shubham Datarkar, Founder");
  });

  it("has no closing 'Make your time bookable.' CTA (removed at the owner's request)", () => {
    render(<About />, { wrapper: MemoryRouter });
    expect(screen.queryByRole("heading", { name: content.finalCta.heading })).toBeNull();
  });

  it("ships no unfinished placeholder copy or unqualified 0% commission claims", () => {
    const { container } = render(<About />, { wrapper: MemoryRouter });
    const text = container.textContent;
    expect(text).not.toMatch(/\[(placeholder|swap|tbd)/i);
    expect(text).not.toMatch(/0% commission\.?\s*(ever|you keep it all)/i);
  });
});
