import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

import YearCalculator, { ticksFor } from "../YearCalculator";
import { PRICES } from "../../../data/plans";

const setup = (founding = true) => render(<MemoryRouter><YearCalculator founding={founding} /></MemoryRouter>);
const verdict = (c) => c.querySelector(".calc-win");

describe("the year calculator", () => {
  it("opens on eight ₹1,000 sessions, where Pro wins", () => {
    const { container } = setup();
    expect(verdict(container).dataset.winner).toBe("pro");
    expect(verdict(container).querySelector('[role="img"]').getAttribute("aria-label")).toBe("₹5,357");
    expect(verdict(container).querySelector("a").getAttribute("href")).toContain("plan=premium");
    expect(container.querySelector(".calc-slots").textContent).toContain("5\u00a0sessions");
  });

  it("says stay on Starter when Starter is cheaper", () => {
    const { container } = setup();
    fireEvent.change(screen.getByLabelText("Price of one session"), { target: { value: "₹500" } });
    fireEvent.change(screen.getByLabelText("Bookings a month"), { target: { value: "1" } });
    expect(verdict(container).dataset.winner).toBe("starter");
    expect(verdict(container).textContent).toContain("Stay on Starter");
    expect(verdict(container).querySelector("a").getAttribute("href")).toBe("/become-a-host");
  });

  it("steps to round numbers and stops at zero", () => {
    setup();
    const count = screen.getByLabelText("Bookings a month");
    fireEvent.change(count, { target: { value: "12" } });
    fireEvent.click(screen.getByLabelText("More: Bookings a month"));
    expect(count.value).toBe("15");
    fireEvent.click(screen.getByLabelText("Less: Bookings a month"));
    expect(count.value).toBe("10");
    fireEvent.click(screen.getByLabelText("Less: Bookings a month"));
    expect(count.value).toBe("9");
    fireEvent.change(count, { target: { value: "" } });
    expect(screen.getByLabelText("Less: Bookings a month").disabled).toBe(true);
  });

  it("uses the full yearly price once founding places are gone", () => {
    expect(setup(false).container.textContent).toContain(`Pro at ${PRICES.proYear} a year`);
  });

  it("always covers the highest value with round gridlines", () => {
    for (const max of [0, 1, 648, 899, 8640, 15840, 1079101]) {
      const t = ticksFor(max);
      expect(t[t.length - 1]).toBeGreaterThanOrEqual(max);
      expect(t.length).toBeLessThanOrEqual(5);
    }
  });
});
