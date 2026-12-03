import { describe, expect, it } from "vitest";
import { decodeEntities, parseGkgLine } from "./gkg.js";

function line(overrides: Partial<Record<number, string>> = {}): string {
  const fields = Array.from({ length: 27 }, () => "");
  fields[0] = "20261119151500-T1";
  fields[1] = "20261119151500";
  fields[2] = "1";
  fields[3] = "example.pl";
  fields[4] = "https://example.pl/swiat/drony-nad-lotwa/123";
  fields[7] = "ARMEDCONFLICT;MILITARY;TAX_FNCACT_SOLDIERS";
  fields[9] = "1#Latvia#LG#LG#57#25#LG;4#Riga, Riga, Latvia#LG#LG25#56.95#24.1#-2960561";
  fields[25] = "srclc:pol;eng:GT-POL 1.0";
  fields[26] =
    "<PAGE_TITLE>Drony nad &#x141;otw&#x105; &amp; NATO</PAGE_TITLE><PAGE_AUTHORS></PAGE_AUTHORS>";
  for (const [index, value] of Object.entries(overrides)) {
    fields[Number(index)] = value ?? "";
  }
  return fields.join("\t");
}

describe("parseGkgLine", () => {
  it("reads the fields we use", () => {
    expect(parseGkgLine(line())).toEqual({
      seenAt: new Date("2026-11-19T15:15:00Z"),
      domain: "example.pl",
      url: "https://example.pl/swiat/drony-nad-lotwa/123",
      themes: ["ARMEDCONFLICT", "MILITARY", "TAX_FNCACT_SOLDIERS"],
      locations: [
        { type: 1, name: "Latvia", latitude: 57, longitude: 25 },
        { type: 4, name: "Riga, Riga, Latvia", latitude: 56.95, longitude: 24.1 },
      ],
      language: "pol",
      title: "Drony nad Łotwą & NATO",
    });
  });

  it("keeps field positions when fields are empty", () => {
    const record = parseGkgLine(line({ 7: "", 9: "", 11: "" }));

    expect(record?.themes).toEqual([]);
    expect(record?.locations).toEqual([]);
    expect(record?.title).toBe("Drony nad Łotwą & NATO");
  });

  it("returns no title when the article has none", () => {
    expect(parseGkgLine(line({ 26: "<PAGE_AUTHORS>x</PAGE_AUTHORS>" }))?.title).toBeNull();
    expect(parseGkgLine(line({ 26: "<PAGE_TITLE>  </PAGE_TITLE>" }))?.title).toBeNull();
  });

  it("skips malformed places", () => {
    const record = parseGkgLine(
      line({ 9: "4#Nowhere#XX#XX##20#1;x;1#Poland#PL#PL#52#20#PL;4#Bad#XX#XX#95#20#1" }),
    );

    expect(record?.locations).toEqual([{ type: 1, name: "Poland", latitude: 52, longitude: 20 }]);
  });

  it("reads the language of a translated article, and none for an English one", () => {
    expect(parseGkgLine(line({ 25: "srclc:ukr;eng:GT-UKR 1.0" }))?.language).toBe("ukr");
    expect(parseGkgLine(line({ 25: "" }))?.language).toBeNull();
  });

  it("rejects a line with too few fields or a bad date", () => {
    expect(parseGkgLine("a\tb\tc")).toBeNull();
    expect(parseGkgLine(line({ 1: "yesterday" }))).toBeNull();
  });
});

describe("decodeEntities", () => {
  it.each([
    ["&#x15A;wi&#x119;tokrzyskie", "Świętokrzyskie"],
    ["Powsta&#x144;cze &#x2013; film", "Powstańcze – film"],
    ["&#8220;cytat&#8221;", "“cytat”"],
    ["a &amp; b &lt;c&gt; &quot;d&quot;", 'a & b <c> "d"'],
    ["&unknown; &#xZZ;", "&unknown; &#xZZ;"],
  ])("%s → %s", (raw, decoded) => {
    expect(decodeEntities(raw)).toBe(decoded);
  });
});
