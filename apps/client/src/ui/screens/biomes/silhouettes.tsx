// The biomes' outlines, each a landscape in one colour. A biome still to come is no content yet (its organisms,
// modules and events come with its milestone): it is only its outline and its name here, and leaves `LOCKED` when its
// data arrives.
import type { ReactNode } from 'react';

export const LOCKED = ['crystal_reaches', 'mycelium_depths', 'thermal_veins', 'mechanical_bloom'] as const;

const SHAPES: Readonly<Record<string, ReactNode>> = {
  // Low mounds, fronds and drifting cells.
  primordial_pools: (
    <>
      <path d="M0 80V64q20-14 44-6t46-2 40 2 30-4v26z" />
      <path d="M34 60q-8-14 0-28 6 14 2 28zM44 60q0-12 10-20 0 14-6 21zM122 58q-6-12 2-24 6 12 2 24z" />
      <circle cx="82" cy="34" r="8" />
      <circle cx="98" cy="22" r="4" />
      <circle cx="68" cy="20" r="3" />
    </>
  ),
  // Leaning shards.
  crystal_reaches: (
    <path d="M0 80V68l18-4 6-30 10-8 6 36 8 2 10-46 12-10 8 56 10 2 8-28 9-6 5 32 8 2 12-40 9 38 21 6v12z" />
  ),
  // Caps on stems.
  mycelium_depths: (
    <path d="M0 80V70h28V44H10q4-22 24-22t24 22H40v26h32V32H50q5-26 29-26t29 26H86v38h30V52h-12q3-16 18-16t18 16h-12v18h32v10z" />
  ),
  // Chimneys with their smoke.
  thermal_veins: (
    <>
      <path d="M0 80V70l22-4 8-30h12l8 30 16 2 10-48h14l10 48 14-2 6-20h10l8 22 22 4v8z" />
      <path d="M34 30q-8-8 0-16 6 8 4 16zM82 14q-6-6 0-12 6 6 3 12zM124 40q-6-7 0-14 6 7 3 14z" />
    </>
  ),
  // Cogs half sunk in the silt.
  mechanical_bloom: (
    <path d="M0 80V70h14l-6-8 8-10-4-10 12-4 3-12 12 3 9-9 9 9 12-3 3 12 12 4-4 10 6 8 12 0 2-8-5-7 8-6 1-10 10 2 8-7 8 7 10-2 1 10 8 6-5 7 4 8H160V80z" />
  ),
};

export function Silhouette({ of }: { of: string }) {
  return (
    <svg className="eb-biome-shape" viewBox="0 0 160 80" aria-hidden="true">
      {SHAPES[of]}
    </svg>
  );
}
