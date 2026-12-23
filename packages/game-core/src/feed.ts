// Feeding (docs/systems/creature.md#feeding): the creature absorbs what it touches, if it may eat it. What it
// may not is passed through: food never stands in the way.
import type { FoodTag, Resource } from '@eb/shared/schemas';
import { PLAYER } from './damage';
import { emit } from './events';
import { bite } from './food/food';
import type { World } from './world';

/** May an eater absorb this? By diet, and an organism only when it is of a smaller size class. */
export function mayEat(
  eater: { readonly diet: readonly FoodTag[]; readonly sizeClass: number },
  food: { readonly food: FoodTag; readonly sizeClass?: number },
): boolean {
  if (!eater.diet.includes(food.food)) return false;
  return food.sizeClass === undefined || food.sizeClass < eater.sizeClass;
}

const found: number[] = [];

/** A bite of each food in reach. */
function feedOnFood(world: World): void {
  const { creature: c, food, step } = world;
  const reach = c.radius + c.feedRadius;
  for (const i of food.grid.near(c.x, c.y, reach + food.largest, found)) {
    if (food.left[i] === 0 || (food.ready[i] as number) > step) continue;
    const kind = food.kinds[i] as Resource;
    if (!mayEat(c, kind)) continue;
    const x = food.x[i] as number;
    const y = food.y[i] as number;
    const dx = x - c.x;
    const dy = y - c.y;
    const touch = reach + kind.radius;
    if (dx * dx + dy * dy > touch * touch) continue;

    const { energy, biomass: eaten } = bite(food, i, step);
    const biomass = eaten * c.growth;
    c.biomass += biomass;
    c.energy += energy;
    if (kind.bias) world.bias = kind.bias;
    const left = food.left[i] as number;
    emit(world, { type: 'fed', x, y, food: i, id: kind.id, tag: kind.food, biomass, left });
    if (energy > 0) emit(world, { type: 'energy_collected', x, y, amount: energy, total: c.energy });
  }
}

/** Every organism in reach that it may eat, whole. */
function feedOnOrganisms(world: World): void {
  const { creature: c } = world;
  for (const o of world.organisms) {
    if (o.health <= 0 || !mayEat(c, o)) continue;
    const { x, y, who, id, food: tag } = o;
    const dx = x - c.x;
    const dy = y - c.y;
    const touch = c.radius + c.feedRadius + o.radius;
    if (dx * dx + dy * dy > touch * touch) continue;

    const { energy, bias } = o.kind.yields;
    const biomass = o.kind.yields.biomass * c.growth;
    o.health = 0;
    c.biomass += biomass;
    c.energy += energy;
    if (bias) world.bias = bias;
    emit(world, { type: 'eaten', x, y, who, by: PLAYER, id, tag, biomass });
    if (energy > 0) emit(world, { type: 'energy_collected', x, y, amount: energy, total: c.energy });
  }
}

/** The creature's meal in the contacts. One that died this step eats nothing more. */
export function feed(world: World): void {
  if (world.creature.health <= 0) return;
  feedOnFood(world);
  feedOnOrganisms(world);
}

/** The organisms' meal: whoever seeks food takes a bite of what it touches. */
export function forage(world: World): void {
  const { food, step } = world;
  for (const o of world.organisms) {
    if (o.health <= 0 || !o.kind.behaviours.some((b) => b.kind === 'seek_food')) continue;
    const eater = { diet: o.kind.diet, sizeClass: o.sizeClass };
    for (const i of food.grid.near(o.x, o.y, o.radius + food.largest, found)) {
      const kind = food.kinds[i] as Resource;
      if (food.left[i] === 0 || (food.ready[i] as number) > step || !mayEat(eater, kind)) continue;
      const dx = (food.x[i] as number) - o.x;
      const dy = (food.y[i] as number) - o.y;
      const touch = o.radius + kind.radius;
      if (dx * dx + dy * dy <= touch * touch) bite(food, i, step);
    }
  }
}
