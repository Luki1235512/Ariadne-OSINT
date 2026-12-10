export interface Bbox {
  west: number;
  south: number;
  east: number;
  north: number;
}

export interface Bounds {
  getWest(): number;
  getSouth(): number;
  getEast(): number;
  getNorth(): number;
}

const STEPS_PER_DEGREE = 10;

function clamp(value: number, limit: number): number {
  return Math.min(Math.max(value, -limit), limit);
}

function down(value: number): number {
  return Math.floor(value * STEPS_PER_DEGREE) / STEPS_PER_DEGREE;
}

function up(value: number): number {
  return Math.ceil(value * STEPS_PER_DEGREE) / STEPS_PER_DEGREE;
}

export function viewportBbox(bounds: Bounds): Bbox {
  return {
    west: clamp(down(bounds.getWest()), 180),
    south: clamp(down(bounds.getSouth()), 90),
    east: clamp(up(bounds.getEast()), 180),
    north: clamp(up(bounds.getNorth()), 90),
  };
}

export function bboxParam(bbox: Bbox): string {
  return [bbox.west, bbox.south, bbox.east, bbox.north].map(String).join(",");
}

export function sameBbox(a: Bbox | null, b: Bbox | null): boolean {
  return (
    a === b ||
    (a !== null &&
      b !== null &&
      a.west === b.west &&
      a.south === b.south &&
      a.east === b.east &&
      a.north === b.north)
  );
}
