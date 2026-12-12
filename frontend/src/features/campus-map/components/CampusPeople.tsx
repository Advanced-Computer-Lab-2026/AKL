import { useFrame, useThree } from "@react-three/fiber";
import * as React from "react";
import {
  BackSide,
  BufferGeometry,
  CapsuleGeometry,
  type Color,
  DynamicDrawUsage,
  Float32BufferAttribute,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  MeshBasicMaterial,
  SphereGeometry,
  Vector2,
} from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import { CAMPUS } from "../campusData";
import { type Crowd, createCrowd } from "../people";

/*
 * Each person is one small figure: a head, a torso, two arms and two legs, in
 * a flat fill with a dark outline. Everyone is drawn in two calls (fill, then
 * outline); the vertex shader places, turns and swings the limbs of each one
 * from four numbers a person: x, z, heading and stride.
 */

/** Outline width in screen pixels, the same however far the camera is. */
const OUTLINE_PX = 1.25;
/** How far a limb swings either way while walking, in radians. */
const SWING = 0.6;
/** Radians of stride per metre walked: one full step cycle every ~1.6 m. */
const STRIDE = 4;
/** How quickly people turn to face where they're going, and start or stop swinging. */
const TURN_RATE = 10;
const SETTLE_RATE = 6;
/** Long pauses (a hidden tab) are skipped, not walked through in one jump. */
const LONGEST_STEP = 0.1;

/** A body part, in metres, standing at the origin and facing +z. */
function part(
  geometry: BufferGeometry,
  center: [number, number, number],
  pivot: [number, number, number],
  swing: number,
) {
  geometry.translate(...center);
  const vertices = geometry.getAttribute("position").count;
  geometry.setAttribute(
    "aPivot",
    new Float32BufferAttribute(
      Array.from({ length: vertices }, () => pivot).flat(),
      3,
    ),
  );
  // +1 or -1 swings with the stride, one way or the other; 0 stays put.
  geometry.setAttribute(
    "aSwing",
    new Float32BufferAttribute(new Array<number>(vertices).fill(swing), 1),
  );
  return geometry;
}

/** One figure, about 2.2 m tall: a little over life size, so it reads on the map. */
function personGeometry() {
  const still: [number, number, number] = [0, 0, 0];
  const legs = (x: number, swing: number) =>
    // Hip at 0.96 m; the leg hangs 0.94 m from it.
    part(
      new CapsuleGeometry(0.12, 0.7, 2, 6),
      [x, 0.49, 0],
      [x, 0.96, 0],
      swing,
    );
  const arms = (x: number, swing: number) =>
    // Shoulder at 1.58 m; the arm hangs 0.75 m from it.
    part(
      new CapsuleGeometry(0.1, 0.55, 2, 6),
      [x, 1.205, 0],
      [x, 1.58, 0],
      swing,
    );
  const merged = mergeGeometries([
    part(new SphereGeometry(0.24, 10, 8), [0, 1.94, 0], still, 0),
    part(new CapsuleGeometry(0.24, 0.3, 3, 8), [0, 1.27, 0], still, 0),
    legs(-0.13, 1),
    legs(0.13, -1),
    // Each arm swings with the leg on the other side.
    arms(-0.36, -1),
    arms(0.36, 1),
  ]);
  const geometry = new InstancedBufferGeometry();
  if (merged) {
    geometry.copy(merged as unknown as InstancedBufferGeometry);
    merged.dispose();
  }
  return geometry;
}

/** Turns, swings and places each figure; the outline also pushes it out a few pixels. */
function personMaterial(outline: boolean, resolution: { value: Vector2 }) {
  const material = new MeshBasicMaterial(
    outline ? { side: BackSide } : undefined,
  );
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uResolution = resolution;
    shader.uniforms.uOutline = { value: OUTLINE_PX };
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
        attribute vec3 aPivot;
        attribute float aSwing;
        attribute vec4 aPose;
        uniform vec2 uResolution;
        uniform float uOutline;
        vec3 turnX(vec3 p, float a) {
          float c = cos(a), s = sin(a);
          return vec3(p.x, c * p.y - s * p.z, s * p.y + c * p.z);
        }
        vec3 turnY(vec3 p, float a) {
          float c = cos(a), s = sin(a);
          return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
        }`,
      )
      .replace(
        "#include <begin_vertex>",
        `float swing = aSwing * aPose.w;
        // A small bob: highest mid-stride, lowest with the legs apart.
        float bob = 0.06 * (1.0 - abs(aPose.w) / ${SWING.toFixed(2)});
        vec3 transformed = turnX(position - aPivot, swing) + aPivot;
        transformed = turnY(transformed, aPose.z) + vec3(aPose.x, bob, aPose.y);
        vec3 bodyNormal = turnY(turnX(normal, swing), aPose.z);`,
      );
    if (outline) {
      shader.vertexShader = shader.vertexShader.replace(
        "#include <project_vertex>",
        `#include <project_vertex>
        vec3 viewNormal = normalize(normalMatrix * bodyNormal);
        vec2 outward = (projectionMatrix * vec4(viewNormal, 0.0)).xy;
        float outwardLength = length(outward);
        if (outwardLength > 1e-5) {
          gl_Position.xy += outward / outwardLength * uOutline * 2.0 / uResolution * gl_Position.w;
        }`,
      );
    }
  };
  // Both materials share a compile function's source: tell three.js they differ.
  material.customProgramCacheKey = () =>
    outline ? "campus-person-outline" : "campus-person-fill";
  return material;
}

/** Everyone on campus as one figure mesh, and the gait that poses them each frame. */
function createFigures(crowd: Crowd) {
  const resolution = { value: new Vector2(1, 1) };
  const geometry = personGeometry();
  geometry.instanceCount = crowd.count;
  const pose = new InstancedBufferAttribute(
    new Float32Array(crowd.count * 4),
    4,
  );
  pose.setUsage(DynamicDrawUsage);
  geometry.setAttribute("aPose", pose);
  const fill = personMaterial(false, resolution);
  const outline = personMaterial(true, resolution);

  // Where each person was last frame, which way they face, and their stride.
  const previous = Float32Array.from(crowd.positions);
  const heading = Float32Array.from({ length: crowd.count }, (_, i) => i * 2.4);
  const stride = new Float32Array(crowd.count);
  const swing = new Float32Array(crowd.count);

  /** Moves everyone on by `seconds`, swinging the limbs of those walking. */
  function step(seconds: number) {
    crowd.step(seconds);
    const { positions } = crowd;
    const values = pose.array as Float32Array;
    const turn = Math.min(1, TURN_RATE * seconds);
    const settle = Math.min(1, SETTLE_RATE * seconds);
    for (let i = 0; i < crowd.count; i++) {
      const x = positions[i * 2];
      const y = positions[i * 2 + 1];
      const dx = x - previous[i * 2];
      const dy = y - previous[i * 2 + 1];
      const walked = Math.hypot(dx, dy);
      previous[i * 2] = x;
      previous[i * 2 + 1] = y;
      if (walked > 1e-4) {
        // Face the way they walk: campus north (+y) is three.js -z.
        const target = Math.atan2(dx, -dy);
        let change = target - heading[i];
        change -= Math.round(change / (Math.PI * 2)) * Math.PI * 2;
        heading[i] += change * turn;
        stride[i] += walked * STRIDE;
      }
      swing[i] += ((walked > 1e-4 ? SWING : 0) - swing[i]) * settle;
      values[i * 4] = x;
      values[i * 4 + 1] = -y;
      values[i * 4 + 2] = heading[i];
      values[i * 4 + 3] = Math.sin(stride[i]) * swing[i];
    }
    pose.needsUpdate = true;
  }

  step(0);
  return {
    geometry,
    fill,
    outline,
    step,
    paint(fillColor: Color, outlineColor: Color) {
      fill.color.copy(fillColor);
      outline.color.copy(outlineColor);
    },
    resize(width: number, height: number) {
      resolution.value.set(width, height);
    },
    dispose() {
      geometry.dispose();
      fill.dispose();
      outline.dispose();
    },
  };
}

interface CampusPeopleProps {
  fill: Color;
  outline: Color;
}

/**
 * Tiny people walking around campus, thickest at its busy spots, swinging
 * their arms and legs as they go. They stand still for reduced motion.
 */
export function CampusPeople({ fill, outline }: CampusPeopleProps) {
  const figures = React.useMemo(() => createFigures(createCrowd(CAMPUS)), []);
  const size = useThree((state) => state.size);
  const still = React.useMemo(
    () => window.matchMedia("(prefers-reduced-motion: reduce)").matches,
    [],
  );

  React.useEffect(() => () => figures.dispose(), [figures]);
  React.useLayoutEffect(
    () => figures.paint(fill, outline),
    [figures, fill, outline],
  );
  React.useLayoutEffect(
    () => figures.resize(size.width, size.height),
    [figures, size],
  );

  useFrame((_, delta) => {
    if (!still) figures.step(Math.min(delta, LONGEST_STEP));
  });

  // The people spread across the campus, well past one figure's own bounds.
  return (
    <group>
      <mesh
        geometry={figures.geometry}
        material={figures.outline}
        frustumCulled={false}
      />
      <mesh
        geometry={figures.geometry}
        material={figures.fill}
        frustumCulled={false}
      />
    </group>
  );
}
