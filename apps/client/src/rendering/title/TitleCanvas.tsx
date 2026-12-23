// The title's scene: a little pool with the Primitive Blob, drawn from primitives on three's
// WebGPURenderer (WebGL 2 fallback; `?gl=webgl2` forces it). It proves the 3D stack on every screen
// class and names the backend. It is not an asset: the kit's blob and pool pieces replace it (card
// M4.C4, the favourite creature on the main screen), and the game canvas with its material library is
// card M0.C1.
import { Canvas, extend, useFrame, useThree } from '@react-three/fiber';
import { Component, type ReactNode, useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three/webgpu';
import { type Layout, useScreen } from '../../app/screen-class';
import { SCENE } from '../palette';
import { noteFrame, setBackend, wantsWebGL2 } from '../probe/probe-store';
import { fronds, type Mote, motes, POOL, type Rock, rocks } from './layout';

extend(THREE as unknown as Parameters<typeof extend>[0]);

/** The game's view (docs/game/11-art-direction.md#camera): from above and a little behind, a narrow lens. */
const DIRECTION = new THREE.Vector3(0, 1.7, 1).normalize();
const FOV = 24;
/** The pool's size as the camera sees it, in u. */
const EXTENT = { width: 9.6, height: 7 };

/** Where the pool stands: its centre's shift from the window's, and the share of the window it has. */
const FRAMING: Record<Layout, { x: number; y: number; width: number; height: number }> = {
  column: { x: 0, y: 0, width: 1, height: 0.6 },
  wide: { x: 0, y: 0, width: 0.92, height: 0.62 },
  docked: { x: 0.2, y: 0, width: 0.58, height: 0.92 },
  sideways: { x: 0.24, y: 0, width: 0.52, height: 1 },
};

function Framing() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const layout = useScreen((s) => s.layout);
  useLayoutEffect(() => {
    const f = FRAMING[layout];
    const aspect = size.width / size.height;
    const span = Math.max(EXTENT.height / f.height, EXTENT.width / (aspect * f.width));
    const distance = span / 2 / Math.tan((FOV * Math.PI) / 360);
    camera.position.copy(DIRECTION).multiplyScalar(distance);
    camera.lookAt(0, 0, 0);
    camera.setViewOffset(
      size.width,
      size.height,
      -f.x * size.width,
      -f.y * size.height,
      size.width,
      size.height,
    );
    camera.updateProjectionMatrix();
    invalidate();
  }, [camera, size, layout, invalidate]);
  return null;
}

function Rocks({ list }: { list: Rock[] }) {
  return list.map((r) => (
    <mesh
      key={`${r.x},${r.z}`}
      position={[r.x, r.size * 0.35, r.z]}
      rotation={[0, r.turn, 0]}
      scale={[r.size, r.size * 0.8, r.size]}
      castShadow
      receiveShadow
    >
      <dodecahedronGeometry args={[1, 0]} />
      <meshStandardMaterial color={SCENE.rock} roughness={0.95} flatShading />
    </mesh>
  ));
}

function Fronds({ list }: { list: Rock[] }) {
  return list.map((f) => (
    <mesh key={`${f.x},${f.z}`} position={[f.x, f.size / 2, f.z]} rotation={[0.12, f.turn, 0.08]} castShadow>
      <coneGeometry args={[0.12, f.size, 5]} />
      <meshStandardMaterial color={SCENE.algae} roughness={0.8} flatShading />
    </mesh>
  ));
}

function Motes({ list, still }: { list: Mote[]; still: boolean }) {
  const group = useRef<THREE.Group>(null);
  const time = useRef(0);
  useFrame((_, dt) => {
    if (still || !group.current) return;
    time.current += dt;
    group.current.children.forEach((child, i) => {
      const m = list[i] as Mote;
      child.position.y = m.y + Math.sin(time.current * 0.8 + m.phase) * 0.12;
    });
  });
  return (
    <group ref={group}>
      {list.map((m) => (
        <mesh key={`${m.x},${m.z}`} position={[m.x, m.y, m.z]}>
          <icosahedronGeometry args={[0.06, 0]} />
          <meshStandardMaterial color={SCENE.glowBio} emissive={SCENE.glowBio} emissiveIntensity={1.4} />
        </mesh>
      ))}
    </group>
  );
}

/** The Primitive Blob: a translucent membrane round a glowing core, two eyes; it bobs and breathes. */
function Blob({ still }: { still: boolean }) {
  const body = useRef<THREE.Group>(null);
  const time = useRef(0);
  useFrame((_, dt) => {
    noteFrame();
    if (still || !body.current) return;
    time.current += dt;
    const t = time.current;
    // Squash and stretch: the volume stays, the shape breathes.
    const breathe = 1 + Math.sin(t * 2.2) * 0.06;
    body.current.scale.set(1 / Math.sqrt(breathe), breathe, 1 / Math.sqrt(breathe));
    body.current.position.y = 0.75 + Math.sin(t * 1.1) * 0.08;
    body.current.rotation.y = Math.sin(t * 0.4) * 0.5;
  });
  return (
    <>
      <group ref={body} position={[0, 0.75, 0]}>
        <mesh castShadow>
          <icosahedronGeometry args={[0.7, 1]} />
          <meshStandardMaterial
            color={SCENE.membrane}
            emissive={SCENE.glowBio}
            emissiveIntensity={0.25}
            roughness={0.3}
            transparent
            opacity={0.72}
            flatShading
          />
        </mesh>
        <mesh>
          <icosahedronGeometry args={[0.26, 0]} />
          <meshStandardMaterial
            color={SCENE.core}
            emissive={SCENE.energy}
            emissiveIntensity={1.2}
            flatShading
          />
        </mesh>
        {[-0.2, 0.2].map((x) => (
          <mesh key={x} position={[x, 0.2, 0.58]}>
            <icosahedronGeometry args={[0.1, 0]} />
            <meshStandardMaterial color={SCENE.eye} roughness={0.2} />
          </mesh>
        ))}
      </group>
      <pointLight position={[0, 0.8, 0]} color={SCENE.energy} intensity={4} distance={3} />
    </>
  );
}

/** A device with no usable 3D context shows the title without its pool. */
class CanvasBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override componentDidCatch() {
    setBackend('none');
  }
  override render() {
    return this.state.failed ? null : this.props.children;
  }
}

export default function TitleCanvas() {
  const still = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)').matches, []);
  const rockList = useMemo(rocks, []);
  const frondList = useMemo(fronds, []);
  const moteList = useMemo(motes, []);
  return (
    <CanvasBoundary>
      <Canvas
        dpr={[1, 2]}
        // The blob breathes: frames are wanted. A still scene draws only when something changes.
        frameloop={still ? 'demand' : 'always'}
        // By name: R3F's default asks for PCFSoft, which three removed (it warns and falls back).
        shadows="percentage"
        camera={{ fov: FOV, near: 1, far: 160 }}
        gl={async (props) => {
          const renderer = new THREE.WebGPURenderer({
            ...(props as object),
            antialias: true,
            alpha: true,
            forceWebGL: wantsWebGL2(location.search),
          });
          await renderer.init();
          const webgpu = (renderer.backend as { isWebGPUBackend?: boolean }).isWebGPUBackend === true;
          setBackend(webgpu ? 'webgpu' : 'webgl2');
          return renderer as unknown as THREE.WebGPURenderer;
        }}
      >
        <Framing />
        <hemisphereLight args={[SCENE.surface, SCENE.deep, 1.2]} />
        <directionalLight
          color={SCENE.surface}
          intensity={2}
          position={[1.5, 9, 3]}
          castShadow
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-6}
          shadow-camera-right={6}
          shadow-camera-top={6}
          shadow-camera-bottom={-6}
        />
        <group position={[0, -0.4, 0]}>
          <mesh position={[0, -0.3, 0]} receiveShadow>
            <cylinderGeometry args={[POOL, POOL + 0.3, 0.6, 24]} />
            <meshStandardMaterial color={SCENE.silt} roughness={1} flatShading />
          </mesh>
          <Rocks list={rockList} />
          <Fronds list={frondList} />
          <Motes list={moteList} still={still} />
          <Blob still={still} />
        </group>
      </Canvas>
    </CanvasBoundary>
  );
}
