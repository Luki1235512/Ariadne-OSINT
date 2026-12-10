import { describe, expect, it } from "vitest";
import type { ObjectDetails } from "@ariadne/shared";
import { eventFacts } from "./event";

const report: ObjectDetails = {
  id: "gdelt:article:abc",
  type: "Event",
  displayName: "A headline",
  countryCode: null,
  properties: {
    kind: "media_report",
    category: "armed_conflict",
    official: false,
    url: "https://example.org/news/1",
    publisher: "example.org",
    placeName: "Przemysl, Podkarpackie, Poland",
    locationPrecision: "city",
  },
  updatedAt: "2026-12-07T15:00:00.000Z",
  time: { startsAt: "2026-12-07T14:45:00.000Z", endsAt: null },
  location: null,
  sources: [],
  links: { total: 0, items: [] },
};

describe("eventFacts", () => {
  it("describes a media report with labels people can read", () => {
    expect(eventFacts(report)).toEqual({
      typeLabel: "Media report",
      notice:
        "Media report, not an official source. " +
        "The place was inferred from the article's text by GDELT and is not confirmed.",
      reportedAt: "2026-12-07T14:45:00.000Z",
      publisher: "example.org",
      category: "Armed conflict",
      place: "Przemysl, Podkarpackie, Poland (city level)",
      url: "https://example.org/news/1",
    });
  });

  it("falls back to the plain property list when the link is not http or https", () => {
    const unsafe = { ...report, properties: { ...report.properties, url: "javascript:alert(1)" } };

    expect(eventFacts(unsafe)).toBeNull();
  });

  it("leaves out what the report does not have", () => {
    const sparse = {
      ...report,
      time: null,
      properties: {
        ...report.properties,
        url: null,
        publisher: null,
        placeName: null,
        locationPrecision: null,
      },
    };

    expect(eventFacts(sparse)).toMatchObject({
      reportedAt: null,
      publisher: null,
      place: null,
      url: undefined,
    });
  });

  it("returns null for other types and for unexpected properties", () => {
    expect(eventFacts({ ...report, type: "Location" })).toBeNull();
    expect(eventFacts({ ...report, properties: { kind: "something_else" } })).toBeNull();
  });
});
