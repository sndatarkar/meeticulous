import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, it, expect } from "vitest";
import TeamRow, { layout, place } from "../TeamRow";
import { team } from "../aboutContent";

const setup = () => render(<TeamRow />, { wrapper: MemoryRouter });
const tiles = () => within(screen.getByRole("list", { name: /meeticulous team/i })).getAllByRole("listitem", { hidden: true });
const [a, b] = team.members;

describe("TeamRow", () => {
  it("shows a card per member with name and position, then the open seat, and no numbers", () => {
    setup();
    expect(tiles()).toHaveLength(team.members.length + 1);
    team.members.forEach((m, i) => {
      expect(within(tiles()[i]).getByText(m.name)).toBeInTheDocument();
      expect(within(tiles()[i]).getByText(m.position)).toBeInTheDocument();
      expect(tiles()[i].textContent).not.toMatch(/\d/);
    });
    expect(screen.getByRole("link", { name: /join the team/i }).getAttribute("href")).toBe("/careers");
  });

  it("moving right parks the leaving card in the square, and pressing the square brings it back", () => {
    setup();
    expect(screen.getByRole("button", { name: /previous people/i })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: /next people/i }));
    const { square } = layout(1200);
    expect(tiles()[0].style.width).toBe(`${square}px`);
    expect(tiles()[0].style.height).toBe(`${square}px`);
    expect(tiles()[1].style.width).not.toBe(`${square}px`);
    fireEvent.click(screen.getByRole("button", { name: `Back to ${a.name}` }));
    expect(tiles()[0].style.width).not.toBe(`${square}px`);
  });

  it("goes on to the last card, then starts again from the first", () => {
    setup();
    const next = screen.getByRole("button", { name: /next people/i });
    const parked = () => tiles().filter((t) => t.dataset.parked).length;
    for (let i = 0; i < team.members.length; i += 1) fireEvent.click(next);
    expect(parked()).toBe(team.members.length); // only the open seat is left in the row
    fireEvent.click(next);
    expect(parked()).toBe(0);
  });

  it.each([1216, 335])("at %ipx no two people overlap, wherever the row has moved to", (width) => {
    const g = layout(width);
    const n = team.members.length + 1;
    for (let at = 0; at < n; at += 1) {
      const boxes = Array.from({ length: n }, (_, i) => place(i, at, g));
      boxes.forEach((p, i) => boxes.slice(i + 1).forEach((q) => {
        const apart = p.left + p.width <= q.left || q.left + q.width <= p.left || p.top + p.height <= q.top || q.top + q.height <= p.top;
        expect(apart).toBe(true);
      }));
      boxes.slice(0, at).forEach((p) => expect(p.left + p.width).toBeLessThanOrEqual(width));
    }
  });

  it("a drag moves the row without opening a bio; a press opens it and Escape closes it", () => {
    setup();
    const card = screen.getByRole("button", { name: new RegExp(`${b.name}.*View bio`) });
    fireEvent.pointerDown(card, { clientX: 400 });
    fireEvent.pointerUp(card, { clientX: 200 });
    fireEvent.click(card);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    fireEvent.click(card);
    expect(within(screen.getByRole("dialog")).getByText(b.bio)).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
