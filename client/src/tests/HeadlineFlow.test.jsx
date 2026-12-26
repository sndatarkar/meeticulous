import { describe, it, expect } from "vitest";
import { render } from "@testing-library/react";
import fs from "node:fs";
import path from "node:path";
import HeadlineFlow, { FlowLast } from "../components/common/HeadlineFlow";

const src = (f) => fs.readFileSync(path.resolve(__dirname, "..", f), "utf-8");

describe("HeadlineFlow", () => {
  it("adds nothing to the headline's text and hides the drawing from screen readers", () => {
    const { container } = render(<h2>Why I built <HeadlineFlow>this.</HeadlineFlow></h2>);
    expect(container.querySelector("h2").textContent).toBe("Why I built this.");
    expect(container.querySelector("svg").getAttribute("aria-hidden")).toBe("true");
  });

  it("a whole headline keeps its words, with the curve behind the last one only", () => {
    const { container } = render(<h2><FlowLast text="own front desk." /></h2>);
    expect(container.querySelector("h2").textContent).toBe("own front desk.");
    expect(container.querySelector(".headline-flow").textContent).toBe("desk.");
  });

  it("is used at most twice per page, never the same drawing twice (BRAND_RULES)", () => {
    for (const f of ["pages/Home.jsx", "pages/for/ProfessionLanding.jsx", "pages/community/CommunityTeam.jsx", "pages/lists/ListPage.jsx", "pages/lists/ListsIndex.jsx", "pages/SubmitReview.jsx"]) {
      const uses = src(f).match(/<(HeadlineFlow|FlowLast)[^>]*>/g);
      expect(uses.length, f).toBeLessThanOrEqual(2);
      const drawings = uses.map((u) => u.match(/drawing="([^"]+)"/)?.[1] || "wave");
      expect(new Set(drawings).size, f).toBe(drawings.length);
    }
  });

  it("public headlines carry no italic serif phrase (founder, 2026-12-24)", () => {
    for (const f of ["pages/Home.jsx", "components/home/HomeHero.jsx", "components/about/HeroV2.jsx", "components/about/StorySections.jsx",
      "pages/Blog.jsx", "pages/Newsletter.jsx", "pages/EarningsCalculator.jsx", "pages/ReportBug.jsx", "pages/compare/CalendlyAlternative.jsx"]) {
      expect(src(f), f).not.toMatch(/font-serif/);
    }
  });
});
