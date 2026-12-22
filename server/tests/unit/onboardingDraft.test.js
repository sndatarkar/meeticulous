const { cleanDraft, encodeDraft, decodeDraft, GOALS } = require("../../utils/onboardingDraft");

const good = {
  profession: "life-coach",
  goal: "first_clients",
  service: { title: "Free discovery call", duration: 30, price: 0 },
  target: 3,
};

describe("cleanDraft", () => {
  test("keeps a valid draft as-is", () => {
    expect(cleanDraft(good)).toEqual(good);
  });

  test("rejects junk: not an object, no profession, no service", () => {
    expect(cleanDraft(null)).toBeNull();
    expect(cleanDraft("x")).toBeNull();
    expect(cleanDraft({ ...good, profession: "" })).toBeNull();
    expect(cleanDraft({ ...good, service: null })).toBeNull();
    expect(cleanDraft({ ...good, service: { ...good.service, title: "   " } })).toBeNull();
  });

  test("profession must be a slug", () => {
    expect(cleanDraft({ ...good, profession: "Life Coach<script>" })).toBeNull();
  });

  test("unknown goal is dropped, not fatal", () => {
    expect(cleanDraft({ ...good, goal: "be_famous" }).goal).toBeNull();
    expect(GOALS).toContain("paid_upfront");
  });

  test("price: whole rupees, never negative, capped", () => {
    expect(cleanDraft({ ...good, service: { ...good.service, price: -50 } })).toBeNull();
    expect(cleanDraft({ ...good, service: { ...good.service, price: 999.7 } }).service.price).toBe(999);
    expect(cleanDraft({ ...good, service: { ...good.service, price: 5000000 } })).toBeNull();
  });

  test("duration must be one of the offered lengths", () => {
    expect(cleanDraft({ ...good, service: { ...good.service, duration: 37 } })).toBeNull();
  });

  test("title trimmed and capped at 80", () => {
    const t = cleanDraft({ ...good, service: { ...good.service, title: `  ${"a".repeat(120)}  ` } }).service.title;
    expect(t).toHaveLength(80);
  });

  test("target clamped to 1–30, missing → null", () => {
    expect(cleanDraft({ ...good, target: 99 }).target).toBe(30);
    expect(cleanDraft({ ...good, target: 0 }).target).toBe(1);
    expect(cleanDraft({ ...good, target: undefined }).target).toBeNull();
  });
});

describe("encode/decode (rides the Google sign-in state)", () => {
  test("round-trips", () => {
    expect(decodeDraft(encodeDraft(good))).toEqual(good);
  });
  test("garbage decodes to null, never throws", () => {
    expect(decodeDraft("%%%not-base64")).toBeNull();
    expect(decodeDraft("")).toBeNull();
    expect(decodeDraft(undefined)).toBeNull();
  });
  test("oversized input refused", () => {
    expect(decodeDraft("a".repeat(5000))).toBeNull();
  });
});
