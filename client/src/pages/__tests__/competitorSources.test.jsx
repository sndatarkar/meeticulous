import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { COMPETITORS, CHECKED_AT, CHECKED_LABEL } from "../../data/competitors";
import CalendlyAlternative from "../compare/CalendlyAlternative";
import AcuityAlternative from "../compare/AcuityAlternative";
import SetmoreAlternative from "../compare/SetmoreAlternative";
import SimplybookAlternative from "../compare/SimplybookAlternative";
import ZohoBookingsAlternative from "../compare/ZohoBookingsAlternative";
import TopmateVsMeeticulous from "../compare/TopmateVsMeeticulous";
import CalComAlternative from "../compare/CalComAlternative";
import TidyCalAlternative from "../compare/TidyCalAlternative";
import BookASlothVsMeeticulous from "../compare/BookASlothVsMeeticulous";

vi.mock("../../context/AuthContext", () => ({ useAuth: () => ({ startVendorGoogleAuth: vi.fn() }) }));
vi.mock("../../hooks/useUtm", () => ({ default: () => ({}) }));
vi.mock("../../hooks/useDocumentMeta", () => ({ default: () => {} }));
vi.mock("../../services/analytics", () => ({
  analytics: { page: vi.fn(), track: vi.fn() },
  EVENTS: { LP_VIEWED: "LP_VIEWED", LEAD_CAPTURED: "LEAD_CAPTURED", LP_CTA_CLICKED: "LP_CTA_CLICKED" },
}));

afterEach(cleanup);

// SEO M-2: every competitor claim cites its official pricing page and the date it was checked.
describe("competitor sources", () => {
  it("CHECKED_AT is an ISO date and the label names its month", () => {
    expect(CHECKED_AT).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(Number.isNaN(Date.parse(CHECKED_AT))).toBe(false);
    const month = new Date(CHECKED_AT).toLocaleString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
    expect(CHECKED_LABEL).toBe(month);
  });

  it("every competitor has an https source on its own domain", () => {
    Object.values(COMPETITORS).forEach((c) => {
      const url = new URL(c.source);
      expect(url.protocol, c.name).toBe("https:");
      expect(url.hostname.endsWith(c.domain), c.name).toBe(true);
    });
  });

  const PAGES = [
    ["calendly", CalendlyAlternative], ["acuity", AcuityAlternative], ["setmore", SetmoreAlternative],
    ["simplybook", SimplybookAlternative], ["zoho", ZohoBookingsAlternative], ["topmate", TopmateVsMeeticulous],
    ["bookasloth", BookASlothVsMeeticulous], ["calcom", CalComAlternative], ["tidycal", TidyCalAlternative],
  ];
  it.each(PAGES)("%s page links its source (nofollow, new tab) and shows the checked date", (key, Page) => {
    const { container } = render(<MemoryRouter><Page /></MemoryRouter>);
    const link = container.querySelector(`a[href="${COMPETITORS[key].source}"]`);
    expect(link).toBeTruthy();
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toMatch(/nofollow/);
    expect(link.getAttribute("rel")).toMatch(/noopener/);
    expect(container.textContent).toContain(CHECKED_LABEL);
  });
});
