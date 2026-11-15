import React, { Suspense, useMemo, useRef } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";

const OBJ_URL = "/coffee-cup.obj";

class SceneErrorBoundary extends React.Component {
  state = { hasError: false };
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  componentDidCatch(err) {
    console.error("LoginScene failed to load:", err);
  }
  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function CameraController() {
  const { camera } = useThree();
  useMemo(() => {
    camera.position.set(0, 0.8, 5);
    camera.lookAt(0, 0, 0);
  }, [camera]);
  return null;
}

function CupPlaceholder({ position = [-2.5, -1.64, 0] }) {
  const ref = useRef();
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 0.65;
  });
  return (
    <mesh ref={ref} position={position}>
      <cylinderGeometry args={[0.45, 0.4, 0.9, 24]} />
      <meshStandardMaterial
        color="#ffffff"
        wireframe
        transparent
        opacity={0.3}
      />
    </mesh>
  );
}

function CoffeeCup({
  targetPosition,
  scale = 1,
  rotationSpeed = 0.65,
  duration = 1.25,
}) {
  const groupRef = useRef();
  const startTime = useRef(null);
  const { viewport } = useThree();

  // Load the 3D OBJ model
  const rawObj = useLoader(OBJLoader, OBJ_URL);

  const centeredModel = useMemo(() => {
    const cloned = rawObj.clone(true);

    // Compute bounding box
    const box = new THREE.Box3().setFromObject(cloned);
    const size = box.getSize(new THREE.Vector3());

    // True cylinder center:
    // The mug's cylindrical body is centered exactly at X = 0 and Z = 0.
    // The handle protrudes along -Z, which shifts the naive bounding-box center.
    // By anchoring rotation to (0, Y_center, 0), the cup rotates purely on its cylinder axis with zero wobble!
    const trueCenterY = (box.min.y + box.max.y) / 2;

    // Scale reduced to 0.6x of previous size (2.4 * 0.6 = 1.44 units)
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scaleFactor = 1.44 / maxDim;

    cloned.scale.setScalar(scaleFactor);

    // Center precisely on the cylinder axis (X = 0, Z = 0)
    cloned.position.set(0, -trueCenterY * scaleFactor, 0);

    // Pristine glossy white ceramic porcelain material
    cloned.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        if (child.geometry && !child.geometry.attributes.normal) {
          child.geometry.computeVertexNormals();
        }

        // Apply clean white glossy ceramic glaze
        child.material = new THREE.MeshStandardMaterial({
          color: "#ffffff", // Pure glossy white ceramic
          roughness: 0.14, // Glossy glaze reflections
          metalness: 0.05,
          side: THREE.DoubleSide,
        });
      }
    });

    const wrapper = new THREE.Group();
    wrapper.add(cloned);
    return wrapper;
  }, [rawObj]);

  useFrame((state, delta) => {
    if (!groupRef.current) return;

    if (startTime.current === null) {
      startTime.current = state.clock.getElapsedTime();
    }

    const elapsed = Math.max(
      0,
      state.clock.getElapsedTime() - startTime.current,
    );
    const progress = Math.min(1, elapsed / duration);

    // Smooth cubic ease-out curve: rapid glide from left, softly settling at resting position
    const easeOut = 1 - Math.pow(1 - progress, 3);

    // Start completely beyond the left screen boundary
    const offscreenLeft = -viewport.width / 2 - 2.5;
    const currentX = THREE.MathUtils.lerp(
      offscreenLeft,
      targetPosition[0],
      easeOut,
    );

    groupRef.current.position.set(
      currentX,
      targetPosition[1],
      targetPosition[2],
    );

    // Fast, smooth rotation strictly around the vertical Y-axis
    groupRef.current.rotation.y += delta * rotationSpeed;
  });

  const finalScale = Array.isArray(scale) ? scale : [scale, scale, scale];

  // Placed off-screen left initially so it doesn't flash before sliding in
  return (
    <group
      ref={groupRef}
      position={[-25, targetPosition[1], targetPosition[2]]}
      scale={finalScale}
    >
      <primitive object={centeredModel} />
    </group>
  );
}

function CupScene({ position, scale = 1, rotationSpeed = 0.65 }) {
  const { viewport } = useThree();
  const isNarrow = viewport.width < 7.5;
  const numScale = typeof scale === "number" ? scale : 1;

  // Resting position in perspective view: bottom-most vertices touch the bottom of the screen exactly
  const restingTarget = useMemo(() => {
    if (position) return position;

    // Perspective camera parameters matching CameraController (position: [0, 0.8, 5], lookAt: [0, 0, 0], fov: 50)
    const H_cam = 0.8;
    const D_cam = 5.0;
    const fovRad = (50.0 * Math.PI) / 180;
    const tanHalfFov = Math.tan(fovRad / 2);
    const L = Math.hypot(H_cam, D_cam);
    const u_y = H_cam / L;
    const u_z = D_cam / L;
    const coef = (u_y + tanHalfFov * u_z) / (u_z - tanHalfFov * u_y);

    // Geometric bounds of the centered 11oz mug (scaled to 1.44 max dimension)
    const Y_base = -0.6017 * numScale;
    const R = 0.5043 * numScale;

    // Exact analytical height so the bottom-most vertices touch NDC Y = -1.0 (bottom edge of screen)
    const bottomY = H_cam - Y_base + (R - D_cam) * coef;

    // Positioned to the left of the login card on desktop, centered on mobile
    const targetX = isNarrow ? 0 : Math.max(-viewport.width * 0.3, -2.5);

    return [targetX, bottomY, 0];
  }, [position, isNarrow, viewport.width, numScale]);

  return (
    <CoffeeCup
      targetPosition={restingTarget}
      scale={numScale}
      rotationSpeed={rotationSpeed}
      duration={1.25}
    />
  );
}

export default function LoginScene({
  className,
  style,
  scale = 1,
  position,
  rotationSpeed = 0.65,
}) {
  return (
    <SceneErrorBoundary>
      <Canvas
        style={{ width: "100%", height: "100%", ...style }}
        className={className}
        camera={{
          position: [0, 0, 5],
          fov: 60,
        }}
        dpr={[1, 1.5]}
        frameloop="always"
        gl={{
          antialias: true,
          powerPreference: "high-performance",
          alpha: true,
        }}
      >
        <CameraController />

        {/* Balanced lighting for crisp white porcelain reflections in perspective view */}
        <ambientLight intensity={1.2} />
        <directionalLight position={[4, 6, 5]} intensity={1.6} />
        <directionalLight position={[-5, 3, -2]} intensity={0.9} />
        <directionalLight position={[0, -2, 3]} intensity={0.4} />

        <Suspense
          fallback={<CupPlaceholder position={position || [-1.5, 0, 0]} />}
        >
          <CupScene
            position={position}
            scale={scale}
            rotationSpeed={rotationSpeed}
          />
        </Suspense>
      </Canvas>
    </SceneErrorBoundary>
  );
}
