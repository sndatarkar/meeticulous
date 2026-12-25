import { describe, it, expect, vi } from "vitest";
import { render, screen, within, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import ZohoBookingsAlternative, { FAQ } from "../compare/ZohoBookingsAlternative";
import { COMPETITORS } from "../../data/competitors";
import { PREMIUM_PLAN } from "../../data/plans";

vi.mock("../../hooks/useUtm", () => ({ default: () => ({}) }));
vi.mock("../../services/analytics", () => ({
  analytics: { page: vi.fn(), track: vi.fn() },
  EVENTS: { LP_VIEWED: "LP_VIEWED" },
}));

const Z = COMPETITORS.zoho;
const words = (s) => s.trim().split(/\s+/).length;
const renderPage = () => render(<MemoryRouter><ZohoBookingsAlternative /></MemoryRouter>);

describe("ZohoBookingsAlternative", () => {
  it("has exactly one h1", () => {
    renderPage();
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
  });

  it("has a sign-up CTA in the hero and at the end, and keeps the comparison link", () => {
    renderPage();
    expect(screen.getAllByRole("link", { name: "Start free" }).map((a) => a.getAttribute("href"))).toEqual(["/become-a-host", "/become-a-host"]);
    expect(screen.getByRole("link", { name: /see the side-by-side/i }).getAttribute("href")).toBe("#side-by-side");
  });

  it("shows Zoho's paidFrom and Meeticulous's monthly price in the table", () => {
    renderPage();
    const table = screen.getByRole("table");
    expect(within(table).getByText(Z.paidFrom)).toBeTruthy();
    expect(within(table).getByText(new RegExp(`₹${PREMIUM_PLAN.monthly} / month`))).toBeTruthy();
  });

  it("keeps the side-by-side a real table: Meeticulous first, a price per head, 9 rows in 3 groups", () => {
    renderPage();
    const table = within(screen.getByRole("table"));
    expect(table.getAllByRole("columnheader").map((h) => h.textContent)).toEqual(["Feature", "Meeticulous", Z.name]);
    expect(table.getByText(`₹${PREMIUM_PLAN.monthly}`)).toBeTruthy();
    expect(table.getByText(Z.basicMonthly)).toBeTruthy();
    // 3 group names + 9 facts + the price row
    expect(table.getAllByRole("rowheader")).toHaveLength(13);
  });

  it("what's different: first row open, one open at a time, every text and the plan prices in the DOM", () => {
    const { container } = renderPage();
    const rows = [...container.querySelectorAll('button[aria-controls^="diff-"]')];
    const panels = rows.map((r) => container.querySelector(`#${r.getAttribute("aria-controls")}`));
    const open = () => rows.map((r) => r.getAttribute("aria-expanded") === "true");
    expect(rows.map((r) => r.textContent)).toEqual([
      "UPI at booking, no gateway of your own", "Clear GST on fees", "GST is in the price", "Fees you can see up front",
    ]);
    expect(open()).toEqual([true, false, false, false]);
    [/no payment gateway account for you to open or run/, /you invoice your own service/, /Unlimited paid services and bookings on both/, /Paid services start at ₹100/]
      .forEach((text, i) => expect(panels[i].querySelector("p").textContent).toMatch(text));
    fireEvent.click(rows[2]);
    expect(open()).toEqual([false, false, true, false]);
    expect(panels.map((p) => p.hidden)).toEqual([true, true, false, true]);
    fireEvent.click(rows[2]); // the open row stays open
    expect(open()).toEqual([false, false, true, false]);
  });

  it("shows the plans: Starter, Pro and Zoho's three prices, with both pricing links", () => {
    const { container } = renderPage();
    const plans = within(container.querySelector("#plans"));
    expect(plans.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual(["Starter", "Pro", Z.name]);
    [`₹${PREMIUM_PLAN.monthly}`, Z.basicMonthly, Z.premiumMonthly].forEach((price) => expect(plans.getByText(price)).toBeTruthy());
    expect(plans.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual(["/pricing", Z.source]);
  });

  it("renders one <details> per FAQ entry, each 40-80 words", () => {
    const { container } = renderPage();
    expect(container.querySelectorAll("#faq details")).toHaveLength(FAQ.length);
    expect([...container.querySelectorAll("#faq details")].map((d) => d.open)).toEqual(FAQ.map((_, i) => i === 0));
    expect([...container.querySelectorAll("#faq details p")].map((p) => p.textContent)).toEqual(FAQ.map((f) => f.a));
    FAQ.forEach((f) => {
      expect(words(f.a)).toBeGreaterThanOrEqual(40);
      expect(words(f.a)).toBeLessThanOrEqual(80);
    });
  });

  it("shows the trademark / not-affiliated line", () => {
    renderPage();
    expect(screen.getByText(/is a trademark of its owner\. Meeticulous isn.t affiliated with Zoho Bookings/)).toBeTruthy();
  });

  it("keeps the short answer and hero sub inside their word budgets", () => {
    const { container } = renderPage();
    const short = words(container.querySelector("#short-answer p").textContent);
    expect(short).toBeLessThanOrEqual(35); // one-line verdict, not a paragraph
    const sub = words(container.querySelector("h1").nextElementSibling.textContent);
    expect(sub).toBeGreaterThanOrEqual(40);
    expect(sub).toBeLessThanOrEqual(60);
    expect(document.title.length).toBeLessThanOrEqual(60);
    const desc = document.head.querySelector('meta[name="description"]').getAttribute("content");
    expect(desc.length).toBeGreaterThanOrEqual(140);
    expect(desc.length).toBeLessThanOrEqual(160);
  });

  it("payment toggle starts on Zoho Bookings and switches lanes", () => {
    renderPage();
    const zoho = screen.getByRole("button", { name: Z.name });
    const bas = screen.getByRole("button", { name: "Meeticulous" });
    expect(zoho.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(bas);
    expect(bas.getAttribute("aria-pressed")).toBe("true");
    expect(zoho.getAttribute("aria-pressed")).toBe("false");
  });

  it("keeps every payment step's text in the page, for both products", () => {
    const { container } = renderPage();
    const text = container.querySelector("#who-handles-payment").textContent;
    ["3 of 5 steps on you", "1 of 4 steps on you", "Settlements happen in the account you run", "payment charge and tax included"].forEach((t) => expect(text).toContain(t));
  });

  it("switches product screens with a click and the arrow keys", () => {
    renderPage();
    const [page, checkout] = screen.getAllByRole("tab");
    expect(page.getAttribute("aria-selected")).toBe("true");
    fireEvent.click(checkout);
    expect(checkout.getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(checkout, { key: "ArrowRight" });
    expect(page.getAttribute("aria-selected")).toBe("true");
    expect(document.activeElement).toBe(page);
  });

  it("links every profession card to its page", () => {
    const { container } = renderPage();
    const links = [...container.querySelectorAll('main a[href^="/for/"], section a[href^="/for/"]')].map((a) => a.getAttribute("href"));
    expect(new Set(links).size).toBe(10);
  });
});
