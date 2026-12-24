// A species' name, the player's to change (the results and the collection): kept on Enter or on leaving the field,
// Escape takes it back.
import { MAX_SPECIES_NAME } from '@eb/shared/schemas';
import { useRef, useState } from 'react';
import { changeProfile, currentProfile } from '../../../platform/host';
import { nameFrom } from '../results/parts';

interface Props {
  id: string;
  given: string;
  /** The label over the field and the note under it, in words. */
  label: string;
  note: string;
  /** The profile has the new name. */
  onNamed?: () => void;
}

export function SpeciesName({ id, given, label, note, onNamed }: Props) {
  const [name, setName] = useState(given);
  const [typed, setTyped] = useState(given);
  const undone = useRef(false);

  const keep = async () => {
    const others = currentProfile().species.filter((s) => s.id !== id);
    const next = undone.current
      ? name
      : nameFrom(
          typed,
          name,
          others.map((s) => s.name),
        );
    undone.current = false;
    setTyped(next);
    if (next === name) return;
    setName(next);
    await changeProfile((h) => h.renameSpecies(id, next));
    onNamed?.();
  };

  return (
    <>
      <label className="eb-label" htmlFor="species-name">
        {label}
      </label>
      <input
        id="species-name"
        className="eb-name-field"
        data-testid="species-name"
        value={typed}
        maxLength={MAX_SPECIES_NAME}
        autoComplete="off"
        autoCapitalize="words"
        spellCheck={false}
        enterKeyHint="done"
        onChange={(e) => setTyped(e.target.value)}
        onBlur={() => void keep()}
        onKeyDown={(e) => {
          if (e.nativeEvent.isComposing) return;
          if (e.key === 'Escape') {
            // Not the screen's Escape, which leaves it.
            e.stopPropagation();
            undone.current = true;
          }
          if (e.key === 'Escape' || e.key === 'Enter') e.currentTarget.blur();
        }}
      />
      <p className="eb-note">{note}</p>
    </>
  );
}
