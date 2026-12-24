// The in-house line icons (docs/game/compendium/ui-and-audio.md#icons): a 24 px grid, a 1.75 px
// stroke, round joins, `currentColor`. The set grows with the interface: a family's icon is the same
// wherever the family shows; a mutation's is named by its id.
import type { ReactNode } from 'react';

const ICONS = {
  // The mutation families (docs/game/04-mutations.md#families)
  mobility: (
    <>
      <path d="M4 12c3-4 6-4 9 0s6 4 7 0" />
      <path d="M17 8l3 4-3 4" />
    </>
  ),
  defense: (
    <>
      <path d="M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z" />
      <path d="M9 11.5l2 2 4-4" />
    </>
  ),
  absorption: (
    <>
      <circle cx="12" cy="12" r="3.5" />
      <path d="M12 3v3" />
      <path d="M12 18v3" />
      <path d="M3 12h3" />
      <path d="M18 12h3" />
      <path d="M5.6 5.6l2.1 2.1" />
      <path d="M16.3 16.3l2.1 2.1" />
    </>
  ),
  sensory: (
    <>
      <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z" />
      <circle cx="12" cy="12" r="2.5" />
    </>
  ),
  energy: <path d="M13 3L5 13h6l-1 8 8-10h-6z" />,
  symbiosis: (
    <>
      <circle cx="9" cy="12" r="5" />
      <circle cx="15" cy="12" r="5" />
    </>
  ),
  // The mutations, by id: the part on a body (pictures/index.ts names them; a test holds one per mutation)
  propulsion_tail: (
    <>
      <circle cx="15.5" cy="12" r="5" />
      <path d="M10.5 12c-1.5-2.5-3-2.5-4.25 0S3.5 14.5 2 12" />
    </>
  ),
  reinforced_membrane: (
    <>
      <path d="M12 3l7.8 4.5v9L12 21l-7.8-4.5v-9z" />
      <path d="M12 8l3.5 2v4L12 16l-3.5-2v-4z" />
    </>
  ),
  absorption_pores: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="9" cy="10" r="1.5" />
      <circle cx="15" cy="9.5" r="1.25" />
      <circle cx="12.5" cy="15" r="1.75" />
    </>
  ),
  regenerative_cells: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 8v8" />
      <path d="M8 12h8" />
    </>
  ),
  electric_membrane: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M13 6.5L9 12.5h4l-2 5" />
    </>
  ),
  camouflage_skin: (
    <>
      <path d="M12 3.5a8.5 8.5 0 0 1 0 17" />
      <path d="M12 20.5a8.5 8.5 0 0 1 0-17" strokeDasharray="2 3" />
      <circle cx="14.5" cy="9.5" r="1.25" />
      <circle cx="10" cy="14.5" r="1.25" />
    </>
  ),
  // Counts
  health: <path d="M12 20s-7.5-4.5-7.5-10A4.2 4.2 0 0 1 12 7.5 4.2 4.2 0 0 1 19.5 10c0 5.5-7.5 10-7.5 10z" />,
  evolution: (
    <>
      <path d="M12 21c-4.5 0-7-3-7-6.5C5 9 12 3 12 3s7 6 7 11.5c0 3.5-2.5 6.5-7 6.5z" />
      <path d="M12 17v-6" />
      <path d="M9.5 13.5L12 11l2.5 2.5" />
    </>
  ),
  insight: (
    <>
      <path d="M9 18h6" />
      <path d="M10 21h4" />
      <path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" />
    </>
  ),
  discovery: (
    <>
      <path d="M12 3l2.2 5.6L20 9.3l-4.4 3.9 1.3 5.8L12 16l-4.9 3 1.3-5.8L4 9.3l5.8-.7z" />
    </>
  ),
  warning: (
    <>
      <path d="M12 4l9 16H3z" />
      <path d="M12 10v4" />
      <path d="M12 17v.1" />
    </>
  ),
  objective: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="12" r="1" />
    </>
  ),
  // Places
  archive: (
    <>
      <path d="M4 5h16v4H4z" />
      <path d="M5 9v10h14V9" />
      <path d="M10 13h4" />
    </>
  ),
  research: (
    <>
      <path d="M9 3h6" />
      <path d="M10 3v6l-5 9a2 2 0 0 0 1.7 3h10.6a2 2 0 0 0 1.7-3l-5-9V3" />
      <path d="M7.5 15h9" />
    </>
  ),
  biomes: (
    <>
      <path d="M3 19l5-8 4 5 3-4 6 7z" />
      <circle cx="16.5" cy="6.5" r="2" />
    </>
  ),
  collection: (
    <>
      <circle cx="8" cy="9" r="4" />
      <circle cx="16.5" cy="9.5" r="3" />
      <circle cx="12" cy="17" r="3.5" />
    </>
  ),
  // Actions
  play: <path d="M8 5l11 7-11 7z" />,
  pause: (
    <>
      <path d="M9 5v14" />
      <path d="M15 5v14" />
    </>
  ),
  again: (
    <>
      <path d="M19 12a7 7 0 1 1-2.1-5" />
      <path d="M17.5 3v4.5H13" />
    </>
  ),
  settings: (
    <>
      <path d="M4 7h9" />
      <path d="M19 7h1" />
      <circle cx="16" cy="7" r="2.5" />
      <path d="M4 17h1" />
      <path d="M11 17h9" />
      <circle cx="8" cy="17" r="2.5" />
    </>
  ),
  back: <path d="M15 5l-7 7 7 7" />,
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v6" />
      <path d="M12 7.5v.1" />
    </>
  ),
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof ICONS;
export const ICON_NAMES = Object.keys(ICONS) as IconName[];

export function isIconName(name: string): name is IconName {
  return Object.hasOwn(ICONS, name);
}

export function Icon({ name, size = 24 }: { name: IconName; size?: number }) {
  return (
    <svg
      className="eb-icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {ICONS[name]}
    </svg>
  );
}
