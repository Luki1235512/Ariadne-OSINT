export interface GkgLocation {
  type: number;
  name: string;
  latitude: number;
  longitude: number;
}

export interface GkgRecord {
  seenAt: Date;
  domain: string;
  url: string;
  themes: string[];
  locations: GkgLocation[];
  language: string | null;
  title: string | null;
}

const FIELD_COUNT = 27;

export function parseGkgLine(line: string): GkgRecord | null {
  const fields = line.split("\t");
  if (fields.length < FIELD_COUNT) {
    return null;
  }
  const seenAt = parseGdeltDate(fields[1] ?? "");
  if (seenAt === null) {
    return null;
  }
  return {
    seenAt,
    domain: fields[3] ?? "",
    url: fields[4] ?? "",
    themes: (fields[7] ?? "").split(";").filter((theme) => theme !== ""),
    locations: parseLocations(fields[9] ?? ""),
    language: /(?:^|;)srclc:([a-z]{3})/.exec(fields[25] ?? "")?.[1] ?? null,
    title: pageTitle(fields[26] ?? ""),
  };
}

function parseGdeltDate(value: string): Date | null {
  if (!/^\d{14}$/.test(value)) {
    return null;
  }
  const iso = `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}T${value.slice(8, 10)}:${value.slice(10, 12)}:${value.slice(12, 14)}Z`;
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? null : date;
}

function parseLocations(value: string): GkgLocation[] {
  return value.split(";").flatMap((entry) => {
    const [type, name, , , latitude, longitude] = entry.split("#");
    const location = {
      type: Number(type),
      name: (name ?? "").trim(),
      latitude: Number(latitude),
      longitude: Number(longitude),
    };
    const valid =
      Number.isInteger(location.type) &&
      location.name !== "" &&
      latitude !== undefined &&
      latitude !== "" &&
      longitude !== undefined &&
      longitude !== "" &&
      Math.abs(location.latitude) <= 90 &&
      Math.abs(location.longitude) <= 180;
    return valid ? [location] : [];
  });
}

function pageTitle(extras: string): string | null {
  const match = /<PAGE_TITLE>(.*?)<\/PAGE_TITLE>/s.exec(extras);
  if (match?.[1] === undefined) {
    return null;
  }
  const title = decodeEntities(match[1]).replace(/\s+/g, " ").trim();
  return title === "" ? null : title;
}

const NAMED_ENTITIES: Readonly<Record<string, string>> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

export function decodeEntities(value: string): string {
  return value.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (entity, body: string) => {
    if (body.startsWith("#")) {
      const code =
        body[1] === "x" || body[1] === "X" ? parseInt(body.slice(2), 16) : Number(body.slice(1));
      return Number.isInteger(code) && code > 0 && code <= 0x10ffff
        ? String.fromCodePoint(code)
        : entity;
    }
    return NAMED_ENTITIES[body.toLowerCase()] ?? entity;
  });
}
