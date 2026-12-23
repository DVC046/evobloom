// The sheet's colours (docs/systems/assets.md#the-sheet): one flat look per material slot, from the
// client's material library (its numbers, rendering/materials/looks.ts): what a sheet judges is shape,
// size and light, so it leaves out roughness, the membrane's rim and the glows' levels.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { MATERIAL_SLOTS, type MaterialSlot } from '@eb/shared/rules/assets';
import { mix, type Rgb } from './image';
import { REPO } from './paths';

export interface SlotLook {
  color: Rgb;
  /** How far it shines by itself, 0 (matte) to 1. */
  glow?: number;
}

export interface SheetLooks {
  slots: Record<MaterialSlot, SlotLook>;
  ui: Record<
    'background' | 'panel' | 'text' | 'label' | 'grid' | 'size' | 'socket' | 'pivot' | 'ok' | 'problem',
    Rgb
  >;
}

const RENDERING = join(REPO, 'apps', 'client', 'src', 'rendering');
const load = (...path: string[]) => import(pathToFileURL(join(RENDERING, ...path)).href);

/** What the sheet reads of the client's `Look`. */
interface ClientLook {
  color: Rgb;
  emissive?: { strength: number };
}

/** The strength of light at which a slot would shine fully on a sheet; the client's strongest is 0.9. */
const FULL_GLOW = 1.5;

export async function loadSheetLooks(): Promise<SheetLooks> {
  const { SCENE } = (await load('palette.ts')) as { SCENE: Record<string, Rgb> };
  const { LOOKS } = (await load('materials', 'looks.ts')) as { LOOKS: Record<MaterialSlot, ClientLook> };
  const c = (name: string): Rgb => {
    const v = SCENE[name];
    if (v === undefined) throw new Error(`the palette has no '${name}'`);
    return v;
  };
  const slot = ({ color, emissive }: ClientLook): SlotLook => ({
    color,
    ...(emissive && { glow: Math.min(1, emissive.strength / FULL_GLOW) }),
  });
  return {
    slots: Object.fromEntries(MATERIAL_SLOTS.map((s) => [s, slot(LOOKS[s])])) as SheetLooks['slots'],
    ui: {
      background: c('deep'),
      panel: mix(c('deep'), c('water'), 0.6),
      text: c('surface'),
      label: mix(c('surface'), c('water'), 0.45),
      grid: c('rock'),
      size: c('energy'),
      socket: c('danger'),
      pivot: c('rare'),
      ok: c('algae'),
      problem: c('danger'),
    },
  };
}
