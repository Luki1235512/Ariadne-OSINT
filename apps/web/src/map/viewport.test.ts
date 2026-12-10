import { describe, expect, it } from "vitest";
import { bboxParam, sameBbox, viewportBbox, type Bounds } from "./viewport";

function bounds(west: number, south: number, east: number, north: number): Bounds {
  return {
    getWest: () => west,
    getSouth: () => south,
    getEast: () => east,
    getNorth: () => north,
  };
}

describe("viewportBbox", () => {
  it("widens the view to a 0.1 degree grid", () => {
    expect(viewportBbox(bounds(14.123, 49.001, 24.151, 54.849))).toEqual({
      west: 14.1,
      south: 49,
      east: 24.2,
      north: 54.9,
    });
  });

  it("widens negative coordinates away from the view too", () => {
    expect(viewportBbox(bounds(-3.71, -0.05, -3.69, 0.05))).toEqual({
      west: -3.8,
      south: -0.1,
      east: -3.6,
      north: 0.1,
    });
  });

  it("gives the same box for small pans", () => {
    expect(viewportBbox(bounds(14.11, 49.01, 24.11, 54.81))).toEqual(
      viewportBbox(bounds(14.19, 49.09, 24.19, 54.89)),
    );
  });

  it("clamps a zoomed-out view that wraps around the world", () => {
    expect(viewportBbox(bounds(-400, -95, 400, 95))).toEqual({
      west: -180,
      south: -90,
      east: 180,
      north: 90,
    });
  });
});

describe("bboxParam", () => {
  it("writes the numbers the API accepts, without floating-point noise", () => {
    const bbox = viewportBbox(bounds(14.1000001, 49.3, 24.2, 54.7));

    expect(bboxParam(bbox)).toBe("14.1,49.3,24.2,54.7");
  });
});

describe("sameBbox", () => {
  const a = { west: 14.1, south: 49, east: 24.2, north: 54.9 };

  it("compares by value", () => {
    expect(sameBbox(a, { ...a })).toBe(true);
    expect(sameBbox(a, { ...a, north: 55 })).toBe(false);
    expect(sameBbox(null, null)).toBe(true);
    expect(sameBbox(a, null)).toBe(false);
  });
});
