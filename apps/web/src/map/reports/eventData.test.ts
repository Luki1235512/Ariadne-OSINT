import { describe, expect, it } from "vitest";
import { eventsGeoJson } from "./eventData";

describe("eventsGeoJson", () => {
  it("turns reports into point features with their ID and category", () => {
    const collection = eventsGeoJson([
      {
        id: "gdelt:article:abc",
        displayName: "A headline",
        category: "military",
        publisher: "example.org",
        official: false,
        startsAt: "2026-12-07T10:00:00.000Z",
        point: [21.01, 52.23],
      },
    ]);

    expect(collection).toEqual({
      type: "FeatureCollection",
      features: [
        {
          type: "Feature",
          id: "gdelt:article:abc",
          geometry: { type: "Point", coordinates: [21.01, 52.23] },
          properties: { id: "gdelt:article:abc", category: "military", highlighted: false },
        },
      ],
    });
  });

  it("marks the highlighted reports", () => {
    const report = {
      displayName: "A headline",
      category: "military",
      publisher: null,
      official: false,
      startsAt: "2026-12-07T10:00:00.000Z",
      point: [21, 52] as [number, number],
    };
    const collection = eventsGeoJson(
      [
        { ...report, id: "a" },
        { ...report, id: "b" },
      ],
      new Set(["b"]),
    );

    expect(collection.features.map((feature) => feature.properties.highlighted)).toEqual([
      false,
      true,
    ]);
  });

  it("gives an empty collection for no reports", () => {
    expect(eventsGeoJson([])).toEqual({ type: "FeatureCollection", features: [] });
  });
});
