import type { SourceInput } from "@ariadne/shared";

export const GDELT_SOURCE_ID = "gdelt:gkg";

export function gdeltSource(retrievedAt: Date): SourceInput {
  return {
    id: GDELT_SOURCE_ID as SourceInput["id"],
    name: "GDELT Project: Global Knowledge Graph, translingual feed",
    publisher: "The GDELT Project",
    url: "https://www.gdeltproject.org/",
    license: "Free for any use, with a citation and a link to the GDELT Project",
    licenseUrl: "https://www.gdeltproject.org/about.html#termsofuse",
    retrievedAt: retrievedAt.toISOString(),
  };
}
