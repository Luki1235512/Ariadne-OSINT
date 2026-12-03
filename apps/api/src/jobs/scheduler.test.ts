import type { FastifyBaseLogger } from "fastify";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { startJobs, type Job } from "./scheduler.js";

function fakeLog() {
  const info = vi.fn();
  const error = vi.fn();
  return { log: { info, error } as unknown as FastifyBaseLogger, info, error };
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("startJobs", () => {
  it("runs a job after its first delay, then at its interval", async () => {
    const run = vi.fn(() => Promise.resolve({ created: 1 }));
    const job: Job = { name: "test", intervalMs: 1_000, firstRunAfterMs: 100, run };
    const { log, info } = fakeLog();

    const jobs = startJobs([job], log);
    await vi.advanceTimersByTimeAsync(99);
    expect(run).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(run).toHaveBeenCalledTimes(1);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(run).toHaveBeenCalledTimes(2);
    jobs.stop();

    expect(info).toHaveBeenCalledWith(
      expect.objectContaining({ job: "test", created: 1 }),
      "job finished",
    );
  });

  it("logs a failed run and tries again at the next interval", async () => {
    const run = vi
      .fn<() => Promise<Record<string, unknown>>>()
      .mockRejectedValueOnce(new Error("GDELT answered 429"))
      .mockResolvedValue({});
    const { log, error } = fakeLog();

    const jobs = startJobs([{ name: "test", intervalMs: 1_000, firstRunAfterMs: 0, run }], log);
    await vi.advanceTimersByTimeAsync(0);
    expect(error).toHaveBeenCalledWith(expect.objectContaining({ job: "test" }), "job failed");
    await vi.advanceTimersByTimeAsync(1_000);
    expect(run).toHaveBeenCalledTimes(2);
    jobs.stop();
  });

  it("starts the next run only after the previous one finished", async () => {
    let finish: () => void = () => undefined;
    const run = vi.fn(
      () =>
        new Promise<Record<string, unknown>>((resolve) => {
          finish = () => {
            resolve({});
          };
        }),
    );
    const { log } = fakeLog();

    const jobs = startJobs([{ name: "slow", intervalMs: 100, firstRunAfterMs: 0, run }], log);
    await vi.advanceTimersByTimeAsync(1_000);
    expect(run).toHaveBeenCalledTimes(1);
    finish();
    await vi.advanceTimersByTimeAsync(100);
    expect(run).toHaveBeenCalledTimes(2);
    jobs.stop();
  });

  it("runs nothing after stop", async () => {
    const run = vi.fn(() => Promise.resolve({}));
    const { log } = fakeLog();

    const jobs = startJobs([{ name: "test", intervalMs: 100, firstRunAfterMs: 100, run }], log);
    jobs.stop();
    await vi.advanceTimersByTimeAsync(1_000);

    expect(run).not.toHaveBeenCalled();
  });
});
