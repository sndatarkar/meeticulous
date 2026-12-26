import { describe, it, expect, vi } from "vitest";
import { render, screen, within, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import CalendlyAlternative, { FAQ } from "../compare/CalendlyAlternative";
import { COMPETITORS, SELL_MORE, CALENDLY_CURRENCIES, CALENDLY_UPI_REPLY, NOT_YET } from "../../data/competitors";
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

  it("has four sign-up CTAs: hero, after the checkouts, above the switch steps, at the end", () => {
    renderPage();
    const ctas = screen.getAllByRole("link", { name: "Start free" });
    expect(ctas).toHaveLength(4);
    ctas.forEach((a) => expect(a.getAttribute("href")).toBe("/become-a-host"));
  });

  it("draws the hero tabs with our own icons, not Lucide", () => {
    const { container } = renderPage();
    ["Payments", "Pricing", "Free plan"].forEach((name, i) => {
      const tab = screen.getByRole("button", { name });
      const label = container.querySelector(`#${tab.getAttribute("aria-controls")} p span`);
      [tab, label].forEach((el) => {
        expect(el.querySelector("svg")).not.toBeNull();
        expect(el.querySelector(".lucide")).toBeNull();
      });
      expect(tab.getAttribute("aria-pressed")).toBe(String(i === 0));
    });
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

  it("says how money and data are protected, with a link to /security", () => {
    renderPage();
    expect(screen.getByRole("heading", { name: "Is your money and data safe?" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "How we protect your money and data" }).getAttribute("href")).toBe("/security");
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

  it("hero divider moves with the arrow keys and reaches both edges", () => {
    renderPage();
    const slider = screen.getByRole("slider", { name: "Compare Calendly and Meeticulous" });
    expect(slider.getAttribute("aria-valuenow")).toBe("50");
    fireEvent.keyDown(slider, { key: "ArrowRight" });
    expect(slider.getAttribute("aria-valuenow")).toBe("55");
    fireEvent.keyDown(slider, { key: "Home" });
    fireEvent.keyDown(slider, { key: "ArrowLeft" });
    expect(slider.getAttribute("aria-valuenow")).toBe("0");
    fireEvent.keyDown(slider, { key: "End" });
    expect(slider.getAttribute("aria-valuenow")).toBe("100");
  });

  it("hero switcher shows one card at a time and wraps around", () => {
    const { container } = renderPage();
    const shown = () => [...container.querySelectorAll('[id^="hero-"]:not([hidden])')].map((el) => el.id);
    expect(shown()).toEqual(["hero-upi"]);
    fireEvent.click(screen.getByRole("button", { name: "Pricing" }));
    expect(shown()).toEqual(["hero-price"]);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(shown()).toEqual(["hero-upi"]);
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

  it("keeps the sourced facts: what we sell, Calendly's currencies and what we don't do yet", () => {
    const { container } = renderPage();
    [SELL_MORE, CALENDLY_CURRENCIES, CALENDLY_UPI_REPLY.quote, NOT_YET].forEach((fact) => expect(container.textContent).toContain(fact));
  });
});
