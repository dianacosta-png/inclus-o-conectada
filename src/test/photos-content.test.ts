import { describe, expect, it } from "vitest";
import photos from "../content/photos.json";

describe("2026 gallery reset", () => {
  it("has zero numbered photos in 2026", () => {
    expect(photos.galleries.find(g => g.year === 2026)?.autoCount).toBe(0);
  });
  it("has no selected or uploaded photos in 2026", () => {
    const gallery = photos.galleries.find(g => g.year === 2026);
    expect(gallery?.photos).toEqual([]);
    expect(gallery?.uploads).toEqual([]);
  });
  it("preserves numbered photos from other years", () => {
    expect(photos.galleries.find(g => g.year === 2023)?.autoCount).toBe(123);
    expect(photos.galleries.find(g => g.year === 2025)?.autoCount).toBe(42);
  });
});
