import { MATERIAL_SLOTS } from '@eb/shared/rules/assets';
import { describe, expect, it } from 'vitest';
import { createMaterialLibrary } from './library';
import { GLOW_SLOTS, LOOKS } from './looks';

describe('the material library', () => {
  it('has one material per slot, named after it', () => {
    const lib = createMaterialLibrary();
    expect(Object.keys(lib.slots).sort()).toEqual([...MATERIAL_SLOTS].sort());
    for (const slot of MATERIAL_SLOTS) expect(lib.slots[slot].name).toBe(slot);
    expect(new Set(Object.values(lib.slots)).size).toBe(MATERIAL_SLOTS.length);
    lib.dispose();
  });

  it('drives every glow slot by its own level; a danger is dark until something warns', () => {
    const lib = createMaterialLibrary();
    const glowSlots = MATERIAL_SLOTS.filter((s) => s.startsWith('glow_'));
    expect([...GLOW_SLOTS].sort()).toEqual([...glowSlots].sort());
    for (const slot of GLOW_SLOTS) expect(LOOKS[slot].emissive?.glow).toBe(slot);
    expect(lib.glow.glow_danger.value).toBe(0);
    expect(lib.glow.glow_bio.value).toBe(1);
    lib.dispose();
  });

  it('only the membrane is see-through', () => {
    const lib = createMaterialLibrary();
    expect(MATERIAL_SLOTS.filter((s) => lib.slots[s].transparent)).toEqual(['membrane']);
    lib.dispose();
  });
});
