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

  it("stops when the last card is in view", () => {
    setup();
    const next = screen.getByRole("button", { name: /next people/i });
    for (let i = 0; i < 20; i += 1) fireEvent.click(next);
    expect(next).toBeDisabled();
    expect(tiles().at(-1).dataset.parked).toBeUndefined();
  });

  it("lays out phones with the square above the cards and never wider than the screen", () => {
    const g = layout(335);
    expect(g.top).toBeGreaterThan(g.square);
    expect(place(0, 0, g).left + g.card).toBeLessThanOrEqual(335);
    expect(place(0, 1, g)).toMatchObject({ left: 0, top: 0, width: g.square, height: g.square });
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
