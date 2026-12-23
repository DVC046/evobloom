// One view of an asset (docs/systems/assets.md#the-sheet), at rest or in a clip's pose; over it the
// floor's cell grid, the declared size as a dashed box, sockets as crosses and node pivots as squares.
import type { BuiltAsset, Vec3 } from '@eb/assetkit';
import { type Image, mix, type Rgb } from './image';
import type { SheetLooks } from './looks';
import type { Pose } from './pose';
import {
  Camera,
  drawLine,
  drawMarker,
  drawSolid,
  Frame,
  type Tri,
  trianglesOf,
  type ViewSpec,
} from './raster';

/** Light from above, a little to the left and towards the camera: the right side stays in shade. */
const LIGHT: Vec3 = (() => {
  const v: Vec3 = [-0.3, 1, 0.5];
  const l = Math.hypot(...v);
  return [v[0] / l, v[1] / l, v[2] / l];
})();
const SUPERSAMPLE = 2;

export type ViewMode = 'solid' | 'wire';

/** A glow slot's facets when it is dark, as a share of its colour. */
const DARK = 0.35;

const MEMBRANE_ALPHA = 0.6;

/** A facet's colour in that light; `glow_danger` lit by `danger` (0 dark, 1 full). */
export function shadeOf(tri: Tri, looks: SheetLooks, danger = 1): Rgb {
  const { color, glow = 0 } = looks.slots[tri.slot];
  const on = tri.slot === 'glow_danger' ? danger : 1;
  const lit =
    0.38 + 0.62 * Math.max(0, tri.normal[0] * LIGHT[0] + tri.normal[1] * LIGHT[1] + tri.normal[2] * LIGHT[2]);
  return mix(mix(0, color, lit * (DARK + (1 - DARK) * on)), color, glow * on);
}

export interface ViewState {
  /** Where a clip puts the nodes (default: at rest). */
  pose?: Pose;
  /** How far `glow_danger` is lit (default 1, so that a sheet shows where it is). */
  danger?: number;
}

/** One view of the asset, `px` square, drawn at twice the size and filtered down. */
export function renderView(
  built: BuiltAsset,
  view: ViewSpec,
  px: number,
  looks: SheetLooks,
  mode: ViewMode = 'solid',
  overlays = true,
  state: ViewState = {},
): Image {
  const [w, h, d] = built.info.size;
  // The declared box stands on the floor; a part's sits where its model is, for its origin is on the socket.
  const { min, max } = built.info.stats.bounds;
  const part = built.info.category === 'part';
  const [cx, cy, cz]: Vec3 = part
    ? [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2]
    : [0, h / 2, 0];
  const radius = Math.max(0.1, 0.5 * Math.hypot(w, h, d) * 1.12);
  const n = px * SUPERSAMPLE;
  const frame = new Frame(new Camera(view, [cx, cy, cz], radius, n, n), looks.ui.panel);
  const { ui } = looks;
  const s = SUPERSAMPLE;

  if (overlays && !part) {
    // The floor: quarter-unit lines, the cell edges (a map cell is 1 u, centred on the origin) stronger.
    const half = Math.ceil((Math.max(w, d) / 2 + 0.25) * 4) / 4;
    for (let k = -half; k <= half + 1e-9; k += 0.25) {
      const edge = Math.abs((((k + 0.5) % 1) + 1) % 1) < 1e-6;
      const style = { alpha: edge ? 0.9 : 0.4, width: s };
      drawLine(frame, [k, 0, -half], [k, 0, half], ui.grid, style);
      drawLine(frame, [-half, 0, k], [half, 0, k], ui.grid, style);
    }
  }
  const tris = trianglesOf(built, state.pose);
  const shade = (tri: Tri): Rgb => {
    const color = shadeOf(tri, looks, state.danger);
    return mode === 'wire' ? mix(ui.panel, color, 0.35) : color;
  };
  drawSolid(
    frame,
    tris.filter((tri) => tri.slot !== 'membrane'),
    shade,
  );
  // The membrane is translucent in the game: its nearest facets over what lies behind them.
  const skin = new Frame(frame.cam, ui.panel);
  drawSolid(
    skin,
    tris.filter((tri) => tri.slot === 'membrane'),
    shade,
  );
  skin.depth.forEach((depth, i) => {
    if (depth >= (frame.depth[i] as number)) return;
    const [px, py] = [i % n, Math.floor(i / n)];
    frame.img.set(px, py, skin.img.get(px, py), MEMBRANE_ALPHA);
    if (mode === 'wire') frame.depth[i] = depth;
  });
  if (mode === 'wire')
    for (const tri of tris)
      for (let k = 0; k < 3; k++)
        drawLine(frame, tri.p[k] as Vec3, tri.p[(k + 1) % 3] as Vec3, ui.text, {
          width: s,
          occlude: true,
          bias: radius * 0.01,
        });
  if (overlays) {
    const x = w / 2;
    const z = d / 2;
    const corners: Vec3[] = [
      [cx - x, 0, cz - z],
      [cx + x, 0, cz - z],
      [cx + x, 0, cz + z],
      [cx - x, 0, cz + z],
    ];
    for (let k = 0; k < 4; k++) {
      const a = corners[k] as Vec3;
      const b = corners[(k + 1) % 4] as Vec3;
      const style = { alpha: 0.85, width: s, dash: 6 * s };
      const top = (p: Vec3): Vec3 => [p[0], cy + h / 2, p[2]];
      const bottom = (p: Vec3): Vec3 => [p[0], cy - h / 2, p[2]];
      drawLine(frame, bottom(a), bottom(b), ui.size, style);
      drawLine(frame, top(a), top(b), ui.size, style);
      drawLine(frame, bottom(a), top(a), ui.size, style);
    }
    for (const { at } of Object.values(built.info.sockets)) drawMarker(frame, at, ui.socket, 'cross', 6 * s);
    for (const at of Object.values(built.info.nodes)) drawMarker(frame, at, ui.pivot, 'square', 5 * s);
  }
  return frame.img.downsample(SUPERSAMPLE);
}
