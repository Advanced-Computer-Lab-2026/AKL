import React, { Suspense, useMemo, useRef } from "react";
import { Canvas, useFrame, useLoader, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { OBJLoader } from "three/examples/jsm/loaders/OBJLoader.js";
import { MTLLoader } from "three/examples/jsm/loaders/MTLLoader.js";
import { TextureLoader } from "three";

const OBJ_URL = "/coffee-cup.obj";
const MTL_URL = "/coffee-cup.mtl";
const TEX_URL = "/coffee-cup.jpg";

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

function CupPlaceholder({ position = [-2.2, 0, 0] }) {
  const ref = useRef();
  useFrame((_, delta) => {
    if (ref.current) ref.current.rotation.y += delta * 0.5;
  });
  return (
    <mesh ref={ref} position={position}>
      <cylinderGeometry args={[0.8, 0.6, 1.4, 16]} />
      <meshStandardMaterial color="#a98467" wireframe transparent opacity={0.25} />
    </mesh>
  );
}

function CoffeeCup({
  position,
  scale = 1,
  rotationSpeed = 0.25,
}) {
  const groupRef = useRef();
  const { viewport } = useThree();

  // 1. Load the 2096x2096 texture map
  const cupTexture = useLoader(TextureLoader, TEX_URL);
  cupTexture.colorSpace = THREE.SRGBColorSpace;

  // 2. Load the MTL material template
  const materials = useLoader(MTLLoader, MTL_URL);

  // 3. Load the OBJ with materials and texture applied
  const rawObj = useLoader(OBJLoader, OBJ_URL, (loader) => {
    materials.preload();
    loader.setMaterials(materials);
  });

  const centeredModel = useMemo(() => {
    const cloned = rawObj.clone(true);

    // Compute bounding box
    const box = new THREE.Box3().setFromObject(cloned);
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());

    // Normalize so maximum dimension is 2.5 units
    const maxDim = Math.max(size.x, size.y, size.z) || 1;
    const scaleFactor = 2.5 / maxDim;

    cloned.scale.setScalar(scaleFactor);

    // Center geometry precisely at (0, 0, 0)
    cloned.position.set(
      -center.x * scaleFactor,
      -center.y * scaleFactor,
      -center.z * scaleFactor,
    );

    // Map texture and fine-tune materials for each part of the coffee cup
    cloned.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        if (child.geometry && !child.geometry.attributes.normal) {
          child.geometry.computeVertexNormals();
        }

        const matName = (child.material?.name || child.name || "").toLowerCase();

        if (matName.includes("plastic") || matName.includes("lid")) {
          // Sleek dark plastic sip lid
          child.material = new THREE.MeshStandardMaterial({
            color: "#1c1917",
            roughness: 0.3,
            metalness: 0.15,
            side: THREE.DoubleSide,
          });
        } else if (matName.includes("board") || matName.includes("sleeve")) {
          // Cardboard heat sleeve with texture
          child.material = new THREE.MeshStandardMaterial({
            map: cupTexture,
            roughness: 0.75,
            metalness: 0.0,
            side: THREE.DoubleSide,
          });
        } else if (matName.includes("white") || matName.includes("body")) {
          // Cup body with texture
          child.material = new THREE.MeshStandardMaterial({
            map: cupTexture,
            color: "#fbfaf8",
            roughness: 0.45,
            metalness: 0.05,
            side: THREE.DoubleSide,
          });
        } else {
          // Inside cavity: dark roast espresso
          child.material = new THREE.MeshStandardMaterial({
            color: "#28170e",
            roughness: 0.2,
            metalness: 0.1,
            side: THREE.DoubleSide,
          });
        }
      }
    });

    const wrapper = new THREE.Group();
    // Slight forward & side tilt to highlight the cup rim, sleeve, and lid while rotating
    wrapper.rotation.x = 0.35;
    wrapper.rotation.z = -0.1;
    wrapper.add(cloned);
    return wrapper;
  }, [rawObj, cupTexture]);

  useFrame((_state, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += delta * rotationSpeed;
    }
  });

  // Responsive positioning: floats to the left on wide screens, centers behind the card on smaller screens
  const computedPosition = useMemo(() => {
    if (position) return position;
    if (viewport.width < 7.5) {
      return [0, 0, -0.5];
    }
    const targetX = Math.max(-viewport.width * 0.26, -2.6);
    return [targetX, 0, 0];
  }, [position, viewport.width]);

  const finalScale = Array.isArray(scale) ? scale : [scale, scale, scale];

  return (
    <group ref={groupRef} position={computedPosition} scale={finalScale}>
      <primitive object={centeredModel} />
    </group>
  );
}

export default function LoginScene({
  className,
  style,
  scale = 1,
  position,
  rotationSpeed = 0.25,
}) {
  return (
    <SceneErrorBoundary>
      <Canvas
        style={{ width: "100%", height: "100%", ...style }}
        className={className}
        camera={{ position: [0, 0, 5], fov: 60 }}
      >
        <ambientLight intensity={1.1} />
        <directionalLight position={[5, 6, 4]} intensity={1.6} />
        <directionalLight position={[-5, 3, -2]} intensity={0.9} />
        <directionalLight position={[0, -3, 2]} intensity={0.5} />
        <Suspense fallback={<CupPlaceholder position={position || [-2.2, 0, 0]} />}>
          <CoffeeCup
            position={position}
            scale={scale}
            rotationSpeed={rotationSpeed}
          />
        </Suspense>
      </Canvas>
    </SceneErrorBoundary>
  );
}
