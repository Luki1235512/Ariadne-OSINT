const STEP_MS = 15 * 60_000;
const STAMP = /\/(\d{14})\.[^/]+$/;

export function fileTime(url: string): Date | null {
  const stamp = STAMP.exec(url)?.[1];
  if (stamp === undefined) {
    return null;
  }
  const iso = `${stamp.slice(0, 4)}-${stamp.slice(4, 6)}-${stamp.slice(6, 8)}T${stamp.slice(8, 10)}:${stamp.slice(10, 12)}:${stamp.slice(12, 14)}Z`;
  const time = new Date(iso);
  return Number.isNaN(time.getTime()) ? null : time;
}

function stampOf(time: Date): string {
  return time.toISOString().replace(/[-:T]/g, "").slice(0, 14);
}

export function fileUrlAt(anyFileUrl: string, time: Date): string {
  return anyFileUrl.replace(STAMP, (match, stamp: string) => match.replace(stamp, stampOf(time)));
}

export function filesToRead(newestUrl: string, after: Date | undefined, max: number): string[] {
  const newest = fileTime(newestUrl);
  if (newest === null) {
    return [];
  }
  const first =
    after === undefined
      ? newest.getTime() - (max - 1) * STEP_MS
      : Math.max(after.getTime() + STEP_MS, newest.getTime() - (max - 1) * STEP_MS);
  const urls: string[] = [];
  for (let time = first; time <= newest.getTime(); time += STEP_MS) {
    urls.push(fileUrlAt(newestUrl, new Date(time)));
  }
  return urls;
}
