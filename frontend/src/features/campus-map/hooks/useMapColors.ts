import * as React from "react";
import { Color, SRGBColorSpace } from "three";

const TOKENS = {
  background: "--background",
  ground: "--map-ground",
  green: "--map-green",
  pitch: "--map-pitch",
  paved: "--map-paved",
  path: "--map-path",
  building: "--map-building",
  edge: "--map-building-edge",
  target: "--map-target",
  targetFloor: "--map-target-floor",
  people: "--map-people",
  peopleOutline: "--map-people-outline",
} as const;

export type MapColors = Record<keyof typeof TOKENS, Color>;

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["data-palette"],
  });
  return () => observer.disconnect();
}

const getPalette = () => document.documentElement.dataset.palette ?? "";

/**
 * Turns the palette's --map-* tokens into three.js colours. A CSS colour can be
 * hex, oklab or color-mix(); a 1px canvas paints it to plain sRGB for us.
 */
function readColors(): MapColors {
  const probe = document.createElement("span");
  document.body.append(probe);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d", { willReadFrequently: true });

  const entries = Object.entries(TOKENS).map(([key, token]) => {
    probe.style.color = `var(${token})`;
    const color = new Color();
    if (context) {
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = getComputedStyle(probe).color;
      context.fillRect(0, 0, 1, 1);
      const [r, g, b] = context.getImageData(0, 0, 1, 1).data;
      color.setRGB(r / 255, g / 255, b / 255, SRGBColorSpace);
    }
    return [key, color];
  });
  probe.remove();
  return Object.fromEntries(entries) as MapColors;
}

/** Colours per palette id; each palette's tokens are read once. */
const byPalette = new Map<string, MapColors>();

/** The map's colours, read again whenever the user switches palette. */
export function useMapColors() {
  const palette = React.useSyncExternalStore(subscribe, getPalette);
  let colors = byPalette.get(palette);
  if (!colors) {
    colors = readColors();
    byPalette.set(palette, colors);
  }
  return colors;
}
