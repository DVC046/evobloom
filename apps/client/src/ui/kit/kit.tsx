// The kit's pieces (docs/adr/0011-ui-membrane-and-abyss.md). Presentational only: no text
// of their own (callers pass translated strings), no state beyond what a control needs. Every piece
// is shown in the gallery (`/?gallery`).
import {
  type ButtonHTMLAttributes,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  useId,
} from 'react';
import { amount, cx, percent } from './format';
import { Icon, type IconName } from './icons';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'quiet';
  /** Fills its row: the one primary action of a screen. */
  wide?: boolean;
  icon?: IconName;
};

export function Button({ variant = 'secondary', wide, icon, className, children, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      className={cx('eb-button', `eb-button--${variant}`, wide && 'eb-button--wide', className)}
      {...rest}
    >
      {icon ? <Icon name={icon} size={20} /> : null}
      {children}
    </button>
  );
}

type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { icon: IconName; label: string };

/** A square, icon-only button; `label` is its accessible name. */
export function IconButton({ icon, label, className, ...rest }: IconButtonProps) {
  return (
    <button type="button" className={cx('eb-icon-button', className)} aria-label={label} {...rest}>
      <Icon name={icon} />
    </button>
  );
}

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cx('eb-panel', className)}>{children}</div>;
}

interface ChipProps {
  icon: IconName;
  value: number;
  /** With a target the chip shows progress and lights up when met. */
  target?: number;
  tone?: 'warn';
  label: string;
}

/** An icon and a number: a currency, a count, a goal and its progress. */
export function Chip({ icon, value, target, tone, label }: ChipProps) {
  const met = target !== undefined && value >= target;
  return (
    <span
      className={cx('eb-chip', met && 'eb-chip--met', tone === 'warn' && 'eb-chip--warn')}
      role="img"
      aria-label={label}
    >
      <Icon name={icon} size={18} />
      <span>{amount(value)}</span>
      {target !== undefined ? <span className="eb-chip-target">{`/ ${target}`}</span> : null}
      {target !== undefined ? (
        <span
          className="eb-chip-bar"
          style={{ transform: `scaleX(${Math.min(1, value / Math.max(1, target))})` }}
        />
      ) : null}
    </span>
  );
}

interface MeterProps {
  label: string;
  value: number;
  max: number;
  tone?: 'health' | 'evolution' | 'danger';
}

export function Meter({ label, value, max, tone }: MeterProps) {
  return (
    <div className={cx('eb-meter', tone && `eb-meter--${tone}`)}>
      <div className="eb-meter-head">
        <span>{label}</span>
        <span>{`${value} / ${max}`}</span>
      </div>
      {/* biome-ignore lint/a11y/useSemanticElements: a native meter cannot carry the kit's track and fill */}
      <div
        className="eb-meter-track"
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-valuenow={value}
      >
        <div className="eb-meter-fill" style={{ inlineSize: percent(value, max) }} />
      </div>
    </div>
  );
}

interface RingProps {
  label: string;
  value: number;
  max: number;
  icon: IconName;
}

/** A meter as a ring round an icon, filling clockwise from the top. */
export function Ring({ label, value, max, icon }: RingProps) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a native meter cannot be a ring
    <div
      className="eb-ring"
      role="meter"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
    >
      <svg viewBox="0 0 44 44" aria-hidden="true">
        <circle cx="22" cy="22" r="19" />
        <circle
          className="eb-ring-fill"
          cx="22"
          cy="22"
          r="19"
          pathLength="100"
          style={{ strokeDasharray: `${Number.parseInt(percent(value, max), 10)} 100` }}
        />
      </svg>
      <Icon name={icon} size={20} />
    </div>
  );
}

interface ToggleProps {
  label: string;
  checked: boolean;
  onChange(checked: boolean): void;
}

export function Toggle({ label, checked, onChange }: ToggleProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      className="eb-toggle"
      onClick={() => onChange(!checked)}
    >
      <span>{label}</span>
      <span className="eb-toggle-track">
        <span className="eb-toggle-thumb" />
      </span>
    </button>
  );
}

interface OptionProps {
  label: string;
  checked: boolean;
  onSelect(): void;
}

/** Which way an arrow goes in a single choice: right and down to the next one. */
const ARROWS: Readonly<Record<string, number>> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

interface OptionGroupProps {
  /** The id of its label. */
  labelledBy: string;
  /** Side by side where they fit. */
  row?: boolean;
  children: ReactNode;
}

/** The options of a single choice: Tab comes to the chosen one, the arrows choose the next, round the ends. */
export function OptionGroup({ labelledBy, row, children }: OptionGroupProps) {
  const move = (e: KeyboardEvent<HTMLElement>) => {
    const by = ARROWS[e.key];
    if (by === undefined) return;
    e.preventDefault();
    const options = [...e.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]')];
    const at = options.findIndex((o) => o === document.activeElement);
    const next = options[(at + by + options.length) % options.length];
    next?.focus();
    next?.click();
  };
  return (
    <div
      className={cx('eb-options', row && 'eb-options--row')}
      role="radiogroup"
      aria-labelledby={labelledBy}
      onKeyDown={move}
    >
      {children}
    </div>
  );
}

/** One choice of a single-choice list (wrap them in an `OptionGroup`). */
export function Option({ label, checked, onSelect }: OptionProps) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: a 48 px row with its own mark; a native radio cannot be styled into one
    <button
      type="button"
      role="radio"
      aria-checked={checked}
      tabIndex={checked ? 0 : -1}
      className="eb-option"
      onClick={onSelect}
    >
      <span>{label}</span>
      <span className="eb-option-mark" />
    </button>
  );
}

interface ChoicesProps<T extends string | null> {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange(value: T): void;
}

/** A labelled single choice: its options side by side where they fit. */
export function Choices<T extends string | null>({ label, options, value, onChange }: ChoicesProps<T>) {
  const id = useId();
  return (
    <div className="eb-field">
      <p id={id}>{label}</p>
      <OptionGroup row labelledBy={id}>
        {options.map((o) => (
          <Option
            key={String(o.value)}
            label={o.label}
            checked={o.value === value}
            onSelect={() => onChange(o.value)}
          />
        ))}
      </OptionGroup>
    </div>
  );
}

interface SliderProps {
  label: string;
  /** 0 to 100. */
  value: number;
  step?: number;
  onChange(value: number): void;
}

/** A share in percent, by thumb, mouse or arrow keys. */
export function Slider({ label, value, step = 10, onChange }: SliderProps) {
  const shown = percent(value, 100);
  return (
    <label className="eb-field">
      <span className="eb-slider-head">
        <span>{label}</span>
        <span aria-hidden="true">{shown}</span>
      </span>
      <input
        type="range"
        className="eb-slider"
        min={0}
        max={100}
        step={step}
        value={value}
        aria-valuetext={shown}
        style={{ '--eb-share': shown } as CSSProperties}
        onChange={(e) => onChange(e.currentTarget.valueAsNumber)}
      />
    </label>
  );
}

/** A titled group of settings. */
export function Group({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className="eb-panel eb-stack" aria-labelledby={id}>
      <h3 className="eb-label" id={id}>
        {title}
      </h3>
      {children}
    </section>
  );
}

export type FamilyName = 'mobility' | 'defense' | 'absorption' | 'sensory' | 'energy' | 'symbiosis';

interface MutationCardProps {
  family: FamilyName;
  rarity: 'common' | 'uncommon' | 'rare';
  /** The rarity in words. */
  rarityLabel: string;
  name: string;
  /** The one line of its primary effect. */
  blurb: string;
  /** The rank it would reach (I, II, III); absent for a new mutation. */
  rank?: string;
  /** The picture of its part on the Blob (pictures/index.ts), framed like a microscope slide. */
  picture?: string | undefined;
  /** What it changes, in one line of numbers ("Speed +12%"). */
  change?: string | undefined;
  /** The synergy it would open, in words ("Opens Living Fortress"). */
  opens?: string | undefined;
  selected: boolean;
  onSelect(): void;
}

/** One mutation of the offer: its family's colour and icon, its rarity, name and one-line effect. */
export function MutationCard({
  family,
  rarity,
  rarityLabel,
  name,
  blurb,
  rank,
  picture,
  change,
  opens,
  selected,
  onSelect,
}: MutationCardProps) {
  return (
    <button
      type="button"
      className={cx(
        'eb-card',
        `eb-card--${family}`,
        `eb-card--${rarity}`,
        picture && 'eb-card--pictured',
        opens && 'eb-card--opens',
      )}
      aria-pressed={selected}
      onClick={onSelect}
    >
      <span className="eb-card-head">
        <Icon name={family} />
        {change ? <span className="eb-card-change">{change}</span> : null}
        <span className="eb-card-rarity">{rarityLabel}</span>
        {rank ? <span className="eb-card-rank">{rank}</span> : null}
      </span>
      {picture ? (
        <span className="eb-card-slide">
          <img src={picture} alt="" width={64} height={64} draggable={false} />
        </span>
      ) : null}
      <span className="eb-card-name">{name}</span>
      <span className="eb-card-hint">{blurb}</span>
      {opens ? (
        <span className="eb-card-opens">
          <Icon name="discovery" size={16} />
          {opens}
        </span>
      ) : null}
    </button>
  );
}
