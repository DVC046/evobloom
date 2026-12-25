// The result's stage (docs/systems/pool-scene.md#the-result-stage): the creature the run made, with the parts it grew,
// turning slowly on the silt in soft light; on success the Genesis Node awake behind it, on a death the creature
// giving off motes that rise and fade. Its own canvas, lazy, behind the result's text.
import type { Grown } from '@eb/game-core';
import { BODIES, MUTATIONS } from '@eb/game-data';
import { MODELS_URL } from '@eb/pipeline/manifest';
import type { MaterialSlot } from '@eb/shared/rules/assets';
import { useFrame, useThree } from '@react-three/fiber';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three/webgpu';
import { createDrive, driveStep } from '../../game/creature/drive';
import { createFeel, feelStep, type Seen, type Shape, shapeOf, yawOf } from '../../game/creature/feel';
import { type CreatureModel, useCreatureModel } from '../../game/creature/model';
import { createParts, type Parts } from '../../game/creature/parts';
import { GameCanvas } from '../../game/GameCanvas';
import { GOAL_ASSET } from '../../game/organisms/life';
import { LOOP_SECONDS } from '../../game/organisms/states';
import { useReducedMotion } from '../../settings/motion';
import { FOV_DEG } from '../camera/view';
import { type MaterialLibrary, useMaterials } from '../materials/library';
import { entryOf, loadGlb, loadManifest, useLoaded } from '../models';
import { SCENE } from '../palette';
import { type Lamp, Lights } from '../scene/Lights';
import {
  dissolveMotes,
  distanceOf,
  FLOOR,
  heldOf,
  type MotePlace,
  moteAt,
  NODE,
  type Outcome,
  PITCH,
  TURN,
} from './layout';

export interface StageProps {
  outcome: Outcome;
  sizeClass: number;
  /** The mutations it grew, by content id, in order. */
  mutations: readonly { id: string; rank: number }[];
}

/** It faces the camera at heading π/2; it starts turned a little, a flank and its front in view. */
const FACING = Math.PI / 2;
const START_TURN = -0.6;
/** Seconds into the loops a still stage (reduced motion) shows. */
const STILL_AT = 1.2;

function grownOf(mutations: StageProps['mutations']): Grown[] {
  return mutations.flatMap(({ id, rank }) => {
    const mutation = MUTATIONS.find((m) => m.id === id);
    return mutation ? [{ mutation, rank: Math.min(rank, mutation.ranks.length) }] : [];
  });
}

/** The body's radius at a size class, in u: the run's first body, the only one before M6. */
function radiusOf(sizeClass: number): number {
  const radii = BODIES[0]?.radius ?? [0.5];
  return radii[Math.min(radii.length, Math.max(1, sizeClass)) - 1] ?? 0.5;
}

/**
 * Stands the camera low over what the stage holds, whatever the canvas's shape, and fades the silt beyond it
 * into the water: no edge, no horizon.
 */
function Framing({ outcome, radius, water }: { outcome: Outcome; radius: number; water: number }) {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const scene = useThree((s) => s.scene);
  const size = useThree((s) => s.size);
  useLayoutEffect(() => {
    const held = heldOf(outcome, radius);
    const d = distanceOf(held, size.width / size.height, FOV_DEG);
    camera.position.set(held.x, held.y + Math.sin(PITCH) * d, held.z + Math.cos(PITCH) * d);
    camera.lookAt(held.x, held.y, held.z);
    camera.updateProjectionMatrix();
    scene.background = new THREE.Color(water);
    scene.fog = new THREE.Fog(water, d, d + held.r * 2.5);
    return () => {
      scene.fog = null;
    };
  }, [camera, scene, size, outcome, radius, water]);
  return null;
}

interface PosedProps {
  model: CreatureModel;
  grown: readonly Grown[];
  radius: number;
  still: boolean;
  onReady: (ready: boolean) => void;
}

/** The creature in place, idle: its parts grown, breathing by its feel, turning. */
function Posed({ model, grown, radius, still, onReady }: PosedProps) {
  const { slots } = useMaterials();
  const turned = useRef<THREE.Group>(null);
  const soft = useRef<THREE.Group>(null);
  const held = useRef<Parts | null>(null);
  useEffect(() => {
    const parts = createParts(model.root, { slots, skin: model.skin });
    held.current = parts;
    return () => {
      parts.dispose();
      held.current = null;
    };
  }, [model, slots]);
  const live = useMemo(
    () => ({
      feel: createFeel(FACING),
      seen: { vx: 0, vy: 0, facing: FACING, topSpeed: 1, died: false } as Seen,
      shape: { across: 1, up: 1, along: 1 } as Shape,
      drive: createDrive(),
      turn: START_TURN,
      ready: false,
    }),
    [],
  );
  useFrame((_, dt) => {
    const parts = held.current;
    if (!turned.current || !soft.current || !parts) return;
    const { feel, seen, shape, drive } = live;
    const seconds = still ? 0 : dt;
    feelStep(feel, seen, dt, still);
    driveStep(drive, 0, 1, 0, seconds);
    parts.update(grown, seconds, still, drive);
    model.pose(feel);
    shapeOf(feel, shape);
    live.turn += TURN * seconds;
    turned.current.rotation.y = yawOf(feel.heading) + live.turn;
    soft.current.rotation.z = feel.lean.at;
    soft.current.scale.set(shape.across, shape.up, shape.along);
    const ready = parts.grown.length === grown.length;
    if (ready === live.ready) return;
    live.ready = ready;
    onReady(ready);
  });
  return (
    <group scale={radius / model.radius}>
      <group ref={turned}>
        <group ref={soft}>
          <primitive object={model.root} />
        </group>
      </group>
    </group>
  );
}

function Creature(props: Omit<PosedProps, 'model'>) {
  const model = useCreatureModel(BODIES[0]?.asset ?? '');
  return model ? <Posed model={model} {...props} /> : null;
}

interface NodeModel {
  root: THREE.Object3D;
  /** Puts `awake` at `seconds` into its loop. */
  pose(seconds: number): void;
  dispose(): void;
}

async function loadNode(slots: MaterialLibrary['slots'], signal: AbortSignal): Promise<NodeModel> {
  const entry = entryOf(await loadManifest(signal), GOAL_ASSET);
  const { scene: root, animations } = await loadGlb(`${MODELS_URL}${entry.models[0]?.file}`, signal);
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const named = o.material as THREE.Material;
    const slot = named.name as MaterialSlot;
    o.material = slots[slot];
    o.castShadow = !slot.startsWith('glow');
    o.receiveShadow = true;
    named.dispose();
    meshes.push(o);
  });
  const mixer = new THREE.AnimationMixer(root);
  const clip = THREE.AnimationClip.findByName(animations, 'awake');
  if (!clip) throw new Error(`'${GOAL_ASSET}' has no clip 'awake'`);
  const action = mixer.clipAction(clip).play();
  const loop = LOOP_SECONDS.awake ?? 6;
  return {
    root,
    pose(seconds) {
      const turn = seconds / loop;
      action.time = (turn - Math.floor(turn)) * clip.duration;
      mixer.update(0);
    },
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(root);
      for (const mesh of meshes) mesh.geometry.dispose();
    },
  };
}

const disposeNode = (node: NodeModel) => node.dispose();

/** The Genesis Node, awake, behind the creature. */
function AwakeNode({ still, onReady }: { still: boolean; onReady: (ready: boolean) => void }) {
  const { slots } = useMaterials();
  const load = useCallback((signal: AbortSignal) => loadNode(slots, signal), [slots]);
  const node = useLoaded(load, disposeNode);
  const time = useRef(STILL_AT);
  useEffect(() => onReady(node !== null), [node, onReady]);
  useFrame((_, dt) => {
    if (!node) return;
    if (!still) time.current += dt;
    node.pose(time.current);
  });
  if (!node) return null;
  return (
    <group position={[NODE.x, 0, NODE.z]} scale={NODE.scale} rotation={[0, -0.3, 0]}>
      <primitive object={node.root} />
    </group>
  );
}

/** What the creature dissolves into: glowing motes leaving it, rising and fading. */
function Motes({ radius, still }: { radius: number; still: boolean }) {
  const { slots } = useMaterials();
  const list = useMemo(dissolveMotes, []);
  const group = useRef<THREE.Group>(null);
  const time = useRef(STILL_AT);
  const at = useMemo<MotePlace>(() => ({ x: 0, y: 0, z: 0, s: 0 }), []);
  useFrame((_, dt) => {
    if (!group.current) return;
    if (!still) time.current += dt;
    group.current.children.forEach((child, i) => {
      const m = list[i];
      if (!m) return;
      moteAt(m, time.current, radius, at);
      child.position.set(at.x, at.y, at.z);
      child.scale.setScalar(Math.max(at.s, 1e-4));
    });
  });
  return (
    <group ref={group}>
      {list.map((m) => (
        <mesh key={`${m.angle}`} material={slots.glow_bio}>
          <icosahedronGeometry args={[1, 0]} />
        </mesh>
      ))}
    </group>
  );
}

function Scene({
  outcome,
  sizeClass,
  mutations,
  onReady,
}: StageProps & { onReady: (ready: boolean) => void }) {
  const { slots } = useMaterials();
  const still = useReducedMotion();
  const radius = radiusOf(sizeClass);
  const grown = useMemo(() => grownOf(mutations), [mutations]);
  const held = heldOf(outcome, radius);
  const focus = useMemo(() => ({ x: held.x, z: held.z, reach: held.r + 1 }), [held.x, held.z, held.r]);
  const lost = outcome === 'died';
  const lamps = useMemo<Lamp[]>(() => {
    // The creature's core lights the silt round it; dimmer and cooler when it is lost.
    const core: Lamp = {
      ...{ x: 0, y: radius * 1.2, z: 0, distance: radius * 5 },
      ...(lost ? { color: SCENE.glowBio, intensity: 2 } : { color: SCENE.energy, intensity: 4 }),
    };
    if (outcome !== 'goal') return [core];
    return [core, { x: NODE.x, y: 1.6, z: NODE.z, color: SCENE.energy, intensity: 8, distance: 6 }];
  }, [outcome, radius, lost]);
  // Ready when the creature has all its parts and the Node, if it shows, has come.
  const { creatureReady, nodeReady } = useMemo(() => {
    const at = { creature: false, node: outcome !== 'goal' };
    const tell = () => onReady(at.creature && at.node);
    return {
      creatureReady: (on: boolean) => {
        at.creature = on;
        tell();
      },
      nodeReady: (on: boolean) => {
        at.node = on;
        tell();
      },
    };
  }, [outcome, onReady]);
  return (
    <>
      <Framing outcome={outcome} radius={radius} water={SCENE.water} />
      <Lights focus={focus} lamps={lamps} />
      <mesh position={[0, -0.3, 0]} material={slots.silt} receiveShadow>
        <cylinderGeometry args={[FLOOR, FLOOR, 0.6, 32]} />
      </mesh>
      <Creature grown={grown} radius={radius} still={still} onReady={creatureReady} />
      {outcome === 'goal' ? <AwakeNode still={still} onReady={nodeReady} /> : null}
      {lost ? <Motes radius={radius} still={still} /> : null}
    </>
  );
}

export default function StageCanvas(props: StageProps) {
  const [ready, setReady] = useState(false);
  return (
    <div className="eb-stage" data-testid="result-stage" data-outcome={props.outcome} data-ready={ready}>
      <GameCanvas>
        <Scene {...props} onReady={setReady} />
      </GameCanvas>
    </div>
  );
}
