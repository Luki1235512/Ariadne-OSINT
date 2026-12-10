import { describe, expect, it } from "vitest";
import type { EventSummary } from "@ariadne/shared";
import { reportsById } from "./reports";

function report(id: string, startsAt: string): EventSummary {
  return {
    id,
    displayName: `Report ${id}`,
    category: "military",
    publisher: "example.org",
    official: false,
    startsAt,
    point: [21, 52],
  };
}

const events = [
  report("a", "2026-12-07T10:00:00.000Z"),
  report("b", "2026-12-08T10:00:00.000Z"),
  report("c", "2026-12-06T10:00:00.000Z"),
  report("d", "2026-12-08T10:00:00.000Z"),
];

describe("reportsById", () => {
  it("returns the requested reports newest first, equal times by ID", () => {
    const page = reportsById(["a", "b", "d"], events);

    expect(page.shown.map((event) => event.id)).toEqual(["b", "d", "a"]);
    expect(page.total).toBe(3);
  });

  it("shows at most the limit but counts them all", () => {
    const page = reportsById(["a", "b", "c", "d"], events, 2);

    expect(page.shown.map((event) => event.id)).toEqual(["b", "d"]);
    expect(page.total).toBe(4);
  });

  it("leaves out reports that are no longer loaded", () => {
    expect(reportsById(["a", "gone"], events).total).toBe(1);
  });
});
