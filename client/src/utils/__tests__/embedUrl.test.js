import { describe, it, expect } from "vitest";
import { toEmbedUrl } from "../embedUrl";

describe("toEmbedUrl", () => {
  const yt = "https://www.youtube-nocookie.com/embed/abc123";
  it.each([
    "https://www.youtube.com/watch?v=abc123&t=5",
    "https://youtu.be/abc123",
    "https://www.youtube.com/shorts/abc123",
    "https://www.youtube.com/embed/abc123",
  ])("maps YouTube %s", (u) => expect(toEmbedUrl(u)).toBe(yt));
  it("maps Vimeo", () => expect(toEmbedUrl("https://vimeo.com/76979871")).toBe("https://player.vimeo.com/video/76979871"));
  it("maps Drive view to preview", () => expect(toEmbedUrl("https://drive.google.com/file/d/FILEID/view?usp=sharing")).toBe("https://drive.google.com/file/d/FILEID/preview"));
  it("leaves other links unchanged", () => {
    expect(toEmbedUrl("https://example.com/v.mp4")).toBe("https://example.com/v.mp4");
    expect(toEmbedUrl(null)).toBe(null);
  });
});
