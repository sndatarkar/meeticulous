import { describe, it, expect } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Switch from "../../compare/simplybook/Switch";

const renderSection = () => render(<MemoryRouter><Switch /></MemoryRouter>);

describe("Switch (section 7 of /compare/simplybook-alternative)", () => {
  it("is a region named by its heading, which keeps its id and words", () => {
    renderSection();
    const heading = screen.getByRole("heading", { level: 2, name: "How do I switch from SimplyBook.me?" });
    expect(heading.id).toBe("switch-title");
    expect(screen.getByRole("region", { name: "How do I switch from SimplyBook.me?" })).toBeTruthy();
  });

  it("lists the three steps in order, in an ordered list named by the heading", () => {
    renderSection();
    const list = screen.getByRole("list", { name: "How do I switch from SimplyBook.me?" });
    expect(list.tagName).toBe("OL");
    expect(within(list).getAllByRole("listitem")).toHaveLength(3);
    expect(within(list).getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "Sign in with Google", "Add your services and availability", "Share your link",
    ]);
  });

  it("shows 1, 2, 3 on the cards but hides them from screen readers, which number the list already", () => {
    renderSection();
    const items = screen.getAllByRole("listitem");
    items.forEach((li, i) => {
      expect(within(li).getByText(String(i + 1)).closest('[aria-hidden="true"]')).toBeTruthy();
    });
  });

  it("keeps the step text word for word", () => {
    renderSection();
    const [google, services, link] = screen.getAllByRole("listitem").map((li) => li.textContent.replace(/\u00a0/g, " "));
    expect(google).toContain("Hosts sign in with their Google account. There is no separate password to set up.");
    expect(services).toContain("Set your prices (paid services start at ₹100), durations and the hours you take bookings. Google Calendar and Meet work on both plans.");
    expect(link).toContain("Put your booking page link in your bio, on WhatsApp or in email. Clients pick a slot and pay by UPI or card.");
  });
});
