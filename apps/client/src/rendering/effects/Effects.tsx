// The effects on a canvas: every sprite of an EffectShow in one instanced quad with one material, one draw
// call however many play. Mount it after what moves the creature: frame callbacks run in that order.
import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { attribute, length, smoothstep, uv, varying, vec2 } from 'three/tsl';
import * as THREE from 'three/webgpu';
import type { Session } from '../../game/session';
import type { Placed } from '../pool/layout';
import { AMBIENT_SPRITES, Ambience } from './ambience';
import { Caustics } from './caustics';
import { burstsIn, cueOf, warningIn } from './cues';
import { EffectShow, MOST_SPRITES, PLACES, type Target, type WarningOf } from './show';
import { noteEffect, noteLive } from './shown';
import { SHAPE, Sprites } from './sprites';

/** The quad's shapes from its uv: a soft disc, a ring, a lane with its outline and its fill. */
function material(): THREE.MeshBasicNodeMaterial {
  const look = varying(attribute<'vec4'>('fxColor', 'vec4'));
  const shape = varying(attribute<'vec3'>('fxShape', 'vec3'));
  const [kind, number, aspect] = [shape.x, shape.y, shape.z];
  const p = uv().mul(2).sub(1);
  const r = length(p);

  const disc = smoothstep(0.35, 1, r).oneMinus();
  // Brightest in the middle of its thickness, soft to both edges.
  const ring = r.sub(number.mul(0.5).oneMinus()).abs().div(number.mul(0.5)).oneMinus().clamp(0, 1);
  // The swept circle, in its own radii: how far outside its spine a point lies.
  const x = p.x.mul(aspect);
  const spine = aspect.sub(1);
  const d = length(vec2(x.sub(x.clamp(spine.negate(), spine)), p.y));
  const inside = smoothstep(0.96, 1, d).oneMinus();
  const outline = smoothstep(0.86, 0.92, d);
  const filled = smoothstep(number, number.add(0.02), p.x.add(1).mul(0.5)).oneMinus();
  const lane = inside.mul(outline.mul(0.65).add(filled.mul(0.4)).add(0.04)).min(1);

  const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false, fog: false });
  m.colorNode = look.xyz;
  // A weighted sum, not `select`: what the branches share would be worked out in one of them only.
  const is = (n: number) => kind.sub(n).abs().oneMinus().clamp(0, 1);
  const shown = disc
    .mul(is(SHAPE.disc))
    .add(ring.mul(is(SHAPE.ring)))
    .add(lane.mul(is(SHAPE.lane)));
  m.opacityNode = look.w.mul(shown);
  return m;
}

/** The mesh that shows `sprites`; `sync` sends what they are now. */
function batch(sprites: Sprites) {
  const geometry = new THREE.PlaneGeometry(1, 1);
  const colors = new THREE.InstancedBufferAttribute(sprites.colors, 4);
  const shapes = new THREE.InstancedBufferAttribute(sprites.shapes, 3);
  geometry.setAttribute('fxColor', colors);
  geometry.setAttribute('fxShape', shapes);
  const mesh = new THREE.InstancedMesh(geometry, material(), sprites.capacity);
  mesh.instanceMatrix = new THREE.InstancedBufferAttribute(sprites.matrices, 16);
  const attributes = [mesh.instanceMatrix, colors, shapes];
  for (const a of attributes) a.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false;
  // Over the translucent skins, which write no depth.
  mesh.renderOrder = 1;
  return {
    mesh,
    sync() {
      mesh.count = sprites.count;
      mesh.visible = sprites.count > 0;
      if (mesh.visible) for (const a of attributes) a.needsUpdate = true;
    },
    dispose() {
      geometry.dispose();
      mesh.material.dispose();
      mesh.dispose();
    },
  };
}

interface Props {
  show: EffectShow;
  /** Starts what is new, and tells how many seconds have passed: fewer as an offer stops the pool, 0 while paused. */
  hear: (seconds: number) => number;
  target: Target;
  warning: WarningOf;
  still: boolean;
  ambient?: Ambience;
}

/** Draws a show and, after it, its ambience in the same batch; `RunEffects` plays a run's, the field its own. */
export function Effects({ show, hear, target, warning, still, ambient }: Props) {
  const sprites = useMemo(() => new Sprites(PLACES * MOST_SPRITES + AMBIENT_SPRITES), []);
  const group = useRef<THREE.Group>(null);
  const drawn = useRef<ReturnType<typeof batch>>(null);
  // Made where it is freed: a mesh mounted again after its disposal would write to destroyed buffers.
  useEffect(() => {
    const made = batch(sprites);
    group.current?.add(made.mesh);
    drawn.current = made;
    return () => {
      drawn.current = null;
      made.mesh.removeFromParent();
      made.dispose();
    };
  }, [sprites]);
  useFrame((_, dt) => {
    const seconds = hear(dt);
    show.advance(seconds, warning);
    ambient?.advance(seconds);
    noteLive(show.live);
    show.draw(sprites, target, still);
    ambient?.write(sprites, target, still);
    drawn.current?.sync();
  });
  return <group ref={group} />;
}

interface RunProps {
  session: Session;
  /** The pool's layout: where its vents are. */
  vents: readonly Placed[];
  still: boolean;
}

export function RunEffects({ session, vents, still }: RunProps) {
  const { show, target, warning, hear, ambient } = useMemo(() => {
    const show = new EffectShow();
    const { world, view } = session;
    const target: Target = { x: view.x, z: view.y, radius: world.creature.radius };
    const burst = burstsIn(world);
    const play = (found: ReturnType<typeof cueOf>) => {
      if (found && show.start(...found)) noteEffect(found[0]);
    };
    const hear = (seconds: number) => {
      target.x = view.x;
      target.z = view.y;
      target.radius = world.creature.radius;
      target.vx = view.vx;
      target.vz = view.vy;
      target.top = world.creature.speed;
      for (const e of session.heard) play(cueOf(e, world));
      play(burst());
      return seconds * session.pace;
    };
    return { show, target, warning: warningIn(world), hear, ambient: new Ambience(vents) };
  }, [session, vents]);
  return (
    <>
      <Caustics target={target} still={still} />
      <Effects show={show} hear={hear} target={target} warning={warning} still={still} ambient={ambient} />
    </>
  );
}
