import { Unzip, UnzipInflate, type UnzipFile } from "fflate";

const INDEX_URL = "https://data.gdeltproject.org/gdeltv2/lastupdate-translation.txt";
const USER_AGENT = "Ariadne-OSINT (+https://github.com/Luki1235512/Ariadne-OSINT)";

export class GdeltError extends Error {
  override readonly name = "GdeltError";
  readonly notFound: boolean;

  constructor(message: string, options: { cause?: unknown; notFound?: boolean } = {}) {
    super(message, { cause: options.cause });
    this.notFound = options.notFound ?? false;
  }
}

export interface GdeltFiles {
  latestGkgFile(): Promise<string>;
  gkgLines(url: string): AsyncIterable<string>;
}

export interface GdeltFileClientOptions {
  fetch?: typeof fetch;
  timeoutMs?: number;
  maxDownloadBytes?: number;
  maxUnpackedBytes?: number;
}

export class GdeltFileClient implements GdeltFiles {
  private readonly fetch: typeof fetch;
  private readonly timeoutMs: number;
  private readonly maxDownloadBytes: number;
  private readonly maxUnpackedBytes: number;

  constructor(options: GdeltFileClientOptions = {}) {
    this.fetch = options.fetch ?? globalThis.fetch;
    this.timeoutMs = options.timeoutMs ?? 120_000;
    this.maxDownloadBytes = options.maxDownloadBytes ?? 100_000_000;
    this.maxUnpackedBytes = options.maxUnpackedBytes ?? 500_000_000;
  }

  async latestGkgFile(): Promise<string> {
    const response = await this.get(INDEX_URL);
    const text = await response.text();
    const url = text
      .split("\n")
      .map((line) => line.trim().split(/\s+/)[2] ?? "")
      .find((candidate) => candidate.endsWith(".translation.gkg.csv.zip"));
    if (url === undefined) {
      throw new GdeltError(`No GKG file in GDELT's index: ${text.slice(0, 200)}`);
    }
    const secure = url.replace(/^http:\/\//, "https://");
    if (!secure.startsWith("https://data.gdeltproject.org/")) {
      throw new GdeltError(`Unexpected file address in GDELT's index: ${url}`);
    }
    return secure;
  }

  async *gkgLines(url: string): AsyncIterable<string> {
    const response = await this.get(url);
    if (response.body === null) {
      return;
    }

    const lines: string[] = [];
    let rest = "";
    let unpacked = 0;
    const state: { failure: Error | null; fileSeen: boolean } = { failure: null, fileSeen: false };
    const decoder = new TextDecoder("utf-8");

    const unzip = new Unzip((file: UnzipFile) => {
      if (state.fileSeen) {
        return;
      }
      state.fileSeen = true;
      file.ondata = (error, data, final) => {
        if (error !== null) {
          state.failure = error;
          return;
        }
        unpacked += data.byteLength;
        if (unpacked > this.maxUnpackedBytes) {
          state.failure = new GdeltError(
            `GDELT file unpacks to over ${String(this.maxUnpackedBytes)} bytes`,
          );
          file.terminate();
          return;
        }
        const text = rest + decoder.decode(data, { stream: !final });
        const parts = text.split("\n");
        rest = parts.pop() ?? "";
        lines.push(...parts);
        if (final && rest !== "") {
          lines.push(rest);
          rest = "";
        }
      };
      file.start();
    });
    unzip.register(UnzipInflate);

    let downloaded = 0;
    const reader = (response.body as ReadableStream<Uint8Array>).getReader();
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (!done) {
          downloaded += value.byteLength;
          if (downloaded > this.maxDownloadBytes) {
            throw new GdeltError(`GDELT file larger than ${String(this.maxDownloadBytes)} bytes`);
          }
        }
        unzip.push(done ? new Uint8Array(0) : value, done);
        if (state.failure !== null) {
          throw state.failure;
        }
        yield* lines.splice(0, lines.length);
        if (done) {
          break;
        }
      }
    } finally {
      await reader.cancel().catch(() => undefined);
    }
    if (!state.fileSeen) {
      throw new GdeltError("GDELT file contained no packed file");
    }
  }

  private async get(url: string): Promise<Response> {
    let response: Response;
    try {
      response = await this.fetch(url, {
        headers: { "user-agent": USER_AGENT },
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      throw new GdeltError(`Could not reach GDELT: ${describe(error)}`, { cause: error });
    }
    if (!response.ok) {
      throw new GdeltError(`GDELT answered ${String(response.status)} for ${url}`, {
        notFound: response.status === 404,
      });
    }
    return response;
  }
}

function describe(error: unknown): string {
  if (!(error instanceof Error)) {
    return String(error);
  }
  const cause: unknown = error.cause;
  if (cause instanceof Error) {
    const code = "code" in cause && typeof cause.code === "string" ? `${cause.code}: ` : "";
    return `${error.message} (${code}${cause.message})`;
  }
  return error.name === "TimeoutError" ? "no answer within the time limit" : error.message;
}
