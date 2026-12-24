import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Faq from "../../compare/simplybook/Faq";
import { FAQ } from "../../compare/simplybook/faq-data";
import { COMPETITORS } from "../../../data/competitors";

const renderFaq = () => {
  render(<MemoryRouter><Faq /></MemoryRouter>);
  const section = screen.getByRole("region", { name: "SimplyBook.me questions, answered" });
  return { section, rows: [...section.querySelectorAll("details")] };
};

describe("Faq section of /compare/simplybook-alternative", () => {
  it("keeps the #faq anchor and its h2", () => {
    const { section } = renderFaq();
    expect(section.id).toBe("faq");
    expect(within(section).getByRole("heading", { level: 2 }).id).toBe("faq-title");
  });

  it("has one native row per FAQ entry, the first open and the others closed", () => {
    const { rows } = renderFaq();
    expect(FAQ.length).toBeGreaterThanOrEqual(6);
    expect(rows.map((r) => r.open)).toEqual(FAQ.map((_, i) => i === 0));
    // A shared name makes the browser keep one answer open at a time, as on every compare page.
    expect(rows.map((r) => r.getAttribute("name"))).toEqual(FAQ.map(() => "faq"));
  });

  it("puts every question in an h3 inside its summary, with its answer in the row", () => {
    const { section, rows } = renderFaq();
    expect(within(section).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(FAQ.map((f) => f.q));
    rows.forEach((row, i) => {
      expect(row.querySelector("summary h3").textContent).toBe(FAQ[i].q);
      expect(row.querySelector("p").textContent).toBe(FAQ[i].a);
    });
  });

  // Typed out in full, not read from the data: a change to this copy must be a decision.
  it("last answer reads exactly as approved", () => {
    const { rows } = renderFaq();
    expect(rows.at(-1).querySelector("p").textContent).toBe(
      "Yes. Sign in with Google, add your services and availability, and share your new booking link with clients. Paid services need a price of ₹100 or more. Both plans include unlimited paid services and bookings, plus Google Calendar and Meet, so you can start on the free Starter plan and move to Pro later.",
    );
  });

  // SimplyBook.me also sells extra bookings, so a paid plan is not the only way past the cap.
  it("never says a paid plan is the only way past the free plan's cap", () => {
    FAQ.forEach((f) => expect(f.a).not.toMatch(/need a paid plan/i));
    const answer = (q) => FAQ.find((f) => f.q === q).a;
    ["Is SimplyBook.me free?", "What is SimplyBook.me's free plan limit?"].forEach((q) => {
      expect(answer(q)).toContain(`or buy extra bookings (${COMPETITORS.simplybook.extraBookings}).`);
    });
  });
});
