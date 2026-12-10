import { EventProperties, type ObjectDetails } from "@ariadne/shared";
import { safeUrl } from "../format";

const CATEGORY_LABELS: Readonly<Record<EventProperties["category"], string>> = {
  armed_conflict: "Armed conflict",
  military: "Military",
  terrorism: "Terrorism",
  protest: "Protest",
  politics: "Politics",
};

const PRECISION_LABELS: Readonly<
  Record<NonNullable<EventProperties["locationPrecision"]>, string>
> = {
  country: "country level",
  region: "region level",
  city: "city level",
};

export interface EventFacts {
  typeLabel: string;
  notice: string;
  reportedAt: string | null;
  publisher: string | null;
  category: string;
  place: string | null;
  url: string | undefined;
}

export function eventFacts(object: ObjectDetails): EventFacts | null {
  if (object.type !== "Event") {
    return null;
  }
  const parsed = EventProperties.safeParse(object.properties);
  if (!parsed.success) {
    return null;
  }
  const event = parsed.data;
  const precision =
    event.locationPrecision === null ? "" : ` (${PRECISION_LABELS[event.locationPrecision]})`;
  return {
    typeLabel: "Media report",
    notice: [
      event.official ? "Official source." : "Media report, not an official source.",
      "The place was inferred from the article's text by GDELT and is not confirmed.",
    ].join(" "),
    reportedAt: object.time?.startsAt ?? null,
    publisher: event.publisher,
    category: CATEGORY_LABELS[event.category],
    place: event.placeName === null ? null : `${event.placeName}${precision}`,
    url: safeUrl(event.url),
  };
}
