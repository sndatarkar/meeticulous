import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import fs from "node:fs";
import path from "node:path";

let reduce = false;
vi.mock("framer-motion", async (importOriginal) => ({ ...(await importOriginal()), useReducedMotion: () => reduce }));
import HomeHero from "../components/home/HomeHero";

const item = (label) => ({ label, logo: `/${label.replace(/ /g, "-")}.svg` });
const living = {
  pairMs: 5000,
  askMs: 3000,
  pairs: [
    { who: item("professionals"), send: item("meeting links") },
    { who: item("physios"), send: item("reminders") },
    { who: item("CAs"), send: item("follow-ups") },
  ],
  asks: [item("money"), item("reviews"), item("screenshots")],
};
const hero = { title: "Plain headline", accent: "stays", sub: "Sub", cta: "Claim my link" };
const show = (props = { living }) => render(<MemoryRouter><HomeHero {...hero} {...props} /></MemoryRouter>);
const headline = () => document.querySelector("h1").textContent.replace(/\s+/g, " ").trim();
const line = (who, ask, send) => `For ${who} who hate asking for ${ask} and sending ${send}.`;
const wait = (ms) => act(() => { vi.advanceTimersByTime(ms); });
const FIRST = line("professionals", "money", "meeting links");

describe("homepage headline with changing words", () => {
  let webdriver = false;
  beforeEach(() => {
    vi.useFakeTimers();
    reduce = false;
    webdriver = false;
    Object.defineProperty(navigator, "webdriver", { get: () => webdriver, configurable: true });
  });
  afterEach(() => { vi.useRealTimers(); delete navigator.webdriver; });

  it("starts on the first item of each word, with no other label in the HTML", () => {
    show();
    expect(headline()).toBe(FIRST);
    expect(screen.getByRole("heading", { level: 1, name: FIRST })).toBeInTheDocument();
    expect(document.body.innerHTML).not.toMatch(/physios|reviews|follow-ups/);
  });

  it("changes who + send together every 5s, and the ask every 3s", () => {
    show();
    wait(3000);
    expect(headline()).toBe(line("professionals", "reviews", "meeting links"));
    wait(2000);
    expect(headline()).toBe(line("physios", "reviews", "reminders"));
    wait(10000);
    expect(headline()).toMatch(/^For professionals .* meeting links\.$/);
  });

  it.each([["who", /^professionals\./], ["send", /^meeting links\./]])(
    "tapping the %s word moves both linked words and stops all changing", (_n, name) => {
      show();
      fireEvent.click(screen.getByRole("button", { name }));
      const after = line("physios", "money", "reminders");
      expect(headline()).toBe(after);
      wait(60000);
      expect(headline()).toBe(after);
    });

  it("tapping the ask word moves only that word", () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: /^money\./ }));
    expect(headline()).toBe(line("professionals", "reviews", "meeting links"));
  });

  it("never changes by itself under reduced motion, but tapping still works", () => {
    reduce = true;
    show();
    wait(60000);
    expect(headline()).toBe(FIRST);
    fireEvent.click(screen.getByRole("button", { name: /^professionals\./ }));
    expect(headline()).toMatch(/physios.*reminders/);
  });

  it("stays on the first items in the prerender browser", () => {
    webdriver = true;
    show();
    wait(60000);
    expect(headline()).toBe(FIRST);
  });

  it("stops for good once the visitor starts on the link box", () => {
    show();
    const box = screen.getByLabelText("Your booking link");
    fireEvent.focus(box);
    fireEvent.blur(box);
    wait(60000);
    expect(headline()).toBe(FIRST);
  });

  it("waits while hovered, while focused and while the tab is hidden", () => {
    show();
    const p = document.querySelector(".living-headline");
    fireEvent.mouseEnter(p); wait(20000);
    expect(headline()).toBe(FIRST);
    fireEvent.mouseLeave(p);
    const word = screen.getAllByRole("button")[0];
    fireEvent.focus(word); wait(20000);
    expect(headline()).toBe(FIRST);
    fireEvent.blur(word);
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    act(() => { document.dispatchEvent(new Event("visibilitychange")); });
    wait(20000);
    expect(headline()).toBe(FIRST);
    hidden.mockReturnValue(false);
    act(() => { document.dispatchEvent(new Event("visibilitychange")); });
    wait(3000);
    expect(headline()).toMatch(/asking for reviews/);
    hidden.mockRestore();
  });

  it("has no live region, so screen readers are not interrupted", () => {
    show();
    expect(document.querySelector("[aria-live], [role=status], [role=alert]")).toBeNull();
  });

  it("/appointment-booking-software keeps its plain headline", () => {
    show({ long: true });
    expect(headline()).toBe("Plain headline stays");
    expect(document.querySelector(".cycle-word")).toBeNull();
    const src = (f) => fs.readFileSync(path.resolve(__dirname, "../pages", f), "utf-8");
    expect(src("AppointmentBookingSoftware.jsx")).not.toMatch(/\bliving:/);
    expect(src("Home.jsx")).toMatch(/\bliving: \{/);
  });
});
