import {
  BufferGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  Path,
  Shape,
  ShapeGeometry,
  Vector2,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import type {
  CampusBuilding,
  CampusGroundArea,
  CampusPath,
  Point,
} from "./types";

/*
 * Campus points are metres east (x) and north (y). Shapes are drawn flat in
 * three.js's XY plane, then laid down with rotateX(-90°): x stays east, the
 * shape's y becomes -z (north), and extrusion depth becomes height (+y).
 */

const vectors = (ring: Point[]) => ring.map(([x, y]) => new Vector2(x, y));

function shapeOf(outer: Point[], holes: Point[][] = []) {
  const shape = new Shape(vectors(outer));
  shape.holes = holes.map((hole) => new Path(vectors(hole)));
  return shape;
}

/** One building as a solid block, from `base` metres up to `base + height`. */
export function extrudeFootprint(
  outer: Point[],
  holes: Point[][] | undefined,
  height: number,
  base = 0,
) {
  const geometry = new ExtrudeGeometry(shapeOf(outer, holes), {
    depth: height,
    bevelEnabled: false,
  });
  geometry.rotateX(-Math.PI / 2);
  geometry.translate(0, base, 0);
  return geometry;
}

/** All buildings as one mesh: one draw call for the whole campus. */
export function mergedBuildings(buildings: CampusBuilding[]) {
  const parts = buildings.map((b) =>
    b.roof
      ? extrudeFootprint(b.outer, b.holes, 0.4, b.height - 0.4)
      : extrudeFootprint(b.outer, b.holes, b.height),
  );
  return mergeOrEmpty(parts);
}

/** Flat ground areas of one kind, lifted a little to sit above the campus pad. */
export function mergedGround(areas: CampusGroundArea[], lift: number) {
  const parts = areas.map((area) => {
    const geometry = new ShapeGeometry(shapeOf(area.outer, area.holes));
    geometry.rotateX(-Math.PI / 2);
    geometry.translate(0, lift, 0);
    return geometry;
  });
  return mergeOrEmpty(parts);
}

/** The campus outline as a flat pad. */
export function campusPad(outline: Point[]) {
  const geometry = new ShapeGeometry(shapeOf(outline));
  geometry.rotateX(-Math.PI / 2);
  return geometry;
}

/** Paths as line segments, all in one geometry. */
export function pathLines(paths: CampusPath[], lift: number) {
  const positions: number[] = [];
  for (const path of paths) {
    for (let i = 1; i < path.points.length; i++) {
      const [x1, y1] = path.points[i - 1];
      const [x2, y2] = path.points[i];
      positions.push(x1, lift, -y1, x2, lift, -y2);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  return geometry;
}

function mergeOrEmpty(parts: BufferGeometry[]) {
  if (parts.length === 0) return new BufferGeometry();
  const merged = mergeGeometries(parts, false) ?? new BufferGeometry();
  for (const part of parts) part.dispose();
  return merged;
}

/** A campus point to a three.js position on the ground. */
export function toScene([x, y]: Point, height = 0): [number, number, number] {
  return [x, height, -y];
}
