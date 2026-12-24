// The research (docs/game/09-progression.md#the-research-of-the-mvp): the Insight there is, each node with its one
// line and its cost, bought on a second press, and the starting adaptation's choice in its node once bought.
import { MUTATIONS, RESEARCH } from '@eb/game-data';
import { adaptationsOf } from '@eb/host';
import type { Research as Node } from '@eb/shared/schemas';
import { useEffect, useRef, useState } from 'react';
import { useFlow } from '../../../app/flow';
import { useT } from '../../../i18n/i18n';
import { changeProfile, currentProfile } from '../../../platform/host';
import { cx } from '../../kit/format';
import { Icon } from '../../kit/icons';
import { Button, Chip, IconButton, Option } from '../../kit/kit';
import { iconOf, orderOf } from './parts';
import './research.css';

interface BuyProps {
  node: Node;
  insight: number;
  asking: boolean;
  onAsk(asking: boolean): void;
  onBuy(): void;
}

/** The cost as a button, then the question it asks before the Insight is spent. */
function Buy({ node, insight, asking, onAsk, onBuy }: BuyProps) {
  const t = useT();
  const { id, cost } = node;
  const name = t(node.name);
  if (insight < cost)
    return (
      <p className="eb-note" data-testid={`missing-${id}`}>
        {t('ui.research.missing', { cost, missing: cost - insight })}
      </p>
    );
  if (!asking)
    return (
      <Button
        icon="insight"
        data-testid={`research-${id}`}
        aria-label={t('ui.research.unlock_label', { name, cost })}
        onClick={() => onAsk(true)}
      >
        {t('ui.research.unlock', { cost })}
      </Button>
    );
  return (
    <div className="eb-stack">
      <p>{t('ui.research.ask', { cost, left: insight - cost })}</p>
      <div className="eb-research-answers">
        <Button variant="primary" data-testid="research-confirm" autoFocus onClick={onBuy}>
          {t('ui.research.confirm')}
        </Button>
        <Button data-testid="research-cancel" onClick={() => onAsk(false)}>
          {t('ui.research.cancel')}
        </Button>
      </div>
    </div>
  );
}

interface AdaptationProps {
  open: readonly string[];
  chosen: string | null;
  onChoose(mutation: string | null): void;
}

/** What each run begins with: one of the mutations the research allows, or nothing. */
function Adaptation({ open, chosen, onChoose }: AdaptationProps) {
  const t = useT();
  const mutations = MUTATIONS.filter((m) => open.includes(m.id));
  const now = mutations.find((m) => m.id === chosen);
  return (
    <div className="eb-stack" data-testid="adaptation">
      <p className="eb-label" id="research-adaptation">
        {t('ui.research.adaptation')}
      </p>
      <div className="eb-options" role="radiogroup" aria-labelledby="research-adaptation">
        <Option label={t('ui.research.bare')} checked={!now} onSelect={() => onChoose(null)} />
        {mutations.map((m) => (
          <Option key={m.id} label={t(m.name)} checked={m === now} onSelect={() => onChoose(m.id)} />
        ))}
      </div>
      {now ? <p className="eb-note">{t(now.blurb)}</p> : null}
    </div>
  );
}

export default function Research() {
  const t = useT();
  const { go, play } = useFlow.getState();
  const [profile, setProfile] = useState(currentProfile);
  const [nodes] = useState(() => orderOf(RESEARCH, profile.research));
  const [asking, setAsking] = useState<string | null>(null);
  const list = useRef<HTMLUListElement>(null);

  /** The button pressed goes away: the keys go on from its node. */
  const focusNode = (id: string) =>
    list.current?.querySelector<HTMLElement>(`[data-node="${id}"]`)?.focus({ preventScroll: true });

  const ask = (id: string, open: boolean) => {
    setAsking(open ? id : null);
    if (!open) focusNode(id);
  };
  const buy = async (node: Node) => {
    focusNode(node.id);
    setAsking(null);
    // Refused (another tab spent the Insight): the profile it answers with shows why.
    setProfile((await changeProfile((h) => h.research(node))).profile);
  };
  const choose = async (mutation: string | null) =>
    setProfile((await changeProfile((h) => h.chooseAdaptation(mutation))).profile);

  useEffect(() => {
    const press = (e: KeyboardEvent) => {
      if (e.code !== 'Escape' || e.repeat) return;
      if (asking === null) return go('title');
      setAsking(null);
      list.current?.querySelector<HTMLElement>(`[data-node="${asking}"]`)?.focus({ preventScroll: true });
    };
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [asking, go]);

  return (
    <section className="eb-screen" data-testid="research">
      <header className="eb-header eb-research-header">
        <IconButton icon="back" label={t('ui.common.back')} data-testid="back" onClick={() => go('title')} />
        <h2>{t('ui.research.title')}</h2>
        <span data-testid="insight" data-insight={profile.insight}>
          <Chip
            icon="insight"
            value={profile.insight}
            label={t('ui.research.insight', { total: profile.insight })}
          />
        </span>
      </header>
      <div className="eb-scroll">
        <p className="eb-note">{t('ui.research.about')}</p>
        <ul className="eb-research-nodes" ref={list}>
          {nodes.map((node) => {
            const bought = profile.research.includes(node.id);
            return (
              <li
                key={node.id}
                className={cx('eb-panel', 'eb-research-node', bought && 'eb-research-node--bought')}
                data-node={node.id}
                data-bought={bought}
                tabIndex={-1}
              >
                <div className="eb-research-head">
                  <Icon name={iconOf(node)} size={28} />
                  <h3>{t(node.name)}</h3>
                  {bought ? <span className="eb-research-done">{t('ui.research.done')}</span> : null}
                </div>
                <p className="eb-note">{t(node.hint)}</p>
                {bought ? null : (
                  <Buy
                    node={node}
                    insight={profile.insight}
                    asking={asking === node.id}
                    onAsk={(open) => ask(node.id, open)}
                    onBuy={() => void buy(node)}
                  />
                )}
                {bought && node.unlocks.kind === 'starting_adaptation' ? (
                  <Adaptation
                    open={adaptationsOf(profile, { mutations: MUTATIONS, research: RESEARCH })}
                    chosen={profile.adaptation}
                    onChoose={(mutation) => void choose(mutation)}
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
      </div>
      <footer className="eb-research-actions">
        <Button variant="primary" wide icon="play" data-testid="play" onClick={play}>
          {t('ui.title.play')}
        </Button>
      </footer>
    </section>
  );
}
