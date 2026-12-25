import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import BlogSeoPricing from "../BlogSeoPricing";
import { PRICES } from "../../../data/plans";

const spots = vi.fn();
vi.mock("../../../hooks/useFoundingSpots", () => ({ default: () => spots() }));
const region = vi.fn(() => "IN");
vi.mock("../../../lib/pricingRegion", () => ({ getPricingRegion: () => region() }));

const OPEN = { limit: 100, taken: 0, left: 100, open: true };
const setup = (props) => render(<MemoryRouter><BlogSeoPricing {...props} /></MemoryRouter>);
const bigPrices = () => screen.getAllByRole("img", { name: /^[₹$]/ }).map((n) => n.getAttribute("aria-label"));

describe("the two plan cards", () => {
  beforeEach(() => { spots.mockReturnValue(OPEN); region.mockReturnValue("IN"); });

  it("shows what checkout charges while founding places are open, and the price after them", () => {
    const { container } = setup();
    expect(bigPrices()).toEqual(["₹0", PRICES.founding]);
    expect(container.textContent).toContain(`then ${PRICES.proYear} a year`);
  });

  it.each([["the offer is closed or the count failed", null], ["the count is still loading", undefined]])(
    "shows the standard price when %s", (_, value) => {
      spots.mockReturnValue(value);
      const { container } = setup();
      expect(bigPrices()).toEqual(["₹0", PRICES.proYear]);
      expect(container.textContent).not.toContain(PRICES.founding);
    });

  it.each([["open", OPEN, "₹75", PRICES.founding], ["closed", null, "₹100", PRICES.proYear]])(
    "on a /for page, shows a monthly figure and the yearly charge with founding %s", (_, value, monthly, charged) => {
      spots.mockReturnValue(value);
      const { container } = setup({ theme: "var(--ca-primary)" });
      expect(bigPrices()).toEqual(["₹0", monthly]);
      expect(container.textContent).toContain(`${charged} billed yearly`);
      expect(container.querySelector(".plan-cards--themed").style.getPropertyValue("--plan-theme")).toBe("var(--ca-primary)");
      expect(container.querySelector(".plan-mascot")).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Monthly" }));
      expect(bigPrices()).toEqual(["₹0", PRICES.proMonth]);
      expect(container.textContent).toContain("Billed monthly.");
    });

  it("on a /for page outside India, shows the USD monthly figure and the yearly charge", () => {
    region.mockReturnValue("INTL");
    const { container } = setup({ theme: "var(--ca-primary)" });
    expect(bigPrices()).toEqual(["$0", "$8.25"]);
    expect(container.textContent).toContain("$99 billed yearly");
    expect(container.textContent).not.toContain("₹");
  });

  it("has no founding price on monthly billing", () => {
    const { container } = setup();
    fireEvent.click(screen.getByRole("button", { name: "Monthly" }));
    expect(bigPrices()).toEqual(["₹0", PRICES.proMonth]);
    expect(container.textContent).not.toContain(PRICES.founding);
  });

  it("puts Starter first, and every plan name before its price", () => {
    const { container } = setup();
    const text = [...container.querySelectorAll("*")].filter((n) => n.matches('h3, [role="img"]')).map((n) => n.getAttribute("aria-label") || n.textContent);
    expect(text).toEqual(["Starter", "₹0", "Pro", PRICES.founding]);
  });

  it("shows the USD list price and no rupee offer outside India", () => {
    region.mockReturnValue("INTL");
    const { container } = setup();
    expect(bigPrices()).toEqual(["$0", "$99"]);
    expect(container.textContent).not.toContain("₹");
    expect(screen.getByRole("link", { name: "Get early access" })).toHaveAttribute("href", "/contact");
  });

  it("sends each button to signup, Pro with its plan", () => {
    const { container } = setup();
    expect([...container.querySelectorAll("a")].map((a) => a.getAttribute("href"))).toEqual(["/become-a-host", "/become-a-host?plan=premium"]);
  });
});
