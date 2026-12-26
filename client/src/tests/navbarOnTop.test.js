import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";

const src = (f) => fs.readFileSync(path.resolve(__dirname, "..", f), "utf-8");

// BRAND_RULES "Navbar on top". jsdom does not paint, so this guards the wiring.
describe("an open navbar menu sits above the page", () => {
  it("lifts the bar while a menu is open", () => {
    expect(src("index.css")).toMatch(/\.mt-sitenav:has\([^{]*\.mt-mega\[data-open="true"\][^{]*\{ z-index: var\(--z-overlay\)/);
    for (const f of ["components/common/Navbar.jsx", "components/community/CommunityNavbar.jsx"]) {
      expect(src(f), f).toMatch(/<header className=[^>]*mt-sitenav/);
    }
  });

  it("dims the page and the notch by the same amount while the mega menu is open", () => {
    const css = src("index.css");
    expect(css).toMatch(/\.mt-sitenav::before \{[^}]*background: var\(--mega-scrim\)[^}]*pointer-events: none/);
    expect(css).toMatch(/\.mt-sitenav:has\(\.mt-mega\[data-open="true"\]\)::before \{ opacity: 1/);
    expect(src("components/common/Navbar.jsx")).toContain("fill: 'var(--mega-scrim)'");
  });

  it("puts the phone menu and its backdrop on the same level", () => {
    const portal = src("components/common/Navbar.jsx").split("{menuOpen && createPortal(")[1];
    expect(portal.match(/fixed [^"]*z-\[var\(--z-overlay\)\]/g)).toHaveLength(4);
  });

  it("keeps the Cal.com booking demo's layers inside its window", () => {
    expect(src("pages/compare/calcom/BookingDemo.jsx")).toMatch(/"cal-demo [^"]*\bisolate\b/);
  });
});
