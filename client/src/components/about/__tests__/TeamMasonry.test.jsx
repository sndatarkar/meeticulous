import { render, screen, fireEvent, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, it, expect } from "vitest";
import TeamMasonry from "../TeamMasonry";
import { team } from "../aboutContent";

const setup = () => render(<TeamMasonry />, { wrapper: MemoryRouter });

describe("TeamMasonry", () => {
  it("renders a clickable card per member (name + role)", () => {
    setup();
    team.members.forEach((m) => {
      expect(screen.getByRole("button", { name: new RegExp(`${m.name}.*${m.role}`, "i") })).toBeInTheDocument();
    });
  });

  it("opens a modal with bio and social icons, no CTA buttons", () => {
    setup();
    const m = team.members[0];
    fireEvent.click(screen.getByRole("button", { name: new RegExp(`${m.name}.*${m.role}`, "i") }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText(m.bio)).toBeInTheDocument();
    // Company social accounts aren't live yet: only the Meeticulous link (or a
    // member's own link) renders.
    const live = m.socials.filter((s) => s.type === "meeticulous" || (s.href && s.href !== "#"));
    expect(within(dialog).getAllByRole("link").length).toBe(live.length);
  });

  it("renders one photo tile per member with a hidden [ position ] / name / bio panel", () => {
    setup();
    const gallery = screen.getByRole("list", { name: /meeticulous team/i });
    // One tile per member, plus the trailing "open seat" join card.
    const all = within(gallery).getAllByRole("listitem");
    expect(all).toHaveLength(team.members.length + 1);
    const tiles = all.slice(0, team.members.length);
    team.members.forEach((m, i) => {
      const tile = within(tiles[i]);
      expect(tile.getByText(m.name)).toBeInTheDocument();
      expect(tile.getByText(`[ ${m.position} ]`)).toBeInTheDocument();
      expect(tile.getByText(m.bio)).toBeInTheDocument();
      // The hover panel carries the member's social icons (own links, new tab)…
      // Company social accounts aren't live yet: only the Meeticulous link (or a
      // member's own link) renders — same rule as the modal test above.
      const live = m.socials.filter((s) => s.type === "meeticulous" || (s.href && s.href !== "#"));
      const socials = tile.getAllByRole("link", { name: new RegExp(`^${m.name} on `) });
      expect(socials).toHaveLength(live.length);
      socials.forEach((a) => expect(a.getAttribute("target")).toBe("_blank"));
      // …and they are NOT nested inside the "View bio" button (invalid HTML).
      expect(tile.getByRole("button", { name: /view bio/i }).querySelector("a")).toBeNull();
    });
    // With a mouse, the photo shrinks on hover (never slides out — that cropped
    // faces), alternating: even tiles anchor to the top, odd tiles to the bottom.
    const photoLayer = (t) => t.querySelector('[class*="group-hover:h-[58%]"]');
    expect(photoLayer(tiles[0]).className).toMatch(/(^| )lg:mouse:top-0( |$)/);
    expect(photoLayer(tiles[1]).className).toMatch(/(^| )lg:mouse:bottom-0( |$)/);
    tiles.forEach((t) => expect(t.innerHTML).not.toContain("translate-y-[42%]"));
    // No carousel controls any more.
    expect(screen.queryByRole("region", { name: /meeticulous team/i })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /next/i })).not.toBeInTheDocument();
  });

  // Phones show the panel all the time. A fixed-height tile cut off the role and
  // name there, and every other card was upside down (bug reports, 2026-12-17).
  it("on touch screens is a plain photo-then-text card that grows with its text", () => {
    setup();
    const tiles = within(screen.getByRole("list", { name: /meeticulous team/i })).getAllByRole("listitem");
    tiles.forEach((li) => {
      const tile = li.firstElementChild;
      const classes = [...tile.querySelectorAll("*"), tile].flatMap((el) => String(el.getAttribute("class") || "").split(/\s+/));
      // Nothing squeezes the photo or fixes the tile's height outside (hover: hover).
      expect(classes.filter((c) => c.startsWith("[@media(hover:none)]:h-"))).toEqual([]);
      expect(tile.className.split(/\s+/)).not.toContain("aspect-[3/4]");
      // Photo first, text second, in the same order in every tile.
      const photo = tile.querySelector('[class*="group-hover:h-[58%]"]');
      const role = within(li).getByText(/^\[ .+ \]$/);
      expect(photo.compareDocumentPosition(role) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
      expect(photo.className.split(/\s+/)).not.toContain("absolute");
      expect(photo.className.split(/\s+/)).toContain("aspect-square");
    });
  });

  it("ends the team grid with an 'open seat' Join the team card linking to careers", () => {
    setup();
    const gallery = screen.getByRole("list", { name: /meeticulous team/i });
    const last = within(gallery).getAllByRole("listitem").pop();
    const link = within(last).getByRole("link", { name: /join the team/i });
    expect(link.getAttribute("href")).toBe("/careers");
    expect(within(last).getByText("This could be you")).toBeInTheDocument();
    // Only one Join link on the section (the old standalone button is gone).
    expect(screen.getAllByRole("link", { name: /join the team/i })).toHaveLength(1);
  });

  it("closes the modal on Escape", () => {
    setup();
    const m = team.members[0];
    fireEvent.click(screen.getByRole("button", { name: new RegExp(`${m.name}.*${m.role}`, "i") }));
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
