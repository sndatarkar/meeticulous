import { describe, it, expect } from "vitest";
import { render, screen, within, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import BookingMeter from "../../compare/simplybook/BookingMeter";
import { CAP } from "../../compare/simplybook/facts";
import { COMPETITORS } from "../../../data/competitors";

const SB = COMPETITORS.simplybook;

// Prices are glued with no-break spaces so they never split over two lines.
const text = (el) => el.textContent.replace(/\u00a0/g, " ").trim();
const card = (name) => {
  const el = screen.getByRole("heading", { level: 3, name }).closest("li");
  const [included, price] = [...el.querySelectorAll("dd")].map(text);
  return { el, figure: text(el.querySelector("[data-figure]")), plan: text(el.querySelector("[data-plan]")), included, price, sentence: text(el.querySelector("[data-sentence]")) };
};
// The live number is an <output>, which is a status too, so look inside their card.
const pill = () => within(card("SimplyBook.me").el).getByRole("status").textContent;
const setTo = (n) => {
  render(<MemoryRouter><BookingMeter /></MemoryRouter>);
  const slider = screen.getByLabelText("Bookings per month");
  fireEvent.change(slider, { target: { value: String(n) } });
  return slider;
};

describe("booking-cap meter (/compare/simplybook-alternative)", () => {
  it("the published tiers agree with the free-plan and paid-from lines, and cover the whole slider", () => {
    expect(SB.freePlan).toMatch(/\b10 bookings/); // the cap the meter parses
    expect(SB.tiers.map((t) => [t.name, t.bookings, t.price])).toEqual([["Free", 10, "€0"], ["Basic", 100, "€11.90"], ["Standard", 500, "€24.90"]]);
    expect(SB.tiers[0].bookings).toBe(CAP);
    expect(SB.paidFrom).toContain(SB.tiers[1].price);
    expect(SB.paidFrom).toContain(SB.tiers[1].name);
    const slider = setTo(200);
    expect(Number(slider.max)).toBe(200);
    expect(SB.tiers.at(-1).bookings).toBeGreaterThanOrEqual(Number(slider.max));
  });

  it("keeps its heading and intro, and starts at 8, inside the free cap", () => {
    render(<MemoryRouter><BookingMeter /></MemoryRouter>);
    const section = screen.getByRole("region", { name: "How many bookings does SimplyBook.me’s free plan cover?" });
    expect(section.textContent).toContain("Up to 10 a month. Set the meter to a typical month and see which plan you’d need on each.");
    const slider = screen.getByLabelText("Bookings per month");
    expect([slider.id, slider.type, slider.min, slider.max, slider.value]).toEqual(["bookings-per-month", "range", "0", "200", "8"]);
    expect(slider.getAttribute("aria-valuetext")).toBe("8 bookings per month");
    // Announced on its own when it changes, so it says whose free plan it means.
    expect(pill()).toBe("SimplyBook.me: Free plan covers it");
  });

  it.each([0, 8, 10])("%i bookings: SimplyBook.me's free plan covers it", (n) => {
    setTo(n);
    expect(pill()).toBe("SimplyBook.me: Free plan covers it");
    expect(card("SimplyBook.me")).toMatchObject({
      figure: "€0", plan: "Free plan", included: "10 a month", price: "€0 / month",
      sentence: `${n} of the free plan's 10 bookings a month (10 bookings / month, 1 provider).`,
    });
  });

  it.each([
    [11, 1, "Basic", "€11.90", 100],
    [100, 90, "Basic", "€11.90", 100],
    [101, 91, "Standard", "€24.90", 500],
    [120, 110, "Standard", "€24.90", 500],
    [200, 190, "Standard", "€24.90", 500],
  ])("%i bookings: %i over the free plan, so %s at %s, or extra bookings", (n, over, plan, price, included) => {
    setTo(n);
    expect(pill()).toBe("SimplyBook.me: Over the free plan");
    // Their FAQ also sells extra bookings, so a paid plan is never called the only way.
    expect(screen.queryByText(/paid plan needed|need a paid plan/i)).toBeNull();
    const theirs = card("SimplyBook.me");
    expect(theirs).toMatchObject({
      figure: price, plan: `${plan} plan, billed yearly`, included: `${included} a month`, price: `${price} / month`,
      sentence: `${n} is ${over} over the free plan's 10-booking cap. ${plan} includes ${included} bookings, at ${price} / month billed yearly. Or buy extra bookings ($4 per 100).`,
    });
    const otherPrice = price === "€11.90" ? "€24.90" : "€11.90";
    expect(theirs.el.textContent).not.toContain(otherPrice);
  });

  it.each([8, 120])("%i bookings: ours stays on Starter, with no cap", (n) => {
    const slider = setTo(n);
    expect(slider.getAttribute("aria-valuetext")).toBe(`${n} bookings per month`);
    const ours = card("Meeticulous");
    expect(ours).toMatchObject({
      figure: "₹0", plan: "Starter plan", included: "No cap", price: "₹0 / month",
      sentence: `Starter has no booking cap, so ${n} bookings stay on the free plan at 9% commission per paid booking, payment charge and tax included. Or move to Pro at ₹199 a month for 0% commission on appointments.`,
    });
    expect(within(ours.el).getByText("Free plan covers it")).toBeTruthy();
  });

  it("says whose prices these are", () => {
    render(<MemoryRouter><BookingMeter /></MemoryRouter>);
    expect(screen.getByText("SimplyBook.me prices as published, in their currency. See their pricing page for what each paid plan includes.")).toBeTruthy();
  });
});
