// `/?creatures=<page>&rank=<1–3>` (development): the creature sheet, every set of the six parts on the body, a
// page of eight (sheet.ts), each grown to `rank` and swimming in place through a scripted round (`SCRIPT`), so
// that their clips show as in a run, and their feel tuned by what they grew (a burst throws it past its top
// speed). The creature with the most parts tells the dev handle what it costs.
import { type Creature, derive, type Grown } from '@eb/game-core';
import { BODIES, MUTATIONS } from '@eb/game-data';
import { STEPS_PER_SECOND } from '@eb/shared/schemas';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type * as THREE from 'three/webgpu';
import { TOWARD_CAMERA } from '../../rendering/camera/view';
import { veilSkin } from '../../rendering/effects/veil';
import { useMaterials } from '../../rendering/materials/library';
import { SCENE } from '../../rendering/palette';
import { Lights } from '../../rendering/scene/Lights';
import { useReducedMotion } from '../../settings/motion';
import { GameCanvas } from '../GameCanvas';
import { createDrive, driveStep } from './drive';
import { createFeel, feelStep, type Seen, type Shape, shapeOf, startAct, tuneOf, yawOf } from './feel';
import { type CreatureModel, useCreatureModel } from './model';
import { createParts, type Parts, statsOf } from './parts';
import { cellOf, pageOf, pagesOf, ROUND, SCRIPT, STILL_AT, sheetOf, swellAt } from './sheet';
import { showCreature } from './shown';

/** Metres between two creatures, and how fast they would swim at top speed (u a second). */
const GAP = 2.1;
const TOP_SPEED = 3;
/** Turned a little towards the camera: the front, the rear and a flank in view. */
const FACING = Math.PI / 6;
/** The camera's field of view, as GameCanvas sets it, and some room round the grid. */
const HALF_FOV = (24 / 2) * (Math.PI / 180);
const MARGIN = 1.15;

/** Its stats as a run derives them at the body's first size class, without synergies: what its feel follows. */
function buildOf(grown: readonly Grown[]): Creature {
  const body = BODIES[0];
  if (!body) throw new Error('no body');
  const c = { mutations: grown, synergies: [], sizeClass: body.sizeClass } as unknown as Creature;
  derive(c, body);
  return c;
}

const camouflaged = ({ mutation, rank }: Grown) =>
  (mutation.ranks[rank - 1] ?? []).some((e) => e.kind === 'camouflage');

interface SpecimenProps {
  grown: readonly Grown[];
  x: number;
  z: number;
  still: boolean;
  /** This one tells the dev handle what it costs. */
  measured: boolean;
  /** Called with whether all its parts are on. */
  onReady: (ready: boolean) => void;
}

function Posed({ model, grown, x, z, still, measured, onReady }: SpecimenProps & { model: CreatureModel }) {
  const { slots } = useMaterials();
  const turned = useRef<THREE.Group>(null);
  const soft = useRef<THREE.Group>(null);
  const held = useRef<Parts | null>(null);
  useEffect(() => {
    const parts = createParts(model.root, { slots, skin: model.skin });
    held.current = parts;
    if (measured) showCreature(() => statsOf(model.root, parts));
    return () => {
      if (measured) showCreature(null);
      parts.dispose();
      held.current = null;
    };
  }, [model, slots, measured]);
  const live = useMemo(() => {
    const build = buildOf(grown);
    const feel = createFeel(FACING);
    tuneOf(build, feel.tune);
    return {
      feel,
      build,
      /** Seconds left of a burst. */
      bursting: 0,
      seen: { vx: 0, vy: 0, facing: FACING, topSpeed: TOP_SPEED, died: false } as Seen,
      shape: { across: 1, up: 1, along: 1 } as Shape,
      drive: createDrive(),
      veil: veilSkin(model.skin),
      hides: grown.some(camouflaged),
      time: still ? STILL_AT : 0,
      ready: false,
    };
  }, [model, grown, still]);

  useFrame((_, dt) => {
    const parts = held.current;
    if (!turned.current || !soft.current || !parts) return;
    const { feel, seen, shape, drive, veil } = live;
    const before = live.time % ROUND;
    if (!still) live.time += dt;
    const now = live.time % ROUND;
    for (const { at, event } of SCRIPT) {
      if (still || !(now < before ? at > before || at <= now : at > before && at <= now)) continue;
      if (event === 'fed') {
        drive.fed = 1;
        startAct(feel, 'feed');
      } else if (event === 'hurt') {
        parts.play('brace');
        startAct(feel, 'hurt');
      } else if (event === 'healed') parts.play('mend');
      else if (event === 'charge') parts.play('charge', 1);
      else if (event === 'fired') parts.play('discharge');
      else {
        parts.play('burst', 0.5);
        live.bursting = (live.build.burst?.steps ?? 0) / STEPS_PER_SECOND;
      }
    }
    const swell = swellAt(now);
    live.bursting = Math.max(0, live.bursting - dt);
    const pace = live.bursting > 0 ? (live.build.burst?.boost ?? 1) : swell;
    seen.vx = Math.cos(FACING) * pace * TOP_SPEED;
    seen.vy = Math.sin(FACING) * pace * TOP_SPEED;
    feelStep(feel, seen, dt, still);
    driveStep(drive, swell * TOP_SPEED, TOP_SPEED, live.hides ? swell : 0, dt);
    veil.level.value = drive.veil;
    veil.phase.value = live.time * 1.6;
    parts.update(grown, dt, still, drive);
    model.pose(feel);
    shapeOf(feel, shape);
    turned.current.rotation.y = yawOf(feel.heading);
    soft.current.rotation.z = feel.lean.at;
    soft.current.scale.set(shape.across, shape.up, shape.along);
    const ready = parts.grown.length === grown.length;
    if (ready === live.ready) return;
    live.ready = ready;
    onReady(ready);
  });
  return (
    <group position={[x, 0, z]}>
      <group ref={turned}>
        <group ref={soft}>
          <primitive object={model.root} />
        </group>
      </group>
    </group>
  );
}

function Specimen(props: SpecimenProps) {
  const model = useCreatureModel(BODIES[0]?.asset ?? '');
  return model ? <Posed model={model} {...props} /> : null;
}

/** Stands the camera where the game's pitch shows the whole grid. */
function Framing({ cols, rows }: { cols: number; rows: number }) {
  const { camera, size } = useThree();
  useLayoutEffect(() => {
    const aspect = size.width / size.height;
    const across = (cols * GAP) / 2;
    const deep = ((rows * GAP) / 2) * TOWARD_CAMERA.y;
    const d = (MARGIN * Math.max(deep, across / aspect)) / Math.tan(HALF_FOV);
    camera.position.set(TOWARD_CAMERA.x * d, TOWARD_CAMERA.y * d, TOWARD_CAMERA.z * d);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();
  }, [camera, size, cols, rows]);
  return null;
}

function Scene({ onReady }: { onReady: (ready: boolean) => void }) {
  const { slots } = useMaterials();
  const { size } = useThree();
  const still = useReducedMotion();
  const { sets, rank } = useMemo(() => {
    const { page, rank } = sheetOf(location.search, pagesOf(MUTATIONS.length));
    return { sets: pageOf(MUTATIONS, page), rank };
  }, []);
  const grown = useMemo(
    () =>
      sets.map((set) => set.map((mutation) => ({ mutation, rank: Math.min(rank, mutation.ranks.length) }))),
    [sets, rank],
  );
  const most = grown.reduce((best, g, i) => (g.length > (grown[best]?.length ?? -1) ? i : best), 0);
  const cols = size.width >= size.height ? 4 : 2;
  const rows = Math.ceil(grown.length / cols);
  const focus = useMemo(() => ({ x: 0, z: 0, reach: (Math.max(cols, rows) * GAP) / 2 + 1 }), [cols, rows]);
  const ready = useRef<boolean[]>([]);
  const readyAt = (i: number) => (on: boolean) => {
    ready.current[i] = on;
    onReady(grown.every((_, j) => ready.current[j]));
  };
  return (
    <>
      <color attach="background" args={[SCENE.water]} />
      <Framing cols={cols} rows={rows} />
      <Lights focus={focus} />
      <mesh position={[0, -0.25, 0]} material={slots.silt} receiveShadow>
        <boxGeometry args={[cols * GAP + 8, 0.5, rows * GAP + 16]} />
      </mesh>
      {grown.map((g, i) => {
        const { x, z } = cellOf(i, grown.length, cols, GAP);
        return (
          <Specimen
            key={g.map((m) => m.mutation.id).join('+') || 'bare'}
            grown={g}
            x={x}
            z={z}
            still={still}
            measured={i === most}
            onReady={readyAt(i)}
          />
        );
      })}
    </>
  );
}

export default function CreatureSheet() {
  const [ready, setReady] = useState(false);
  return (
    <div className="eb-stage" data-testid="creature-sheet" data-ready={ready}>
      <GameCanvas>
        <Scene onReady={setReady} />
      </GameCanvas>
    </div>
  );
}
