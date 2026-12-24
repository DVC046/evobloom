// Events out (docs/systems/simulation.md#events): what happened in one step, for rendering, sound, the HUD
// and the results. They read events and state and never write back. The buffer is emptied at the start of
// every step. A system that emits a new kind adds it to `SimEvent` here (one entry each).
import type { DiscoveryKind, EndReason, FoodTag, ModuleRole } from '@eb/shared/schemas';
import type { ObjectiveStep } from './objective';
import type { World } from './world';

/** Why a run ended (@eb/shared's summary): the objective is done, the creature dissolved, or the player gave up. */
export type { EndReason };

/** Every event carries its step and its place (u). */
interface At {
  readonly step: number;
  readonly x: number;
  readonly y: number;
}

export type SimEvent = At &
  (
    | { readonly type: 'run_ended'; readonly reason: EndReason }
    /** A step of the objective is done, at the creature's place; `index` counts from 0. */
    | { readonly type: 'objective_step'; readonly index: number; readonly kind: ObjectiveStep['kind'] }
    /** The creature's centre came into a module, the start's included; `place` is its index in `map.modules`. */
    | {
        readonly type: 'module_entered';
        readonly place: number;
        readonly id: string;
        readonly role: ModuleRole;
      }
    /** A bite, at the food's place; `food` is its index in `world.food`, `left` the bites that remain. */
    | {
        readonly type: 'fed';
        readonly food: number;
        readonly id: string;
        readonly tag: FoodTag;
        readonly biomass: number;
        readonly left: number;
      }
    /** `by` absorbed the organism `who` whole, at the eaten one's place; `id` and `tag` are the eaten one's. */
    | {
        readonly type: 'eaten';
        readonly who: number;
        readonly by: number;
        readonly id: string;
        readonly tag: FoodTag;
        readonly biomass: number;
      }
    /** `from` divided: its other half is the new organism `who`, at its own place. */
    | { readonly type: 'divided'; readonly who: number; readonly from: number; readonly id: string }
    /** Evolution energy from a meal, at the food's place; `total` is the run's so far. */
    | { readonly type: 'energy_collected'; readonly amount: number; readonly total: number }
    /** The creature reached a size class, at its own place. */
    | { readonly type: 'grew'; readonly sizeClass: number }
    /** An offer opened, at the creature's place: the `evolution`th, from 1. The run waits for a frame that chooses. */
    | {
        readonly type: 'evolution_ready';
        readonly evolution: number;
        readonly cards: readonly { readonly id: string; readonly rank: number }[];
      }
    /** The open offer was drawn again, at the creature's place: its new cards. The run still waits. */
    | {
        readonly type: 'offer_rerolled';
        readonly cards: readonly { readonly id: string; readonly rank: number }[];
      }
    /** The creature grew a mutation, or this rank of one it had, at its own place. */
    | { readonly type: 'mutated'; readonly id: string; readonly rank: number }
    /** A synergy of the creature's mutations turned on, after the `mutated` that completed it, at its own place. */
    | { readonly type: 'synergy_on'; readonly id: string }
    /**
     * An attack warns, at the biter's place: its circle (`radius`) will lunge `reach` u along `angle` after
     * `steps`. `who` is an organism's index; in the next two it may be `PLAYER`. What swells to burst warns with
     * `reach` 0 and its cloud's `radius` (organisms/spores.ts).
     */
    | {
        readonly type: 'warning_started';
        readonly who: number;
        readonly id: string;
        readonly angle: number;
        readonly radius: number;
        readonly reach: number;
        readonly steps: number;
      }
    /** What `who` (`id` its content id) swelled to burst left a cloud at its place, `radius` u round it, for `steps`. */
    | {
        readonly type: 'spore_burst';
        readonly who: number;
        readonly id: string;
        readonly radius: number;
        readonly steps: number;
      }
    /** `who` lost health to `by` (its content id is `id`), at its own place; `angle` points away from the hit. */
    | {
        readonly type: 'damaged';
        readonly who: number;
        readonly by: number;
        readonly id: string;
        readonly amount: number;
        readonly left: number;
        readonly angle: number;
      }
    /** The creature got health back (`regen`), at its own place; `left` is what it has now. */
    | { readonly type: 'healed'; readonly amount: number; readonly left: number }
    /** The creature's pulse (`id` its mutation) charges at its place: it goes off in `steps`, `radius` u round its centre. */
    | {
        readonly type: 'pulse_charging';
        readonly id: string;
        readonly radius: number;
        readonly steps: number;
      }
    /** The pulse went off at the creature's place, `radius` u round its centre; `touched` organisms took it. */
    | { readonly type: 'pulse_fired'; readonly id: string; readonly radius: number; readonly touched: number }
    /** A burst left a charge (`id` its synergy) at this place, `radius` u round it, for `steps`. */
    | {
        readonly type: 'charge_left';
        readonly id: string;
        readonly radius: number;
        readonly steps: number;
      }
    /** A charge went off at its place, on the organism `who`. */
    | { readonly type: 'charge_fired'; readonly id: string; readonly radius: number; readonly who: number }
    /**
     * An event of the pool will begin in `steps`, at this place: a bloom's module, the nearest spot of a surge, where a
     * migration enters. All its places: `world.director.now`. Then its beginning, for `steps`, and its end.
     */
    | { readonly type: 'event_warned'; readonly id: string; readonly steps: number }
    | { readonly type: 'event_started'; readonly id: string; readonly steps: number }
    | { readonly type: 'event_ended'; readonly id: string }
    /** `who` has no health left; `by` and `id` as in `damaged`. */
    | { readonly type: 'died'; readonly who: number; readonly by: number; readonly id: string }
    /**
     * The run met something for the first time (discover.ts): an organism seen or eaten, a mutation grown, a synergy
     * turned on, an event lived through, rare food absorbed; at what it met, or the creature's place. Once a run each.
     */
    | { readonly type: 'discovered'; readonly kind: DiscoveryKind; readonly id: string }
  );

/** A SimEvent without its step: `emit` stamps the current one. */
export type EventInput = SimEvent extends infer E ? (E extends SimEvent ? Omit<E, 'step'> : never) : never;

export function emit(world: World, event: EventInput): void {
  world.events.push({ ...event, step: world.step });
}

/** Ends the run at a place: the step that calls it finishes, and later steps change nothing. */
export function endRun(world: World, reason: EndReason, x: number, y: number): void {
  if (world.ended !== null) return;
  world.ended = reason;
  emit(world, { type: 'run_ended', reason, x, y });
}
