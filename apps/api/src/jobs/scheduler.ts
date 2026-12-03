import type { FastifyBaseLogger } from "fastify";

export interface Job {
  name: string;
  intervalMs: number;
  firstRunAfterMs: number;
  run: () => Promise<Record<string, unknown>>;
}

export interface RunningJobs {
  stop: () => void;
}

export function startJobs(jobs: readonly Job[], log: FastifyBaseLogger): RunningJobs {
  let stopped = false;
  const timers = new Map<string, NodeJS.Timeout>();

  for (const job of jobs) {
    const runOnce = async (): Promise<void> => {
      const started = Date.now();
      try {
        const summary = await job.run();
        log.info({ job: job.name, ...summary, durationMs: Date.now() - started }, "job finished");
      } catch (error) {
        log.error({ job: job.name, err: error, durationMs: Date.now() - started }, "job failed");
      }
      if (!stopped) {
        timers.set(
          job.name,
          setTimeout(() => void runOnce(), job.intervalMs),
        );
      }
    };
    timers.set(
      job.name,
      setTimeout(() => void runOnce(), job.firstRunAfterMs),
    );
  }

  return {
    stop: () => {
      stopped = true;
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
    },
  };
}
