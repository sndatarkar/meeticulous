import { render, screen, fireEvent, act, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, it, expect, vi, afterEach } from "vitest";
import ProblemTabs from "../ProblemTabs";
import FreeOrPro, { OPTIONS } from "../FreeOrPro";
import HowSteps, { HOW_STEPS } from "../HowSteps";
import { PROBLEMS } from "../../../pages/Home";
import { PREMIUM_PLAN, STARTER_COMMISSION_PCT } from "../../../data/plans";

let inView = false;
vi.mock("framer-motion", async (orig) => ({ ...(await orig()), useInView: () => inView, useReducedMotion: () => false }));
afterEach(() => { inView = false; vi.useRealTimers(); });

const pressed = () => screen.getAllByRole("button").find((b) => b.getAttribute("aria-pressed") === "true").textContent;

describe("ProblemTabs", () => {
  const cards = PROBLEMS.map((p) => ({ ...p, scene: "page" }));
  it("shows one panel, keeps the rest in the HTML, and moves by click and arrow keys", () => {
    render(<ProblemTabs title="T" sub="S" cards={cards} />, { wrapper: MemoryRouter });
    expect(screen.getAllByRole("tabpanel")).toHaveLength(1);
    expect(screen.getAllByRole("tabpanel", { hidden: true })).toHaveLength(cards.length);
    fireEvent.click(screen.getByRole("tab", { name: cards[2].title }));
    expect(within(screen.getByRole("tabpanel")).getByRole("heading").textContent).toBe(cards[2].title);
    fireEvent.keyDown(screen.getByRole("tablist"), { key: "Home" });
    fireEvent.keyDown(screen.getByRole("tablist"), { key: "ArrowLeft" });
    expect(within(screen.getByRole("tabpanel")).getByRole("heading").textContent).toBe(cards.at(-1).title);
  });
});

describe("FreeOrPro", () => {
  it("takes its prices from the plan data", () => {
    render(<FreeOrPro />);
    expect(OPTIONS[0].body).toContain(`${STARTER_COMMISSION_PCT}%`);
    expect(OPTIONS[1].body).toContain(`₹${PREMIUM_PLAN.yearly.toLocaleString("en-IN")}`);
  });
  it("plays the routes in turn while on screen, and stops once someone picks one", () => {
    vi.useFakeTimers();
    inView = true;
    render(<FreeOrPro />);
    expect(pressed()).toContain(OPTIONS[0].title);
    act(() => vi.advanceTimersByTime(3600));
    expect(pressed()).toContain(OPTIONS[1].title);
    fireEvent.click(screen.getByRole("button", { name: new RegExp(OPTIONS[2].title) }));
    act(() => vi.advanceTimersByTime(20000));
    expect(pressed()).toContain(OPTIONS[2].title);
  });
});

describe("HowSteps", () => {
  it("lists the four steps, each with a described drawing, and starts sign-up", () => {
    const start = vi.fn();
    render(<HowSteps title="They book." sub="S" onStart={start} />);
    HOW_STEPS.forEach((s) => {
      expect(screen.getByRole("heading", { name: s.title })).toBeInTheDocument();
      expect(screen.getByRole("img", { name: s.alt })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole("button", { name: /get started/i }));
    expect(start).toHaveBeenCalled();
  });
});
