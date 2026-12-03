import { describe, expect, it } from "vitest";
import { filesToRead, fileTime, fileUrlAt } from "./schedule.js";

const base = "https://data.gdeltproject.org/gdeltv2/";
const url = (stamp: string) => `${base}${stamp}.translation.gkg.csv.zip`;

describe("fileTime", () => {
  it("reads the time from a file's name", () => {
    expect(fileTime(url("20261203144500"))).toEqual(new Date("2026-12-03T14:45:00Z"));
  });

  it("finds no time in other addresses", () => {
    expect(fileTime(`${base}lastupdate-translation.txt`)).toBeNull();
  });
});

describe("fileUrlAt", () => {
  it("builds the address of another file of the same feed", () => {
    expect(fileUrlAt(url("20261203144500"), new Date("2026-12-03T23:45:00Z"))).toBe(
      url("20261203234500"),
    );
  });
});

describe("filesToRead", () => {
  it("lists the files after the last one read, oldest first", () => {
    expect(filesToRead(url("20261203150000"), new Date("2026-12-03T14:15:00Z"), 8)).toEqual([
      url("20261203143000"),
      url("20261203144500"),
      url("20261203150000"),
    ]);
  });

  it("lists the last files up to the newest on a first run", () => {
    expect(filesToRead(url("20261203150000"), undefined, 3)).toEqual([
      url("20261203143000"),
      url("20261203144500"),
      url("20261203150000"),
    ]);
  });

  it("never lists more than the maximum, keeping the newest", () => {
    expect(filesToRead(url("20261203150000"), new Date("2026-12-03T08:00:00Z"), 2)).toEqual([
      url("20261203144500"),
      url("20261203150000"),
    ]);
  });

  it("lists nothing when the newest file was already read", () => {
    expect(filesToRead(url("20261203150000"), new Date("2026-12-03T15:00:00Z"), 8)).toEqual([]);
  });

  it("crosses midnight", () => {
    expect(filesToRead(url("20261204000000"), new Date("2026-12-03T23:30:00Z"), 8)).toEqual([
      url("20261203234500"),
      url("20261204000000"),
    ]);
  });
});
