import { describe, it, expect } from "vitest";
import {
  ALL_PLANS, FREE_PLAN, PREMIUM_PLAN, PAID_PLANS, FOUNDING,
  PLAN_COLUMNS, PLAN_MATRIX, PREMIUM_PLAN_USD, PREMIUM_YEARLY_PER_MONTH,
  PREMIUM_ANNUAL_SAVING, PREMIUM_ANNUAL_SAVE_PCT, PREMIUM_PER_DAY,
  STARTER_COMMISSION_RATE, STARTER_COMMISSION_PCT, PRO_COMMISSION_RATE,
  PREMIUM_YEARLY_MONTHLY_EQUIV, PRO_MONTHLY_BREAKEVEN, PRO_ANNUAL_BREAKEVEN, GATEWAY_RATE, FOUNDING_PRICE_LINE, fillPrices, proPriceNow, breakEvenFor,
  PRO_SAVING_RATE, proSavingFromCommission, ALL_IN_EXAMPLE, PRICES,
  PLATFORM_FEE_INR, PLATFORM_FEE_FLOOR_INR, PLATFORM_FEE_LABEL,
} from "../plans";

describe("plan data", () => {
  it("exposes exactly two public plans", () => {
    expect(ALL_PLANS.map((p) => p.slug)).toEqual(["free", "premium"]);
    expect(PAID_PLANS.map((p) => p.slug)).toEqual(["premium"]);
    expect(PLAN_COLUMNS.map((c) => c.slug)).toEqual(["free", "premium"]);
  });

  it("every plan has the fields the cards render", () => {
    for (const p of ALL_PLANS) {
      expect(p.name).toBeTruthy();
      expect(p.slug).toBeTruthy();
      expect(p.tagline).toBeTruthy();
      expect(p.features.length).toBeGreaterThan(0);
      expect(p.persona.title).toBeTruthy();
    }
  });
});

// Prices shown to a customer are GST-INCLUSIVE — what Razorpay actually charges.
describe("pricing is coherent", () => {
  // v3.230 stores back-solved ex-GST bases; the engine adds GST (round2) on top.
  const charged = (base) => base + Math.round(base * 0.18 * 100) / 100;
  it("matches the DB ex-GST values grossed up by 18%, to the paisa", () => {
    expect(charged(168.64)).toBeCloseTo(PREMIUM_PLAN.monthly, 2); // ₹199.00
    expect(charged(1016.10)).toBeCloseTo(PREMIUM_PLAN.yearly, 2); // ₹1,199.00
    expect(charged(761.86)).toBeLessThanOrEqual(FOUNDING.yearly); // ₹898.99 — never above
  });

  it("a year genuinely costs less than twelve months", () => {
    expect(PREMIUM_PLAN.yearly).toBeLessThan(PREMIUM_PLAN.monthly * 12);
    expect(PREMIUM_ANNUAL_SAVING).toBe(1189);
    expect(PREMIUM_ANNUAL_SAVE_PCT).toBe(50);
    expect(PREMIUM_YEARLY_PER_MONTH).toBe(100); // ₹99.92, shown as "about ₹100 a month"
  });

  it("the founding offer is worded once, and placeholders fill or fail", () => {
    expect(FOUNDING_PRICE_LINE).toBe("Founding price: ₹899 a year for the first 100 Pro customers, locked for life. After those 100 places, Pro is ₹1,199 a year. GST included.");
    expect(fillPrices("Pro is {{proYear}} a year.")).toBe("Pro is ₹1,199 a year.");
    expect(() => fillPrices("{{proYaer}}")).toThrow(/proYaer/);
  });

  it("the per-day headline is under ₹10 and matches the yearly price", () => {
    const perDay = PREMIUM_PLAN.yearly / 365;
    expect(perDay).toBeLessThan(10);
    expect(PREMIUM_PER_DAY).toBe(`₹${perDay.toFixed(2)}`);
  });

  it("knows what checkout charges now, and where Pro starts to leave more", () => {
    expect(proPriceNow(true, true)).toBe(FOUNDING.yearly);
    expect(proPriceNow(true, false)).toBe(PREMIUM_PLAN.yearly);
    expect(proPriceNow(false, true)).toBe(PREMIUM_PLAN.monthly); // the offer is yearly only
    expect(breakEvenFor(PREMIUM_PLAN.yearly, true)).toBe(PRO_ANNUAL_BREAKEVEN);
    expect(breakEvenFor(PREMIUM_PLAN.monthly, false)).toBe(PRO_MONTHLY_BREAKEVEN);
    expect(breakEvenFor(FOUNDING.yearly, true)).toBe(1146); // 899 / 12 / 0.0654
  });

  it("free is actually free", () => {
    expect(FREE_PLAN.monthly).toBe(0);
    expect(FREE_PLAN.yearly).toBe(0);
  });
});

describe("comparison table", () => {
  const rows = PLAN_MATRIX.flatMap((s) => s.rows);

  it("every row has a value for both columns", () => {
    for (const section of PLAN_MATRIX) {
      expect(section.rows.length).toBeGreaterThan(0);
      for (const row of section.rows) {
        expect(row.label).toBeTruthy();
        expect(row).toHaveProperty("free");
        expect(row).toHaveProperty("premium");
      }
    }
  });

  it("is a detailed comparison — at least 20 features", () => {
    expect(rows.length).toBeGreaterThanOrEqual(20);
  });

  // "Don't write smaller numbers — say Limited with a tooltip." Every capped
  // free value is a limited(tip) object, never a bare integer in the cell.
  it("hides small free-plan numbers behind a Limited chip, never bare", () => {
    const limitedCells = rows.filter((r) => r.free && typeof r.free === "object" && r.free.v === "Limited");
    expect(limitedCells.length).toBeGreaterThan(0);
    for (const r of limitedCells) expect(r.free.tip).toBeTruthy(); // the real figure lives in the tooltip
    const freeText = rows.map((r) => r.free).filter((v) => typeof v === "string");
    for (const bare of ["2", "3", "10", "1", "1 (Google)", "10 per 6 months"]) {
      expect(freeText).not.toContain(bare);
    }
  });

  // advanced_reports / data_export etc. live in subscription_plans.features,
  // which NOTHING on the server reads. Listing them = a promise we don't keep.
  it("lists nothing the server does not enforce", () => {
    const labels = rows.map((r) => r.label.toLowerCase());
    for (const banned of ["advanced analytics", "data export", "custom fields", "recurring clients", "multiple availability schedules", "priority feature access", "powered by"]) {
      expect(labels).not.toContain(banned);
    }
  });
});

// The retired ladder must not resurface anywhere a customer can read it.
// NOTE: "Starter" is the LIVE free-plan name now — not a retired tier.
describe("no legacy tiers leak into display copy", () => {
  it("drops Host+ / Studio / Enterprise naming and old prices", () => {
    const blob = JSON.stringify({ ALL_PLANS, PLAN_MATRIX });
    for (const dead of ["Host+", "Studio", "Enterprise", "229", "555", "1,499", "3,650", "235", "1,179", "1,769", "5%"]) {
      expect(blob).not.toContain(dead);
    }
  });
});

// Pricing v2 (docs/pricing-v2-spec.md §1, §6).
describe("pricing v2", () => {
  const rows = PLAN_MATRIX.flatMap((s) => s.rows);
  const row = (label) => rows.find((r) => r.label === label);

  it("commission rows match the rate maps", () => {
    expect(row("Commission on appointments")).toMatchObject({ free: "9%", premium: "0%, no monthly limit" });
    expect(row("Commission on products, courses & memberships")).toMatchObject({ free: "12%", premium: "6%" });
    // Goods are all-in on both plans (2026-12-11); appointments only on Starter (2026-12-25).
    expect(row("Payment charge, GST, TDS & TCS on products, courses & memberships")).toMatchObject({ free: "Included", premium: "Included" });
    expect(row("Payment charge, GST, TDS & TCS on appointments")).toMatchObject({ free: "Included", premium: "At cost" });
  });

  it("the Platform Fee row says it is GST-inclusive, floored at ₹300, appointments only", () => {
    const fee = row("Platform Fee your guest pays");
    expect(fee.free).toBe(fee.premium);
    expect(fee.free).toMatch(/Platform Fee/);
    expect(fee.free).toMatch(/GST included/);
    expect(fee.free).toMatch(/none under ₹300/);
    expect(fee.free).not.toMatch(/\+ GST/);
  });

  it("founding is a cheaper yearly, then the standard price", () => {
    expect(FOUNDING).toMatchObject({ yearly: 899, nextYearly: PREMIUM_PLAN.yearly });
  });

  it("USD display price is $19 / $99", () => {
    expect(PREMIUM_PLAN_USD).toEqual({ monthly: 19, yearly: 99 });
  });

  it("lists no row the spec bans (calendar integrations, Explore priority until built)", () => {
    const labels = rows.map((r) => r.label.toLowerCase());
    expect(labels.some((l) => l.includes("calendar"))).toBe(false);
    expect(labels.some((l) => l.includes("explore"))).toBe(false);
  });

  it("derives canonical break-even thresholds and Platform Fee config", () => {
    expect(STARTER_COMMISSION_RATE).toBe(0.09);
    expect(STARTER_COMMISSION_PCT).toBe(9);
    expect(PRO_COMMISSION_RATE).toBe(0);
    expect(PREMIUM_YEARLY_MONTHLY_EQUIV).toBe(99.92);
    // Pro saves 9% less the 2.36% payment charge and 0.1% TDS a Pro host pays: 6.54%.
    expect(PRO_SAVING_RATE).toBe(0.0654);
    expect(proSavingFromCommission(90)).toBeCloseTo(65.4, 6);
    expect(PRO_MONTHLY_BREAKEVEN).toBe(3043);
    expect(PRO_ANNUAL_BREAKEVEN).toBe(1528);
    expect([PRICES.breakEvenYearly, PRICES.breakEvenMonthly]).toEqual(["₹1,530", "₹3,050"]);
    expect(ALL_IN_EXAMPLE).toEqual({ price: 1000, hostGets: 910 });
    expect([PRICES.starterOn1000, PRICES.starterNoPanOn1000, PRICES.starterKept]).toEqual(["₹910", "₹861", "91%"]);
    expect(GATEWAY_RATE).toBe(0.0236); // 0.02 × 1.18
    expect(PLATFORM_FEE_INR).toBe(10);
    expect(PLATFORM_FEE_FLOOR_INR).toBe(300);
    expect(PLATFORM_FEE_LABEL).toBe("Platform Fee");
    expect(JSON.stringify(ALL_PLANS).toLowerCase()).not.toContain("keep every rupee");
  });
});
