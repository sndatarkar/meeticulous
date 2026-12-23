import { describe, it, expect, vi } from "vitest";
import { render, screen, within, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import CalendlyAlternative, { FAQ } from "../compare/CalendlyAlternative";
import { COMPETITORS } from "../../data/competitors";
import { PREMIUM_PLAN } from "../../data/plans";

vi.mock("../../hooks/useUtm", () => ({ default: () => ({}) }));
vi.mock("../../services/analytics", () => ({
  analytics: { page: vi.fn(), track: vi.fn() },
  EVENTS: { LP_VIEWED: "LP_VIEWED" },
}));

const renderPage = () => render(<MemoryRouter><CalendlyAlternative /></MemoryRouter>);
const words = (s) => s.trim().split(/\s+/).length;

describe("CalendlyAlternative (/compare/calendly-alternative)", () => {
  it("has exactly one h1", () => {
    renderPage();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("has three sign-up CTAs: hero, after the checkouts, after the switch steps", () => {
    renderPage();
    const ctas = screen.getAllByRole("link", { name: "Start free" });
    expect(ctas).toHaveLength(3);
    ctas.forEach((a) => expect(a.getAttribute("href")).toBe("/become-a-host"));
  });

  it("uses Calendly's colours on Calendly's side only", () => {
    const { container } = renderPage();
    const rival = [...container.querySelectorAll('[data-rival="calendly"]')];
    expect(rival.length).toBeGreaterThan(0);
    rival.forEach((el) => expect(el.querySelector('a[href="/become-a-host"]')).toBeNull());
    container.querySelectorAll('[class*="--rival-"]').forEach((el) => expect(el.closest("[data-rival]")).not.toBeNull());
  });

  it("table shows Calendly's paidFrom and Pro's monthly price", () => {
    renderPage();
    const table = within(screen.getByRole("table"));
    expect(table.getByText(COMPETITORS.calendly.paidFrom)).toBeTruthy();
    expect(table.getByText(new RegExp(`₹${PREMIUM_PLAN.monthly} / month`))).toBeTruthy();
  });

  it("FAQ renders every question, each answer 40-80 words", () => {
    const { container } = renderPage();
    expect(container.querySelectorAll("#faq details")).toHaveLength(FAQ.length);
    FAQ.forEach((f) => expect(words(f.a)).toBeGreaterThanOrEqual(40));
    FAQ.forEach((f) => expect(words(f.a)).toBeLessThanOrEqual(80));
  });

  it("shows the trademark / not-affiliated line", () => {
    renderPage();
    expect(screen.getByText(/Meeticulous isn.t affiliated with Calendly/i)).toBeTruthy();
  });

  it("checkout toggle starts on Standard and switches to the free plan", () => {
    renderPage();
    const std = screen.getByRole("button", { name: "Calendly Standard" });
    const free = screen.getByRole("button", { name: "Calendly free plan" });
    expect(std.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(free);
    expect(free.getAttribute("aria-pressed")).toBe("true");
    expect(std.getAttribute("aria-pressed")).toBe("false");
  });

  it("booking calendar switches sides: UPI on Meeticulous, Stripe or PayPal on Calendly", () => {
    const { container } = renderPage();
    const cal = within(container.querySelector("figure"));
    expect(cal.getByText("UPI")).toBeTruthy();
    fireEvent.click(cal.getByRole("button", { name: "Mon 22" }));
    fireEvent.click(cal.getByRole("button", { name: "2:00 PM" }));
    expect(cal.getByText(/Mon 22, 2:00 PM/)).toBeTruthy();
    fireEvent.click(cal.getByRole("button", { name: "Calendly" }));
    expect(cal.queryByText("UPI")).toBeNull();
    expect(cal.getByText("Card via Stripe")).toBeTruthy();
    expect(cal.getByText(/Mon 22, 2:00 PM/)).toBeTruthy();
  });

  it("feature explorer opens one point at a time and keeps every answer in the page", () => {
    const { container } = renderPage();
    const upi = screen.getByRole("button", { name: "UPI at checkout, on both plans" });
    const gst = screen.getByRole("button", { name: "Clear GST on fees" });
    expect(container.querySelectorAll('[id^="different-"][class]:not(h2)')).toHaveLength(4);
    expect(upi.getAttribute("aria-expanded")).toBe("true");
    fireEvent.click(gst);
    expect(gst.getAttribute("aria-expanded")).toBe("true");
    expect(upi.getAttribute("aria-expanded")).toBe("false");
  });
});
