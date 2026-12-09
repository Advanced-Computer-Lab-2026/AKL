#!/usr/bin/env node
/**
 * Builds src/features/campus-map/campus.json, the GUC campus the 3D map draws,
 * from OpenStreetMap (© OpenStreetMap contributors, ODbL).
 *
 *   node scripts/build-campus-map.mjs            # downloads the campus area from the OSM API
 *   node scripts/build-campus-map.mjs map.json   # or uses a map.json you already downloaded
 *
 * Coordinates are metres from the campus centre: x east, y north.
 */
import { readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const CAMPUS_WAY_ID = 1006213155; // "German University in Cairo" (amenity=university)
const BBOX = [31.4374, 29.984, 31.4462, 29.9911]; // west, south, east, north
const OUT = resolve(
  dirname(fileURLToPath(import.meta.url)),
  "../src/features/campus-map/campus.json",
);
const FLOOR_HEIGHT = 3.6;
/** Gates that are always locked, whatever OSM says; never offered as the closest gate. */
const CLOSED_GATES = new Set(["2"]);

/**
 * Places students look for, found in OSM by their tags. `keywords` are what
 * the search matches as you type.
 */
const PLACE_RULES = [
  {
    matches: (t) => t.leisure === "fitness_centre",
    kind: "gym",
    name: "Gym",
    keywords: ["gym", "fitness", "fitness centre", "workout"],
  },
  {
    matches: (t) => t.amenity === "place_of_worship",
    kind: "prayer",
    name: (t) =>
      t.female === "yes"
        ? "Women's prayer room"
        : t.male === "yes"
          ? "Men's prayer room"
          : "Prayer room",
    keywords: ["prayer room", "prayer", "musalla", "mosque", "masjid"],
  },
  {
    // Named offices students visit, such as Student Affairs.
    matches: (t) => Boolean(t.office && t.name),
    kind: "office",
    name: "Office",
    keywords: (t) => [
      (t["name:en"] ?? t.name).toLowerCase(),
      ...(t["name:en"] ?? t.name).toLowerCase().split(/\s+/),
      "office",
    ],
  },
];

/** What we know about OSM places that OSM doesn't say, by place name. */
const PLACE_FIXES = {
  "Student Affairs": { floor: 1 },
};

/**
 * Places OSM doesn't have yet. Each is pinned in a named building (its short
 * name, e.g. "C7"): at its middle, or `offset` metres (east, north) from a
 * place OSM has, given by `near`. Add them here, then rebuild.
 */
const MANUAL_PLACES = [
  {
    id: "financial-office",
    kind: "office",
    name: "Financial Office",
    keywords: [
      "financial office",
      "financial",
      "finance",
      "fees",
      "payment",
      "accounting",
      "cashier",
      "bursar",
      "office",
    ],
    building: "B4",
    floor: 1,
    near: "Student Affairs",
    offset: [15, 0],
  },
  {
    // OSM maps it as a building of its own, by Gate 4 (Admissions).
    id: "admissions-office",
    kind: "office",
    name: "Admissions Office",
    keywords: [
      "admissions office",
      "admissions",
      "admission",
      "apply",
      "office",
    ],
    building: "Admissions Office",
  },
];

async function loadOsm(path) {
  if (path) return JSON.parse(await readFile(path, "utf8"));
  const url = `https://api.openstreetmap.org/api/0.6/map.json?bbox=${BBOX.join(",")}`;
  const res = await fetch(url, {
    headers: { "User-Agent": "campus-map-builder/1.0" },
  });
  if (!res.ok) throw new Error(`OSM API answered ${res.status}`);
  return res.json();
}

const osm = await loadOsm(process.argv[2]);
const nodes = new Map();
const ways = new Map();
for (const e of osm.elements) {
  if (e.type === "node") nodes.set(e.id, e);
  else if (e.type === "way") ways.set(e.id, e);
}

const campusWay = ways.get(CAMPUS_WAY_ID);
if (!campusWay)
  throw new Error("The campus outline is not in the downloaded area");

const lats = campusWay.nodes.map((id) => nodes.get(id).lat);
const lons = campusWay.nodes.map((id) => nodes.get(id).lon);
const lat0 = (Math.min(...lats) + Math.max(...lats)) / 2;
const lon0 = (Math.min(...lons) + Math.max(...lons)) / 2;
const kx = Math.cos((lat0 * Math.PI) / 180) * 111_320;
const ky = 110_540;
const round = (v) => Math.round(v * 10) / 10;
const project = (n) => [round((n.lon - lon0) * kx), round((n.lat - lat0) * ky)];
const wayPoints = (way) =>
  way.nodes
    .map((id) => nodes.get(id))
    .filter(Boolean)
    .map(project);

function pointInRing([x, y], ring) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
      inside = !inside;
  }
  return inside;
}

function centroid(ring) {
  const pts = ring.slice(0, -1);
  return [
    pts.reduce((s, p) => s + p[0], 0) / pts.length,
    pts.reduce((s, p) => s + p[1], 0) / pts.length,
  ];
}

/** Joins a relation's way pieces into closed rings. */
function joinRings(pieces) {
  const open = pieces.map((p) => [...p]);
  const rings = [];
  while (open.length) {
    let ring = open.shift();
    let grew = true;
    while (grew && !samePoint(ring[0], ring.at(-1))) {
      grew = false;
      for (let i = 0; i < open.length; i++) {
        const p = open[i];
        if (samePoint(ring.at(-1), p[0])) ring = ring.concat(p.slice(1));
        else if (samePoint(ring.at(-1), p.at(-1)))
          ring = ring.concat([...p].reverse().slice(1));
        else continue;
        open.splice(i, 1);
        grew = true;
        break;
      }
    }
    if (samePoint(ring[0], ring.at(-1)) && ring.length >= 4) rings.push(ring);
  }
  return rings;
}
const samePoint = (a, b) => a[0] === b[0] && a[1] === b[1];

/** Every area feature as { tags, outer, holes }, from closed ways and multipolygons. */
const areas = [];
for (const w of ways.values()) {
  if (!w.tags || w.nodes[0] !== w.nodes.at(-1) || w.nodes.length < 4) continue;
  areas.push({ id: w.id, tags: w.tags, outer: wayPoints(w), holes: [] });
}
for (const r of osm.elements) {
  if (r.type !== "relation" || r.tags?.type !== "multipolygon") continue;
  const piecesFor = (role) =>
    r.members
      .filter((m) => m.type === "way" && m.role === role && ways.has(m.ref))
      .map((m) => wayPoints(ways.get(m.ref)));
  const outers = joinRings(piecesFor("outer"));
  const inners = joinRings(piecesFor("inner"));
  for (const outer of outers) {
    areas.push({
      id: r.id,
      tags: r.tags,
      outer,
      holes: inners.filter((h) => pointInRing(h[0], outer)),
    });
  }
}

const campus = wayPoints(campusWay);
const onCampus = (pt) => pointInRing(pt, campus);
const stripClose = (ring) => ring.slice(0, -1);

const buildings = [];
for (const a of areas) {
  const t = a.tags;
  if (!t.building || t.building === "construction" || a.id === CAMPUS_WAY_ID)
    continue;
  if (!onCampus(centroid(a.outer))) continue;
  const name = t["name:en"] ?? t.name ?? null;
  const levels =
    Number(t["building:levels"]) || (t.building === "roof" ? 0 : 1);
  buildings.push({
    id: name ?? `osm-${a.id}`,
    name,
    levels,
    height:
      t.building === "roof" ? 3 : round(Math.max(levels, 1) * FLOOR_HEIGHT),
    roof: t.building === "roof" || undefined,
    outer: stripClose(a.outer),
    holes: a.holes.length ? a.holes.map(stripClose) : undefined,
  });
}

function groundKind(t) {
  if (
    ["grass", "flowerbed"].includes(t.landuse) ||
    ["garden", "park"].includes(t.leisure)
  )
    return "green";
  if (t.leisure === "pitch") return "pitch";
  if (t.amenity === "parking") return "paved";
  return null;
}
const ground = [];
for (const a of areas) {
  const kind = groundKind(a.tags);
  if (!kind || !onCampus(centroid(a.outer))) continue;
  ground.push({
    kind,
    outer: stripClose(a.outer),
    holes: a.holes.length ? a.holes.map(stripClose) : undefined,
  });
}

const PATH_TYPES = new Set(["footway", "pedestrian", "service", "steps"]);
const paths = [];
for (const w of ways.values()) {
  if (
    !PATH_TYPES.has(w.tags?.highway) ||
    w.tags.indoor === "yes" ||
    w.tags.area === "yes"
  )
    continue;
  const pts = wayPoints(w);
  if (!pts.some(onCampus)) continue;
  paths.push({
    kind: w.tags.highway === "service" ? "road" : "foot",
    points: pts,
  });
}

const buildingAt = (pt) =>
  buildings.find((b) => pointInRing(pt, [...b.outer, b.outer[0]]))?.id ?? null;

const halls = [];
const gates = [];
const seenGates = new Set();
for (const n of nodes.values()) {
  const t = n.tags;
  if (!t) continue;
  const pt = project(n);
  if (t.indoor === "room" && /^H\d+$/.test(t.ref ?? "") && onCampus(pt)) {
    halls.push({ ref: t.ref, x: pt[0], y: pt[1], building: buildingAt(pt) });
  }
  if (t.barrier === "gate" && t.ref && !seenGates.has(t.ref)) {
    seenGates.add(t.ref);
    const closed = t.access === "no" || CLOSED_GATES.has(t.ref);
    gates.push({ ref: t.ref, name: t.name, x: pt[0], y: pt[1], closed });
  }
}

const places = [];
for (const n of nodes.values()) {
  const rule = n.tags && PLACE_RULES.find((r) => r.matches(n.tags));
  if (!rule) continue;
  const pt = project(n);
  const building = buildingAt(pt);
  if (!onCampus(pt) || !building) continue;
  places.push({
    id: `osm-${n.id}`,
    kind: rule.kind,
    name:
      n.tags["name:en"] ??
      n.tags.name ??
      (typeof rule.name === "function" ? rule.name(n.tags) : rule.name),
    keywords:
      typeof rule.keywords === "function"
        ? rule.keywords(n.tags)
        : rule.keywords,
    ...(/^-?\d+$/.test(n.tags.level ?? "") && { floor: Number(n.tags.level) }),
    x: pt[0],
    y: pt[1],
    building,
  });
}
for (const place of places) Object.assign(place, PLACE_FIXES[place.name]);
for (const place of MANUAL_PLACES) {
  const building = buildings.find(
    (b) => b.name === place.building || b.name === `Building ${place.building}`,
  );
  if (!building)
    throw new Error(`No building ${place.building} for ${place.name}`);
  const { near, offset = [0, 0], ...rest } = place;
  const anchor = near && places.find((p) => p.name === near);
  if (near && !anchor) throw new Error(`No place ${near} for ${place.name}`);
  const [x, y] = anchor
    ? [anchor.x + offset[0], anchor.y + offset[1]]
    : centroid([...building.outer, building.outer[0]]);
  if (buildingAt([x, y]) !== building.id)
    throw new Error(`${place.name} would be outside ${place.building}`);
  places.push({ ...rest, x: round(x), y: round(y), building: building.id });
}
// Halls H3, H4 and H5 are buildings of their own.
for (const b of buildings) {
  if (/^H\d+$/.test(b.name ?? "") && !halls.some((h) => h.ref === b.name)) {
    const [x, y] = centroid([...b.outer, b.outer[0]]);
    halls.push({ ref: b.name, x: round(x), y: round(y), building: b.id });
  }
}
halls.sort((a, b) => Number(a.ref.slice(1)) - Number(b.ref.slice(1)));
gates.sort((a, b) => Number(a.ref) - Number(b.ref));

const data = {
  source: "© OpenStreetMap contributors (ODbL)",
  origin: { lat: lat0, lon: lon0 },
  floorHeight: FLOOR_HEIGHT,
  campus: stripClose(campus),
  buildings,
  ground,
  paths,
  halls,
  gates,
  places,
};
await writeFile(OUT, JSON.stringify(data));
console.log(
  `Wrote ${OUT}: ${buildings.length} buildings (${buildings.filter((b) => b.name).length} named), ` +
    `${ground.length} ground areas, ${paths.length} paths, ${halls.length} halls, ${gates.length} gates, ${places.length} places`,
);
