import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, within, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import HostQuotes from "../../compare/simplybook/HostQuotes";
import { TESTIMONIALS } from "../../../data/testimonials";

const HOSTS = ["Mukesh Tidke", "Vishal Chaware", "Dr. Yukta Bawankar"]
  .map((name) => TESTIMONIALS.find((t) => t.name === name));

const renderSection = () => render(<MemoryRouter><HostQuotes /></MemoryRouter>);
const prev = () => screen.getByRole("button", { name: "Previous quote" });
const next = () => screen.getByRole("button", { name: "Next quote" });
const isOff = (button) => button.getAttribute("aria-disabled") === "true";

// jsdom has no layout: give the row the sizes it has on a phone (three cards, one in view).
const layout = ({ row = 375, content = 915 } = {}) => {
  vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(row);
  vi.spyOn(HTMLElement.prototype, "scrollWidth", "get").mockReturnValue(content);
  vi.spyOn(HTMLElement.prototype, "offsetLeft", "get").mockImplementation(function offsetLeft() {
    return this.tagName === "FIGURE" ? [...this.parentNode.children].indexOf(this) * 297 : 0;
  });
};

afterEach(() => {
  vi.restoreAllMocks();
  delete HTMLElement.prototype.scrollBy;
});

describe("HostQuotes (section 8 of /compare/simplybook-alternative)", () => {
  it("is a region named by its heading, which keeps its id and words", () => {
    renderSection();
    expect(screen.getByRole("heading", { level: 2, name: "What hosts say" }).id).toBe("quotes-title");
    expect(screen.getByRole("region", { name: "What hosts say" })).toBeTruthy();
  });

  it("shows three hosts in order, with the quote, name, role and photo exactly as in the data", () => {
    renderSection();
    const figures = screen.getAllByRole("figure");
    expect(figures).toHaveLength(3);
    figures.forEach((figure, i) => {
      const { quote, name, role, avatar } = HOSTS[i];
      expect(figure.querySelector("blockquote").textContent).toBe(`“${quote}”`);
      const caption = within(figure.querySelector("figcaption"));
      expect(caption.getByText(name)).toBeTruthy();
      expect(caption.getByText(role)).toBeTruthy();
      expect(figure.querySelector("img").getAttribute("src")).toBe(avatar);
      expect(figure.querySelector("img").getAttribute("alt")).toBe("");
      // Nothing else is said on their behalf: no stars, counts or companies.
      expect(figure.textContent).toBe(`“${quote}”${name}${role}`);
    });
  });

  it("shows initials, hidden from screen readers, when a photo fails to load", () => {
    renderSection();
    const yukta = screen.getAllByRole("figure")[2];
    fireEvent.error(yukta.querySelector("img"));
    expect(yukta.querySelector("img")).toBeNull();
    expect(within(yukta).getByText("YB").closest('[aria-hidden="true"]')).toBeTruthy();
  });

  it("starts with previous disabled and next available, then the other way round at the end", () => {
    layout();
    renderSection();
    expect(isOff(prev())).toBe(true);
    expect(isOff(next())).toBe(false);
    const row = screen.getByRole("region", { name: "Host quotes" });
    row.scrollLeft = 540;
    fireEvent.scroll(row);
    expect(isOff(prev())).toBe(false);
    expect(isOff(next())).toBe(true);
  });

  it("moves one card at a time, and a disabled button does nothing", () => {
    layout();
    const scrollBy = vi.fn();
    HTMLElement.prototype.scrollBy = scrollBy;
    renderSection();
    fireEvent.click(prev());
    expect(scrollBy).not.toHaveBeenCalled();
    fireEvent.click(next());
    expect(scrollBy).toHaveBeenCalledWith({ left: 297 });
  });

  it("is a keyboard stop only while there is something to scroll", () => {
    layout();
    const { unmount } = renderSection();
    expect(screen.getByRole("region", { name: "Host quotes" }).tabIndex).toBe(0);
    unmount();
    vi.restoreAllMocks();
    layout({ row: 1160, content: 1160 });
    renderSection();
    expect(screen.queryByRole("region", { name: "Host quotes" })).toBeNull();
    expect(screen.getAllByRole("figure")[0].parentNode.hasAttribute("tabindex")).toBe(false);
  });
});
