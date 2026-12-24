import { render, screen, fireEvent, within } from "@testing-library/react";
import { describe, it, expect } from "vitest";
import HostQuotes from "../HostQuotes";
import { testimonials, team } from "../aboutContent";

const current = () => document.querySelector('figure[aria-hidden="false"]');

describe("HostQuotes", () => {
  it("keeps every host's quote in the page and shows one at a time", () => {
    render(<HostQuotes />);
    testimonials.items.forEach((t) => {
      expect(screen.getByText((text) => text.includes(t.quote))).toBeInTheDocument();
    });
    expect(document.querySelectorAll('figure[aria-hidden="false"]')).toHaveLength(1);
    expect(current().textContent).toContain(testimonials.items[0].quote);
  });

  it("choosing a host shows that host's quote", () => {
    render(<HostQuotes />);
    const list = within(screen.getByRole("list", { name: /choose a host/i }));
    testimonials.items.forEach((t) => {
      const button = list.getByRole("button", { name: new RegExp(t.name.replace(/\./g, "\\.")) });
      fireEvent.click(button);
      expect(button.getAttribute("aria-pressed")).toBe("true");
      expect(current().textContent).toContain(t.quote);
      expect(current().textContent).toContain(t.name);
    });
  });

  it("renders the section heading", () => {
    render(<HostQuotes />);
    expect(screen.getByRole("heading", { name: testimonials.heading })).toBeInTheDocument();
  });

  it("never presents a team member as a customer", () => {
    // Pranav Kadoo and Tushar Malvi left the team page (founder, 2026-12-08)
    // and stay as host testimonials. No team member may appear as a customer.
    const staff = new Set(team.members.map((m) => m.name));
    testimonials.items.forEach((t) => expect(staff.has(t.name)).toBe(false));
  });
});
