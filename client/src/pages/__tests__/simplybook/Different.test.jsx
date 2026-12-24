import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Different from "../../compare/simplybook/Different";

// jsdom has no layout: the pressed title sits 600px down, and 340px higher up once the item
// above it has closed.
const press = ({ phone }) => {
  vi.stubGlobal("matchMedia", (query) => ({ matches: phone && query === "(max-width: 1023px)" }));
  const scrollBy = vi.fn();
  vi.stubGlobal("scrollBy", scrollBy);
  render(<MemoryRouter><Different /></MemoryRouter>);
  const button = screen.getByRole("button", { name: "No booking cap on either plan" });
  button.getBoundingClientRect = () => ({ top: button.getAttribute("aria-expanded") === "true" ? 260 : 600 });
  fireEvent.click(button);
  return scrollBy;
};

afterEach(() => vi.unstubAllGlobals());

describe("Different: the pressed title stays under the finger", () => {
  it("scrolls by as much as the title moved while pictures sit inside the items", () => {
    const scrollBy = press({ phone: true });
    expect(scrollBy).toHaveBeenCalledTimes(1);
    expect(scrollBy).toHaveBeenCalledWith({ top: -340, behavior: "instant" });
  });

  it("leaves the page where it is from 1024px, where the picture has its own panel", () => {
    expect(press({ phone: false })).not.toHaveBeenCalled();
  });
});
