// The sheet's colours (docs/systems/assets.md#the-sheet): one flat look per material slot, from the client's
// scene palette. They stand in for the client's material library, which card M0.C1 builds: what a sheet
// judges is shape, size and light, not the final material.
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { MaterialSlot } from '@eb/shared/rules/assets';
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

const PALETTE = join(REPO, 'apps', 'client', 'src', 'rendering', 'palette.ts');

export async function loadSheetLooks(): Promise<SheetLooks> {
  const { SCENE } = (await import(pathToFileURL(PALETTE).href)) as { SCENE: Record<string, Rgb> };
  const c = (name: string): Rgb => {
    const v = SCENE[name];
    if (v === undefined) throw new Error(`the palette has no '${name}'`);
    return v;
  };
  return {
    slots: {
      membrane: { color: c('membrane') },
      core: { color: c('core'), glow: 0.4 },
      shell: { color: mix(c('surface'), c('silt'), 0.35) },
      flesh: { color: mix(c('membrane'), c('danger'), 0.55) },
      eye: { color: c('surface') },
      eye_dark: { color: c('eye') },
      silt: { color: c('silt') },
      rock: { color: c('rock') },
      rock_dark: { color: c('rockDark') },
      algae: { color: c('algae') },
      crystal: { color: mix(c('surface'), c('energy'), 0.45), glow: 0.2 },
      spore: { color: mix(c('energy'), c('siltDark'), 0.5) },
      biomech: { color: mix(c('rock'), c('glowBio'), 0.3) },
      glow_bio: { color: c('glowBio'), glow: 0.6 },
      glow_energy: { color: c('energy'), glow: 0.6 },
      glow_danger: { color: c('danger'), glow: 0.6 },
      glow_rare: { color: c('rare'), glow: 0.6 },
    },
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
