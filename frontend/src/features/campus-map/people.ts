import type { CampusBuilding, CampusData, Point } from "./types";

/*
 * Tiny people walking around campus: roamers follow the footpaths and roads,
 * and each busy spot has its own crowd milling about inside it. Positions are
 * campus metres (x east, y north); the scene turns them into three.js space.
 */

/** A busy spot on campus, where a crowd hangs about and roamers drift towards. */
export interface Hotspot {
  id: string;
  center: Point;
  /** Metres: the crowd stays inside this circle. */
  radius: number;
  /** How many people mill about here. */
  crowd: number;
}

/** The busiest parts of campus. */
export const HOTSPOTS: Hotspot[] = [
  // In front of C4, between C3 and C2.
  { id: "c4", center: [-236, -66], radius: 26, crowd: 14 },
  // The courtyard between C2 and D4, with its kiosks.
  { id: "courtyard", center: [-165, -80], radius: 34, crowd: 10 },
  // The central circle and the kiosks in it.
  { id: "circle", center: [-158, -172], radius: 40, crowd: 12 },
  // Between D4 and D2.
  { id: "d2", center: [-90, -72], radius: 20, crowd: 10 },
  // By B4, the Financial Office and Student Affairs.
  { id: "student-affairs", center: [-243, -278], radius: 26, crowd: 15 },
  // The yard in Building A's west side.
  { id: "building-a", center: [-90, -273], radius: 18, crowd: 10 },
];

/** People wandering the whole campus, on top of each hotspot's crowd. */
export const ROAMERS = 110;

/** Walking speed in map metres a second: a little brisk, so they read as moving. */
const SPEED = [1.6, 2.8] as const;
/** How far either side of a path's centre line a roamer walks. */
const LANE = 1.6;
/** How long someone in a crowd stands still before moving on, in seconds. */
const PAUSE = [0.5, 6] as const;
/** The furthest someone in a crowd walks in one go, in metres. */
const STROLL = 14;

/** A seeded random number generator (mulberry32): the same crowd every visit. */
function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function insideRing([x, y]: Point, ring: Point[]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

interface Footprint {
  building: CampusBuilding;
  box: [number, number, number, number];
}

function footprints(buildings: CampusBuilding[]): Footprint[] {
  return buildings.map((building) => {
    const xs = building.outer.map((p) => p[0]);
    const ys = building.outer.map((p) => p[1]);
    return {
      building,
      box: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)],
    };
  });
}

/** Whether someone can stand here: on campus and not inside a building. */
function openGround(campus: Point[], blocks: Footprint[], point: Point) {
  if (!insideRing(point, campus)) return false;
  const [x, y] = point;
  for (const { building, box } of blocks) {
    if (x < box[0] || x > box[2] || y < box[1] || y > box[3]) continue;
    if (
      insideRing(point, building.outer) &&
      !(building.holes ?? []).some((hole) => insideRing(point, hole))
    ) {
      return false;
    }
  }
  return true;
}

/** How strongly a spot pulls roamers: 1 at a hotspot's centre, 0 well away. */
function pull(point: Point) {
  let strongest = 0;
  for (const spot of HOTSPOTS) {
    const distance = Math.hypot(
      point[0] - spot.center[0],
      point[1] - spot.center[1],
    );
    strongest = Math.max(strongest, 1 - distance / (spot.radius * 3));
  }
  return strongest;
}

/** The paths as a graph: points joined where paths meet, minus bits indoors. */
function walkNetwork(data: CampusData, isOpen: (p: Point) => boolean) {
  const nodes: Point[] = [];
  const links: number[][] = [];
  const ids = new Map<string, number>();
  const nodeAt = (point: Point) => {
    const key = `${Math.round(point[0] * 2)},${Math.round(point[1] * 2)}`;
    let id = ids.get(key);
    if (id === undefined) {
      id = nodes.length;
      ids.set(key, id);
      nodes.push(point);
      links.push([]);
    }
    return id;
  };
  for (const path of data.paths) {
    for (let i = 1; i < path.points.length; i++) {
      const a = path.points[i - 1];
      const b = path.points[i];
      const middle: Point = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (!isOpen(a) || !isOpen(b) || !isOpen(middle)) continue;
      const from = nodeAt(a);
      const to = nodeAt(b);
      if (from === to) continue;
      links[from].push(to);
      links[to].push(from);
    }
  }
  return { nodes, links };
}

function pickWeighted<T>(items: T[], weight: (item: T) => number, r: number) {
  const weights = items.map(weight);
  let target = r * weights.reduce((sum, w) => sum + w, 0);
  for (let i = 0; i < items.length; i++) {
    target -= weights[i];
    if (target <= 0) return items[i];
  }
  return items[items.length - 1];
}

interface Roamer {
  from: number;
  to: number;
  walked: number;
  lane: number;
  speed: number;
}

interface Mingler {
  spot: Hotspot;
  from: Point;
  to: Point;
  walked: number;
  speed: number;
  /** Seconds left standing still before the next stroll. */
  resting: number;
}

/** Everyone walking around campus. */
export interface Crowd {
  count: number;
  /** x and y in campus metres, two numbers a person; updated by step(). */
  positions: Float32Array;
  /** Moves everyone on by `seconds`. */
  step: (seconds: number) => void;
}

/** Builds the campus crowd: roamers on the paths, and a crowd at each hotspot. */
export function createCrowd(data: CampusData, seed = 7): Crowd {
  const rand = random(seed);
  const between = ([low, high]: readonly [number, number]) =>
    low + rand() * (high - low);
  const blocks = footprints(data.buildings);
  const isOpen = (point: Point) => openGround(data.campus, blocks, point);
  const { nodes, links } = walkNetwork(data, isOpen);

  const edges: [number, number][] = [];
  links.forEach((next, from) => {
    for (const to of next) if (from < to) edges.push([from, to]);
  });
  const edgeLength = ([a, b]: [number, number]) =>
    Math.hypot(nodes[b][0] - nodes[a][0], nodes[b][1] - nodes[a][1]);

  // Roamers start more often near hotspots, then wander, drawn back towards them.
  const roamers: Roamer[] =
    edges.length === 0
      ? []
      : Array.from({ length: ROAMERS }, () => {
          const [a, b] = pickWeighted(
            edges,
            (edge) => {
              const [x1, y1] = nodes[edge[0]];
              const [x2, y2] = nodes[edge[1]];
              return (
                edgeLength(edge) *
                (1 + 2 * pull([(x1 + x2) / 2, (y1 + y2) / 2]))
              );
            },
            rand(),
          );
          const [from, to] = rand() < 0.5 ? [a, b] : [b, a];
          return {
            from,
            to,
            walked: rand() * edgeLength([from, to]),
            lane: (rand() * 2 - 1) * LANE,
            speed: between(SPEED),
          };
        });

  /** A free spot in the hotspot, close enough to walk to in a straight line. */
  const strollTarget = (spot: Hotspot, from: Point | null): Point | null => {
    for (let attempt = 0; attempt < 12; attempt++) {
      const angle = rand() * Math.PI * 2;
      const distance = Math.sqrt(rand()) * spot.radius;
      const point: Point = [
        spot.center[0] + Math.cos(angle) * distance,
        spot.center[1] + Math.sin(angle) * distance,
      ];
      if (!isOpen(point)) continue;
      if (!from) return point;
      if (Math.hypot(point[0] - from[0], point[1] - from[1]) > STROLL) continue;
      // Not through a wall: the way there is open ground too.
      const clear = [0.25, 0.5, 0.75].every((t) =>
        isOpen([
          from[0] + (point[0] - from[0]) * t,
          from[1] + (point[1] - from[1]) * t,
        ]),
      );
      if (clear) return point;
    }
    return null;
  };

  const minglers: Mingler[] = HOTSPOTS.flatMap((spot) =>
    Array.from({ length: spot.crowd }, () => strollTarget(spot, null))
      .filter((start): start is Point => start !== null)
      .map((start) => ({
        spot,
        from: start,
        to: start,
        walked: 0,
        speed: between(SPEED) * 0.6,
        resting: between(PAUSE),
      })),
  );

  const count = roamers.length + minglers.length;
  const positions = new Float32Array(count * 2);

  const nextNode = (from: number, at: number) => {
    const options =
      links[at].length > 1 ? links[at].filter((n) => n !== from) : links[at];
    return pickWeighted(options, (n) => 1 + 3 * pull(nodes[n]), rand());
  };

  const place = (seconds: number) => {
    roamers.forEach((roamer, i) => {
      roamer.walked += roamer.speed * seconds;
      let length = edgeLength([roamer.from, roamer.to]);
      while (roamer.walked > length) {
        roamer.walked -= length;
        const next = nextNode(roamer.from, roamer.to);
        roamer.from = roamer.to;
        roamer.to = next;
        length = edgeLength([roamer.from, roamer.to]);
      }
      const [x1, y1] = nodes[roamer.from];
      const [x2, y2] = nodes[roamer.to];
      const t = length > 0 ? roamer.walked / length : 0;
      // Walk to the right of the path's centre line, like people do.
      const side = length > 0 ? roamer.lane / length : 0;
      positions[i * 2] = x1 + (x2 - x1) * t + (y2 - y1) * side;
      positions[i * 2 + 1] = y1 + (y2 - y1) * t - (x2 - x1) * side;
    });

    minglers.forEach((person, j) => {
      if (person.resting > 0) {
        person.resting -= seconds;
        if (person.resting <= 0) {
          const target = strollTarget(person.spot, person.to);
          if (target) {
            person.from = person.to;
            person.to = target;
            person.walked = 0;
          } else {
            person.resting = between(PAUSE);
          }
        }
      } else {
        const length = Math.hypot(
          person.to[0] - person.from[0],
          person.to[1] - person.from[1],
        );
        person.walked += person.speed * seconds;
        if (person.walked >= length) {
          person.walked = length;
          person.resting = between(PAUSE);
        }
      }
      const length = Math.hypot(
        person.to[0] - person.from[0],
        person.to[1] - person.from[1],
      );
      const t = length > 0 ? person.walked / length : 1;
      const i = roamers.length + j;
      positions[i * 2] = person.from[0] + (person.to[0] - person.from[0]) * t;
      positions[i * 2 + 1] =
        person.from[1] + (person.to[1] - person.from[1]) * t;
    });
  };

  place(0);
  return { count, positions, step: place };
}

/** Whether a point is on open ground on campus: exported for tests. */
export function isOpenGround(data: CampusData, point: Point) {
  return openGround(data.campus, footprints(data.buildings), point);
}
