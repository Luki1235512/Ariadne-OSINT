import { describe, expect, it } from "vitest";
import { parseEventWindow } from "./eventWindow";

describe("parseEventWindow", () => {
  it("reads a known window from the address", () => {
    expect(parseEventWindow("?window=24h")).toBe("24h");
    expect(parseEventWindow("?object=pl%3Ateryt%3A14&window=30d")).toBe("30d");
  });

  it("falls back to 7 days when the window is missing or unknown", () => {
    expect(parseEventWindow("")).toBe("7d");
    expect(parseEventWindow("?window=1y")).toBe("7d");
    expect(parseEventWindow("?window=")).toBe("7d");
  });
});
