import { describe, expect, it } from "vitest";
import { EVENT_CATEGORIES, EventInput } from "@ariadne/shared";
import { DENSE_CLUSTER_SIZE, devReports } from "./reports.js";

const NOW = new Date("2026-12-15T12:00:00.000Z");
const HOUR = 60 * 60 * 1000;

function hoursAgo(startsAt: string): number {
  return (NOW.getTime() - Date.parse(startsAt)) / HOUR;
}

describe("devReports", () => {
  const reports = devReports(NOW);

  it("gives every report a valid event with a unique synthetic ID", () => {
    const ids = reports.map((report) => report.event.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const report of reports) {
      expect(report.event.id).toMatch(/^synthetic:event:/);
      expect(EventInput.safeParse(report.event).success).toBe(true);
    }
  });

  it("covers every category", () => {
    const categories = new Set(reports.map((report) => report.event.properties.category));
    expect([...categories].sort()).toEqual([...EVENT_CATEGORIES].sort());
  });

  it("puts several reports on one point", () => {
    const counts = new Map<string, number>();
    for (const report of reports) {
      const key = report.position.join(",");
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    expect(Math.max(...counts.values())).toBeGreaterThanOrEqual(EVENT_CATEGORIES.length);
  });

  it("has reports on both sides of the 24 hour and 7 day windows", () => {
    const ages = reports.map((report) => hoursAgo(report.event.startsAt));
    expect(ages.some((age) => age > 23.5 && age < 24)).toBe(true);
    expect(ages.some((age) => age > 24 && age < 24.5)).toBe(true);
    expect(ages.some((age) => age > 167.5 && age < 168)).toBe(true);
    expect(ages.some((age) => age > 168 && age < 168.5)).toBe(true);
    expect(Math.max(...ages)).toBeLessThan(30 * 24);
  });

  it("includes a dense cluster, places outside Poland and a report with missing fields", () => {
    expect(reports.filter((report) => report.event.id.includes(":dense-"))).toHaveLength(
      DENSE_CLUSTER_SIZE,
    );
    expect(reports.some((report) => report.position[0] < 14.1)).toBe(true);
    expect(reports.some((report) => report.position[0] > 24.2)).toBe(true);
    expect(
      reports.some(
        (report) =>
          report.event.properties.publisher === null &&
          report.event.properties.url === null &&
          report.event.properties.placeName === null,
      ),
    ).toBe(true);
  });

  it("places the reports the same way on every run", () => {
    const later = devReports(new Date(NOW.getTime() + HOUR));
    expect(later.map((report) => [report.event.id, report.position])).toEqual(
      reports.map((report) => [report.event.id, report.position]),
    );
  });
});
