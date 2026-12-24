import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, act, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import fs from "node:fs";
import path from "node:path";

let reduce = false;
vi.mock("framer-motion", async (importOriginal) => ({ ...(await importOriginal()), useReducedMotion: () => reduce }));
import HomeHero from "../components/home/HomeHero";

const item = (label) => ({ label, icon: `/${label.replace(/ /g, "-")}.svg` });
const living = {
  whoMs: 1000,
  askMs: 2000,
  sendMs: 3000,
  whos: [item("professionals"), item("physios"), item("CAs")],
  asks: [item("money"), item("reviews"), item("screenshots")],
  sends: [item("meeting links"), item("reminders"), item("follow-ups")],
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

  it("changes who every 1s, ask every 2s and send every 3s, and starts over at the end", () => {
    show();
    wait(1000);
    expect(headline()).toBe(line("physios", "money", "meeting links"));
    wait(1000);
    expect(headline()).toBe(line("CAs", "reviews", "meeting links"));
    wait(1000);
    expect(headline()).toBe(line("professionals", "reviews", "reminders"));
    wait(15000);
    expect(headline()).toBe(FIRST);
  });

  it.each([
    ["who", /^professionals\./, line("physios", "money", "meeting links")],
    ["ask", /^money\./, line("professionals", "reviews", "meeting links")],
    ["send", /^meeting links\./, line("professionals", "money", "reminders")],
  ])("tapping the %s word moves only that word and stops all changing", (_n, name, after) => {
    show();
    fireEvent.click(screen.getByRole("button", { name }));
    expect(headline()).toBe(after);
    wait(60000);
    expect(headline()).toBe(after);
  });

  it("never changes by itself under reduced motion, but tapping still works", () => {
    reduce = true;
    show();
    wait(60000);
    expect(headline()).toBe(FIRST);
    fireEvent.click(screen.getByRole("button", { name: /^professionals\./ }));
    expect(headline()).toBe(line("physios", "money", "meeting links"));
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

  it("every picture in the real headline exists, and none is in two lists", () => {
    const home = fs.readFileSync(path.resolve(__dirname, "../pages/Home.jsx"), "utf-8");
    const block = home.slice(home.indexOf("living: {"), home.indexOf('sub: "Appointment booking that does'));
    const files = [...block.matchAll(/"(\/images\/[^"]+)"/g)].map((m) => m[1]);
    expect(files.length).toBeGreaterThan(25);
    expect(new Set(files).size).toBe(files.length);
    // An ask or send always shows the drawing named after it, never another thing's picture.
    [...block.matchAll(/label: "([^"]+)", icon: "\/images\/hero\/words\/([^"]+)\.svg"/g)]
      .forEach(([, label, file]) => expect(file).toBe(label.toLowerCase().replace(/ /g, "-")));
    files.forEach((f) => expect(fs.existsSync(path.resolve(__dirname, "../../public" + f)), f).toBe(true));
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
