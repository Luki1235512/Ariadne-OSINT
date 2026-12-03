import { zipSync } from "fflate";
import { describe, expect, it } from "vitest";
import { GdeltError, GdeltFileClient } from "./files.js";

const INDEX = [
  "84323 bf71 http://data.gdeltproject.org/gdeltv2/20261119151500.translation.export.CSV.zip",
  "125227 a1bc http://data.gdeltproject.org/gdeltv2/20261119151500.translation.mentions.CSV.zip",
  "12396963 9edb http://data.gdeltproject.org/gdeltv2/20261119151500.translation.gkg.csv.zip",
  "",
].join("\n");

function zipOf(text: string): Uint8Array {
  return zipSync({ "20261119151500.translation.gkg.csv": new TextEncoder().encode(text) });
}

// Delivers the body in small pieces, the way a download arrives.
function chunked(bytes: Uint8Array, size = 7): Response {
  let offset = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (offset >= bytes.byteLength) {
        controller.close();
        return;
      }
      controller.enqueue(bytes.slice(offset, offset + size));
      offset += size;
    },
  });
  return new Response(body);
}

function client(responses: Record<string, () => Response>, options = {}) {
  const requested: string[] = [];
  const fetch = (input: string | URL | Request): Promise<Response> => {
    const url = input instanceof Request ? input.url : String(input);
    requested.push(url);
    const respond = responses[url];
    return Promise.resolve(respond === undefined ? new Response("", { status: 404 }) : respond());
  };
  return { files: new GdeltFileClient({ fetch, ...options }), requested };
}

async function collect(lines: AsyncIterable<string>): Promise<string[]> {
  const result: string[] = [];
  for await (const line of lines) {
    result.push(line);
  }
  return result;
}

const INDEX_URL = "https://data.gdeltproject.org/gdeltv2/lastupdate-translation.txt";
const FILE_URL = "https://data.gdeltproject.org/gdeltv2/20261119151500.translation.gkg.csv.zip";

describe("GdeltFileClient", () => {
  it("finds the newest GKG file in the index, over https", async () => {
    const { files } = client({ [INDEX_URL]: () => new Response(INDEX) });

    expect(await files.latestGkgFile()).toBe(FILE_URL);
  });

  it("refuses an index without a GKG file", async () => {
    const { files } = client({ [INDEX_URL]: () => new Response("nothing here\n") });

    await expect(files.latestGkgFile()).rejects.toBeInstanceOf(GdeltError);
  });

  it("refuses a file address on another server", async () => {
    const index = "1 x http://evil.example/gdeltv2/1.translation.gkg.csv.zip\n";
    const { files } = client({ [INDEX_URL]: () => new Response(index) });

    await expect(files.latestGkgFile()).rejects.toThrow(/Unexpected file address/);
  });

  it("unpacks the file while it downloads and yields its lines, Polish letters intact", async () => {
    const text = "first\tłódź\nsecond\tŚwiętokrzyskie\nthird";
    const { files } = client({ [FILE_URL]: () => chunked(zipOf(text)) });

    expect(await collect(files.gkgLines(FILE_URL))).toEqual([
      "first\tłódź",
      "second\tŚwiętokrzyskie",
      "third",
    ]);
  });

  it("handles a file ending with a line break", async () => {
    const { files } = client({ [FILE_URL]: () => chunked(zipOf("a\nb\n")) });

    expect(await collect(files.gkgLines(FILE_URL))).toEqual(["a", "b"]);
  });

  it("stops at the download limit", async () => {
    const big = "x".repeat(5_000);
    const { files } = client(
      { [FILE_URL]: () => chunked(zipOf(big), 100) },
      { maxDownloadBytes: 50 },
    );

    await expect(collect(files.gkgLines(FILE_URL))).rejects.toThrow(/larger than/);
  });

  it("stops at the unpacked size limit", async () => {
    const big = "x".repeat(50_000);
    const { files } = client(
      { [FILE_URL]: () => chunked(zipOf(big)) },
      { maxUnpackedBytes: 1_000 },
    );

    await expect(collect(files.gkgLines(FILE_URL))).rejects.toThrow(/unpacks to over/);
  });

  it("reports an error answer and a failed connection", async () => {
    const { files } = client({});
    await expect(files.latestGkgFile()).rejects.toThrow(/answered 404/);

    const cause = Object.assign(new Error("connect ETIMEDOUT"), { code: "ETIMEDOUT" });
    const failing = new GdeltFileClient({
      fetch: () => Promise.reject(new TypeError("fetch failed", { cause })),
    });
    await expect(failing.latestGkgFile()).rejects.toThrow(
      "Could not reach GDELT: fetch failed (ETIMEDOUT: connect ETIMEDOUT)",
    );
  });

  it("marks a missing file as not found, so the importer can try again later", async () => {
    const { files } = client({});

    await expect(files.gkgLines(FILE_URL)[Symbol.asyncIterator]().next()).rejects.toMatchObject({
      notFound: true,
    });
  });
});
