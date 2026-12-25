// The offscreen renderer of the portraits (docs/systems/pool-scene.md#portraits): one small canvas, one light, one
// material library, each model loaded once. A creature is put together from its body and parts for its picture and
// taken apart again; everything stands still, seen from three quarters above on a transparent ground.
import { type AssetManifest, MODELS_URL } from '@eb/pipeline/manifest';
import type { MaterialSlot } from '@eb/shared/rules/assets';
import { FIRST_COLOUR } from '@eb/shared/rules/species';
import type { Socket } from '@eb/shared/schemas';
import * as THREE from 'three/webgpu';
import { createDrive } from '../../game/creature/drive';
import { createFeel } from '../../game/creature/feel';
import { type CreatureModel, loadCreature } from '../../game/creature/model';
import { createPart, type Part } from '../../game/creature/parts';
import { createMaterialLibrary } from '../materials/library';
import { entryOf, loadGlb, loadManifest } from '../models';
import { SCENE } from '../palette';
import { createRenderer } from '../renderer';
import { type Extent, frameOf, sizeShare } from './framing';
import type { CreaturePortrait, PortraitSpec } from './spec';
import type { Drawer } from './studio';

/** Square: twice the size of an Archive card's picture, three times a mutation card's. */
export const PORTRAIT_PX = 192;
/** Pictures a side of a sheet: read back from the graphics card at once, since each read waits for it. */
const SHEET = 4;
/** A slice of drawing before the page gets its turn. */
const SLICE_MS = 12;

/** From above, on the flank and the front. */
const PITCH = (35 * Math.PI) / 180;
const YAW = (125 * Math.PI) / 180;
const FAR = 50;

/** The creature's colours by id. */
const COLOURS: Readonly<Record<string, number>> = { [FIRST_COLOUR]: SCENE.membrane };

/** What `root` covers as seen along the camera's `right` and `up`. */
function extentOf(root: THREE.Object3D, right: THREE.Vector3, up: THREE.Vector3): Extent {
  const e: Extent = { l: Infinity, r: -Infinity, b: Infinity, t: -Infinity };
  const v = new THREE.Vector3();
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    const at = (o.geometry as THREE.BufferGeometry).getAttribute('position');
    for (let i = 0; i < at.count; i++) {
      v.fromBufferAttribute(at, i).applyMatrix4(o.matrixWorld);
      const x = v.dot(right);
      const y = v.dot(up);
      e.l = Math.min(e.l, x);
      e.r = Math.max(e.r, x);
      e.b = Math.min(e.b, y);
      e.t = Math.max(e.t, y);
    }
  });
  return e;
}

const waitFor = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
const yieldToPage = () => waitFor(0);

/** How often, and how far apart, a picture is drawn again while a shader it shares still compiles. */
const READY_TRIES = 60;
const READY_WAIT_MS = 16;

/** A picture's taking: once drawn and copied, the picture comes when its sheet is read. */
type Take = () => Promise<{ picture: Promise<string> }>;

const frustum = new THREE.Frustum();
const viewOf = new THREE.Matrix4();

/** The meshes three must draw for `root` to be whole, one draw call each: those the camera sees (a part's close
 * picture leaves the rest of the creature out of its frame, and three culls it). */
function meshesOf(root: THREE.Object3D, camera: THREE.Camera): number {
  frustum.setFromProjectionMatrix(
    viewOf.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
  );
  let n = 0;
  root.traverseVisible((o) => {
    if (o instanceof THREE.Mesh && (!o.frustumCulled || frustum.intersectsObject(o))) n++;
  });
  return n;
}

/** Up to 16 pictures side by side, read together. */
function createSheet() {
  // A new canvas each: a browser moves one that is read again and again off the graphics card.
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SHEET * PORTRAIT_PX;
  const on = canvas.getContext('2d');
  if (!on) throw new Error('no 2D canvas');
  const waiting: { resolve(url: string): void; reject(error: unknown): void }[] = [];
  const placeOf = (i: number) => [(i % SHEET) * PORTRAIT_PX, Math.floor(i / SHEET) * PORTRAIT_PX] as const;
  return {
    fail(error: unknown) {
      for (const { reject } of waiting) reject(error);
    },
    full: () => waiting.length === SHEET * SHEET,
    /** Copies `from` now; the picture comes once the sheet is read. */
    add(from: HTMLCanvasElement): Promise<string> {
      on.drawImage(from, ...placeOf(waiting.length));
      return new Promise((resolve, reject) => {
        waiting.push({ resolve, reject });
      });
    },
    /** Reads it, and gives each picture to who waits for it, some milliseconds at a time. */
    async read(): Promise<void> {
      const one = document.createElement('canvas');
      one.width = one.height = PORTRAIT_PX;
      const to = one.getContext('2d', { willReadFrequently: true });
      const rows = Math.ceil(waiting.length / SHEET);
      const all = on.getImageData(0, 0, canvas.width, rows * PORTRAIT_PX);
      let since = performance.now();
      for (const [i, { resolve }] of waiting.entries()) {
        const [x, y] = placeOf(i);
        to?.putImageData(all, -x, -y, x, y, PORTRAIT_PX, PORTRAIT_PX);
        // Not `toBlob`: Chrome encodes that in its idle time, which a page at work has little of.
        resolve(one.toDataURL());
        if (performance.now() - since < SLICE_MS) continue;
        await yieldToPage();
        since = performance.now();
      }
    },
  };
}

export async function openDrawer(): Promise<Drawer> {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PORTRAIT_PX;
  const renderer = await createRenderer({ canvas });
  renderer.setPixelRatio(1);
  renderer.setSize(PORTRAIT_PX, PORTRAIT_PX, false);
  renderer.setClearColor(0x000000, 0);
  // As the game's canvas has it (R3F's default).
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  let lost = false;
  const onLost = renderer.onDeviceLost;
  renderer.onDeviceLost = (info) => {
    lost = true;
    onLost.call(renderer, info);
  };

  const library = createMaterialLibrary();
  const { slots } = library;
  const scene = new THREE.Scene();
  const key = new THREE.DirectionalLight(0xffffff, 2.6);
  scene.add(new THREE.HemisphereLight(SCENE.surface, SCENE.siltDark, 1.6), key);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, FAR * 2);
  camera.position
    .set(Math.sin(YAW) * Math.cos(PITCH), Math.sin(PITCH), -Math.cos(YAW) * Math.cos(PITCH))
    .multiplyScalar(FAR);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();
  const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
  const up = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1);
  key.position.copy(camera.position).normalize().addScaledVector(up, 1).addScaledVector(right, -0.6);
  // What a frame draws with nothing in it (the tone mapping's pass): a picture is whole at that and one call a mesh.
  renderer.render(scene, camera);
  const overhead = renderer.info.render.drawCalls;

  const abort = new AbortController();
  const { signal } = abort;
  const owned: { dispose(): void }[] = [];
  /** What loads after the drawer closed goes at once. */
  const own = <T extends { dispose(): void }>(thing: T): T => {
    if (signal.aborted) {
      thing.dispose();
      signal.throwIfAborted();
    }
    owned.push(thing);
    return thing;
  };
  const loads = new Map<string, Promise<unknown>>();
  const once = <T>(id: string, load: () => Promise<T>): Promise<T> => {
    let coming = loads.get(id) as Promise<T> | undefined;
    if (!coming) {
      coming = load();
      loads.set(id, coming);
      coming.catch(() => loads.delete(id));
    }
    return coming;
  };
  const manifest = (): Promise<AssetManifest> => once('manifest', () => loadManifest(signal));

  /** Builds what a model draws with off the page's thread, all at once: one by one at its picture takes far longer. */
  const compiled = async (root: THREE.Object3D) => {
    await renderer.compileAsync(root, camera, scene);
    signal.throwIfAborted();
  };

  const body = (asset: string): Promise<CreatureModel> =>
    once(`body:${asset}`, async () => {
      const model = own(await loadCreature(asset, slots, signal));
      model.pose(createFeel(0));
      await compiled(model.root);
      return model;
    });

  const part = (of: string, asset: string, socket: Socket): Promise<Part> =>
    once(`part:${of}:${asset}`, async () => {
      const [{ skin }, m] = await Promise.all([body(of), manifest()]);
      const entry = entryOf(m, asset);
      const { scene, animations } = await loadGlb(`${MODELS_URL}${entry.models[0]?.file}`, signal);
      const made = own(createPart(asset, socket, { scene, animations, entry }, { slots, skin }));
      made.pose(0, true, createDrive());
      await compiled(made.root);
      return made;
    });

  const model = (asset: string): Promise<THREE.Object3D> =>
    once(`model:${asset}`, async () => {
      const entry = entryOf(await manifest(), asset);
      const { scene: root } = await loadGlb(`${MODELS_URL}${entry.models[0]?.file}`, signal);
      const geometries: THREE.BufferGeometry[] = [];
      root.traverse((o) => {
        if (!(o instanceof THREE.Mesh)) return;
        const named = o.material as THREE.Material;
        o.material = slots[named.name as MaterialSlot];
        named.dispose();
        geometries.push(o.geometry);
      });
      own({
        dispose: () => {
          for (const g of geometries) g.dispose();
        },
      });
      await compiled(root);
      return root;
    });

  let sheet: ReturnType<typeof createSheet> | null = null;
  const readSheet = () => {
    const done = sheet;
    sheet = null;
    done?.read().catch(done.fail);
  };

  /** Draws `root` alone, and copies the canvas before the page can clear it. three leaves out of the frame a mesh
   * whose shader is still compiling for another model (a cached pipeline is shared, and `compileAsync` waits only for
   * the ones it began): such a picture is drawn again, a frame later, until every mesh is in. The Spore Drifter and
   * the Basic Predator came out empty in the Archive so (M5.B2). */
  async function shoot(
    root: THREE.Object3D,
    share: number,
    close: THREE.Object3D | null,
  ): Promise<{ picture: Promise<string> }> {
    if (lost) throw new Error('the portraits lost their 3D context');
    scene.add(root);
    try {
      root.updateMatrixWorld(true);
      const { x, y, half } = frameOf(
        extentOf(root, right, up),
        share,
        close ? extentOf(close, right, up) : null,
      );
      camera.left = x - half;
      camera.right = x + half;
      camera.bottom = y - half;
      camera.top = y + half;
      camera.updateProjectionMatrix();
      const calls = overhead + meshesOf(root, camera);
      for (let tries = 1; ; tries++) {
        renderer.info.reset();
        renderer.render(scene, camera);
        if (renderer.info.render.drawCalls >= calls || tries >= READY_TRIES) break;
        await waitFor(READY_WAIT_MS);
        signal.throwIfAborted();
        if (lost) throw new Error('the portraits lost their 3D context');
      }
      sheet ??= createSheet();
      const picture = sheet.add(canvas);
      if (sheet.full()) readSheet();
      return { picture };
    } finally {
      scene.remove(root);
    }
  }

  async function creature(spec: CreaturePortrait): Promise<Take> {
    const [base, ...parts] = await Promise.all([
      body(spec.body),
      ...spec.parts.map((p) => part(spec.body, p.asset, p.socket)),
    ]);
    return async () => {
      base.skin.color.setHex(COLOURS[spec.colour ?? FIRST_COLOUR] ?? SCENE.membrane);
      parts.forEach((p, i) => {
        p.rank(spec.parts[i]?.rank ?? 1);
        (base.root.getObjectByName(`socket_${p.socket}`) ?? base.root).add(p.root);
      });
      try {
        const close = parts.find((p) => p.asset === spec.focus)?.root ?? null;
        return await shoot(base.root, sizeShare(spec.sizeClass), close);
      } finally {
        for (const p of parts) p.root.removeFromParent();
      }
    };
  }

  // The models load together; the pictures are taken one after the other, some milliseconds at a time.
  let line: Promise<unknown> = Promise.resolve();
  let since = 0;
  let inside = 0;
  const inLine = (take: Take): Promise<string> => {
    let picture: Promise<string> | undefined;
    inside++;
    const turn = line.then(async () => {
      if (performance.now() - since > SLICE_MS) {
        await yieldToPage();
        since = performance.now();
      }
      signal.throwIfAborted();
      ({ picture } = await take());
    });
    // The last in line has nobody to wait for: its sheet is read as it is.
    line = turn
      .catch(() => {})
      .then(() => {
        if (--inside === 0) readSheet();
      });
    return turn.then(() => picture as Promise<string>);
  };

  return {
    async draw(spec: PortraitSpec) {
      if (spec.kind === 'creature') return inLine(await creature(spec));
      const root = await model(spec.asset);
      return inLine(() => shoot(root, 1, null));
    },
    dispose() {
      abort.abort();
      for (const thing of owned) thing.dispose();
      library.dispose();
      renderer.dispose();
    },
  };
}
