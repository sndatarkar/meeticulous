import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import WholeBill from "../WholeBill";
import AllInNote from "../AllInNote";
import { ALL_IN_NOTE } from "../../../data/allIn";

describe("WholeBill", () => {
  it("shows five included lines, one 9% total and ₹910, with ours before Topmate's", () => {
    render(<WholeBill />);
    const [ours, theirs] = screen.getAllByRole("article");
    expect(within(ours).getAllByText("Included")).toHaveLength(5);
    expect(within(ours).getByText("9% (₹90)")).toBeInTheDocument();
    expect(within(ours).getByText("₹910")).toBeInTheDocument();
    expect(within(theirs).getByText("about ₹142")).toBeInTheDocument();
    expect(within(theirs).getByText("about ₹858")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "topmate.io" })).toHaveAttribute("href", "https://topmate.io");
  });
  it("can stand alone, without the comparison", () => {
    render(<WholeBill compare={false} />);
    expect(screen.getAllByRole("article")).toHaveLength(1);
    expect(screen.queryByText(/Topmate/)).toBeNull();
  });
});

describe("AllInNote", () => {
  const badge = () => screen.getByRole("button", { name: "What the 9% covers" });

  it("opens on keyboard focus and closes on Escape", () => {
    render(<AllInNote />);
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.focus(badge());
    expect(screen.getByRole("tooltip").textContent).toBe(ALL_IN_NOTE);
    expect(badge()).toHaveAttribute("aria-describedby", screen.getByRole("tooltip").id);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  // A phone sends pointerdown, mouseenter, focus, click for one tap: the card must still be open after it.
  const tap = () => {
    fireEvent.pointerDown(badge(), { pointerType: "touch" });
    fireEvent.mouseEnter(badge());
    fireEvent.focus(badge());
    fireEvent.click(badge());
  };
  it("stays open after one tap and closes on a tap outside", () => {
    render(<><AllInNote /><p>outside</p></>);
    tap();
    expect(screen.getByRole("tooltip")).toBeInTheDocument();
    fireEvent.pointerDown(screen.getByText("outside"));
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("opens on hover, and a mouse click keeps it open", () => {
    render(<AllInNote />);
    fireEvent.mouseEnter(badge());
    fireEvent.pointerDown(badge(), { pointerType: "mouse" });
    fireEvent.click(badge());
    expect(screen.getByRole("tooltip")).toBeInTheDocument();
  });
});
