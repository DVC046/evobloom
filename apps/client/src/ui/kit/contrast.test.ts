// The kit's colours are readable (WCAG 2.2 AA): axe cannot measure text over a gradient or the pool, so the pairs of
// tokens.css are held here, each panel over the brightest thing that may lie under it.
import { describe, expect, it } from 'vitest';

// A client test has no Node types; Vitest gives a stylesheet back empty, also by `?raw`.
// @ts-expect-error node:fs is there at run time
const { readFileSync } = await import('node:fs');
const css: string = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');

type Rgb = readonly [number, number, number];

/** A token's colour and its opacity, through the tokens it names. */
function colour(name: string): { rgb: Rgb; alpha: number } {
  const value = new RegExp(`--eb-${name}:\\s*([^;]+);`).exec(css)?.[1]?.trim() ?? '';
  const named = /^var\(--eb-([\w-]+)\)$/.exec(value);
  if (named?.[1]) return colour(named[1]);
  const hex = /^#([0-9a-f]{6})$/i.exec(value);
  if (hex?.[1]) {
    const n = Number.parseInt(hex[1], 16);
    return { rgb: [n >> 16, (n >> 8) & 255, n & 255], alpha: 1 };
  }
  const parts = /^rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)\)$/.exec(value);
  if (!parts) throw new Error(`--eb-${name} is no colour: "${value}"`);
  return { rgb: [Number(parts[1]), Number(parts[2]), Number(parts[3])], alpha: Number(parts[4]) };
}

const over = (name: string, under: Rgb): Rgb => {
  const { rgb, alpha } = colour(name);
  const mix = (i: 0 | 1 | 2) => rgb[i] * alpha + under[i] * (1 - alpha);
  return [mix(0), mix(1), mix(2)];
};

const luminance = (rgb: Rgb): number => {
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a: Rgb, b: Rgb): number => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number];
  return (high + 0.05) / (low + 0.05);
};

/** The brightest glow of the pool. */
const POOL = colour('bio-300').rgb;
const WORDS = ['text', 'text-dim', 'accent', 'evolution', 'warning', 'rare'];
const FAMILIES = ['mobility', 'defense', 'absorption', 'sensory', 'energy', 'symbiosis'].map(
  (f) => `family-${f}`,
);

describe('the contrast of the tokens', () => {
  for (const word of [...WORDS, ...FAMILIES])
    it(`${word} is read on every surface`, () => {
      const rgb = colour(word).rgb;
      const surfaces = {
        panel: over('panel', POOL),
        'panel-strong': over('panel-strong', POOL),
        'abyss-700': colour('abyss-700').rgb,
      };
      for (const [name, surface] of Object.entries(surfaces))
        expect(contrast(rgb, surface), `${word} on ${name}`).toBeGreaterThanOrEqual(4.5);
    });

  it('words on the accent and on a chosen option are read', () => {
    expect(contrast(colour('text-on-accent').rgb, colour('accent').rgb)).toBeGreaterThanOrEqual(4.5);
    expect(contrast(colour('text').rgb, colour('abyss-600').rgb)).toBeGreaterThanOrEqual(4.5);
  });

  it('the ring of the focus and a switch that is on stand out from what is round them (3 : 1)', () => {
    for (const surface of [colour('abyss-900').rgb, over('panel', POOL)])
      expect(contrast(colour('bio-300').rgb, surface)).toBeGreaterThanOrEqual(3);
    expect(contrast(colour('bio-700').rgb, colour('foam-50').rgb)).toBeGreaterThanOrEqual(3);
  });
});
