import { beforeAll, describe, expect, it, vi } from "vitest";
import { PRICES } from "../../../data/plans";
import { render } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import DentistPage from "../DentistPage";
import ProfessionLanding from "../ProfessionLanding";
import PROFESSION_LANDING from "../professionLandingData";
import PROFESSION_LANDING_V2 from "../professionLandingV2Data";

vi.mock("../../../hooks/useFoundingSpots", () => ({ default: () => null }));
vi.mock("../../../hooks/useLenis", () => ({ default: () => {} }));

// One page from each group: its own file, the v2 template, the v1 template.
describe("pricing on the /for/* pages", () => {
  beforeAll(() => {
    window.matchMedia ??= () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  });

  it.each([
    ["dentists", DentistPage, "var(--ca-primary)"],
    ["coaches", ProfessionLanding, "var(--v2-accent-cta)"],
    ["fitness", ProfessionLanding, "var(--v2-accent-cta)"], // moved from the v1 template to v2
    ["salon", ProfessionLanding, "var(--lp-primary)"], // data still on the v1 template
  ])("/for/%s shows the shared cards in its own colour", (slug, Page, theme) => {
    const { container } = render(
      <MemoryRouter initialEntries={[`/for/${slug}`]}>
        <Routes><Route path="/for/:profession" element={<Page />} /></Routes>
      </MemoryRouter>,
    );
    const cards = container.querySelector("#pricing .plan-cards--themed");
    expect(cards.style.getPropertyValue("--plan-theme")).toBe(theme);
    expect(cards.querySelectorAll(".plan-card")).toHaveLength(2);
    expect(container.querySelector('#pricing a[href="/pricing"]')).not.toBeNull();

    const nodes = [...document.head.querySelectorAll('script[type="application/ld+json"]')]
      .flatMap((el) => { const ld = JSON.parse(el.textContent); return ld["@graph"] || ld; });
    const [app] = nodes.filter((n) => n["@type"] === "SoftwareApplication");
    expect(app.offers.map((o) => [o.name, o.price])).toEqual([
      ["Starter plan", "0"], ["Pro plan (monthly)", "199"], ["Pro plan (yearly)", "1199"],
    ]);
    expect(app.offers[2].description).toBe(PRICES.foundingLine);
  });

  // The cards price Pro by the month. A price per day beside them ("~₹4 a day") did not match.
  it("no profession page shows a price per day in its numbers", () => {
    const pages = [...Object.values(PROFESSION_LANDING), ...Object.values(PROFESSION_LANDING_V2)];
    const shown = pages.flatMap((p) => p.stats || []).map((s) => `${s.prefix ?? ""}${s.to ?? s.value}${s.suffix ?? ""} ${s.label}`);
    expect(shown.length).toBeGreaterThan(40);
    expect(shown.filter((t) => /₹\s?[1-9]/.test(t))).toEqual([]);
  });
});
