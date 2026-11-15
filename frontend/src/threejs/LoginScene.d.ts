import type { CSSProperties, ReactElement } from "react";

declare module "*.obj" {
  const src: string;
  export default src;
}

declare module "*.mtl" {
  const src: string;
  export default src;
}

declare module "*.jpg" {
  const src: string;
  export default src;
}

export interface LoginSceneProps {
  className?: string;
  style?: CSSProperties;
  scale?: number | [number, number, number];
  position?: [number, number, number];
  rotationSpeed?: number;
  count?: number;
}

export default function LoginScene(props?: LoginSceneProps): ReactElement;
