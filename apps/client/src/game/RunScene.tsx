// A run's scene: the session driven by the canvas's frames, the pool, the creature, the camera on it.
import { useFrame, useThree } from '@react-three/fiber';
import { type ReactNode, useCallback, useMemo } from 'react';
import { RunAudio } from '../audio/RunAudio';
import { CameraRig } from '../rendering/camera/CameraRig';
import type { Focus, Followed } from '../rendering/camera/view';
import { RunEffects } from '../rendering/effects/Effects';
import { SCENE } from '../rendering/palette';
import { usePoolKit } from '../rendering/pool/kit';
import type { PoolLayout } from '../rendering/pool/layout';
import { Pool } from '../rendering/pool/Pool';
import { Prepare } from '../rendering/prepare/Prepare';
import { type Lamp, Lights } from '../rendering/scene/Lights';
import { useReducedMotion } from '../settings/motion';
import type { HudFeed } from '../ui/hud/feed';
import { HudDrive } from '../ui/hud/HudDrive';
import { poolPoint } from './aim';
import { Creature } from './creature/Creature';
import { useCreatureModel } from './creature/model';
import { FoodSpots } from './food/Food';
import { GenesisNode } from './organisms/GenesisNode';
import { useLife } from './organisms/life';
import { Organisms } from './organisms/Organisms';
import type { Session } from './session';

interface DriveProps {
  session: Session;
  followed: Followed;
  focus: Focus;
  /** True until the scene's shaders are prepared: the run waits, its view is set. */
  held: { current: boolean };
}

/** Before everything that reads the view: frame callbacks run in the order they are mounted. */
function Drive({ session, followed, focus, held }: DriveProps) {
  const get = useThree((s) => s.get);
  const aim = useMemo(
    () => (clientX: number, clientY: number) => {
      // The camera stands nowhere yet before its first frame.
      if (focus.reach === 0) return null;
      const { camera, size } = get();
      const { x, y, radius } = session.world.creature;
      const at = poolPoint(camera, size, clientX, clientY, radius);
      return at && { x: at.x - x, y: at.y - y };
    },
    [get, session, focus],
  );
  useFrame((_, dt) => {
    session.advance(held.current ? 0 : dt, aim);
    const { x, y, vx, vy } = session.view;
    followed.x = x;
    followed.z = y;
    followed.vx = vx;
    followed.vz = vy;
    followed.top = session.world.creature.speed;
  });
  return null;
}

interface Props {
  session: Session;
  layout: PoolLayout;
  hud: HudFeed;
  /** Drawn last, over the pool. */
  children?: ReactNode;
}

export function RunScene({ session, layout, hud, children }: Props) {
  const kit = usePoolKit();
  const model = useCreatureModel(session.world.body.asset);
  const life = useLife(session.world);
  const still = useReducedMotion();
  const focus = useMemo<Focus>(() => ({ x: 0, z: 0, reach: 0 }), []);
  const followed = useMemo<Followed>(() => ({ x: 0, z: 0, vx: 0, vz: 0 }), []);
  const held = useMemo(() => ({ current: true }), []);
  const prepared = useCallback(() => {
    held.current = false;
  }, [held]);
  const lamps = useMemo<[Lamp, Lamp]>(() => {
    const { goal } = session.world.map;
    return [
      { x: 0, y: 0, z: 0, color: SCENE.energy, intensity: 3, distance: 3.5 },
      // Where the Genesis Node will stand: its light is there first.
      { x: goal.x + 0.5, y: 1, z: goal.y + 0.5, color: SCENE.glowBio, intensity: 8, distance: 5 },
    ];
  }, [session]);
  return (
    <>
      <color attach="background" args={[SCENE.water]} />
      <fog attach="fog" args={[SCENE.water, 1, 200]} />
      {/* The run starts when its pool, its creature and all that lives there can be seen. */}
      {kit && model && life ? (
        <>
          <Drive session={session} followed={followed} focus={focus} held={held} />
          <RunAudio session={session} />
          <Creature session={session} model={model} lamp={lamps[0]} still={still} />
          <RunEffects session={session} vents={layout.vents} still={still} />
          <CameraRig
            target={() => followed}
            sizeClass={() => session.world.creature.sizeClass}
            focus={focus}
            still={still}
          />
          <HudDrive session={session} feed={hud} />
          <Lights focus={focus} lamps={lamps} />
          <Pool kit={kit} layout={layout} focus={focus} still={still} />
          <FoodSpots session={session} life={life} still={still} />
          <Organisms session={session} life={life} still={still} />
          <GenesisNode session={session} life={life} still={still} />
          {children}
          {/* Last: the programs of all above are built before the first frame draws them. */}
          <Prepare onPrepared={prepared} />
        </>
      ) : null}
    </>
  );
}
