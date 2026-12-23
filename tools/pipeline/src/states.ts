// The clips and motions at game distance (docs/systems/assets.md#the-sheet): each as six moments of 64 px
// in black and white, because a state must be told by its outline and its light, never by its colour.
import type { BuiltAsset } from '@eb/assetkit';
import { drawText } from './font';
import { Image } from './image';
import type { SheetLooks } from './looks';
import { poseAt } from './pose';
import { VIEWS } from './raster';
import { renderView } from './view';

export const STATE_PX = 64;
/** The moments shown, as shares of the clip, both ends included: where a clip hands over to the next must match. */
export const STATE_TIMES = [0, 0.2, 0.4, 0.6, 0.8, 1] as const;

/**
 * How far `glow_danger` is lit in a clip (docs/game/11-art-direction.md#the-material-slots): rising over a
 * warning, full in the attack, dark otherwise.
 */
export function dangerGlow(clip: string, t: number): number {
  if (clip === 'warn' || clip === 'swell') return t;
  return clip === 'lunge' || clip === 'bite' || clip === 'burst' ? 1 : 0;
}

/** One moment of a clip or a motion (`t`: a share of it) in black and white, at the game's angle. */
export function renderState(built: BuiltAsset, clip: string, t: number, looks: SheetLooks): Image {
  const pose = poseAt(built, clip, t * lengthOf(built, clip));
  return renderView(built, VIEWS.game, STATE_PX, looks, 'solid', false, {
    pose,
    danger: dangerGlow(clip, t),
  }).grayscale();
}

/** Seconds: 1 for a clip, its period for a motion. */
const lengthOf = (built: BuiltAsset, name: string): number =>
  built.animations.find((a) => a.name === name)?.channels[0]?.times.at(-1) ?? 1;

const LABEL = 20;
const GAP = 8;
const COLUMNS = 2;
const ROW = LABEL + STATE_PX + GAP;

/** The strip's height for an asset (0 when nothing moves). */
export const statesHeight = (built: BuiltAsset): number =>
  built.animations.length ? GAP + Math.ceil(built.animations.length / COLUMNS) * ROW : 0;

/** Every clip's and motion's moments, two a row. */
export function drawStates(built: BuiltAsset, looks: SheetLooks, width: number): Image {
  const strip = new Image(width, statesHeight(built), looks.ui.panel);
  built.animations.forEach(({ name: clip }, i) => {
    const x = GAP + (i % COLUMNS) * Math.floor(width / COLUMNS);
    const y = GAP + Math.floor(i / COLUMNS) * ROW;
    drawText(strip, x, y, clip, looks.ui.label, 2);
    STATE_TIMES.forEach((t, k) => {
      strip.blit(renderState(built, clip, t, looks), x + k * (STATE_PX + GAP), y + LABEL);
    });
  });
  return strip;
}
