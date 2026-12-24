// What the pool shows on top, in the dev panel and the replay viewer: reaches and homes.
import { useT } from '../i18n/i18n';
import { Button } from '../ui/kit/kit';
import { useDevView } from './view';

export function ViewButtons() {
  const t = useT();
  const { reaches, homes } = useDevView();
  return (
    <>
      <Button
        aria-pressed={reaches}
        data-testid="dev-reaches"
        onClick={() => useDevView.setState({ reaches: !reaches })}
      >
        {t('ui.dev.reaches')}
      </Button>
      <Button
        aria-pressed={homes}
        data-testid="dev-homes"
        onClick={() => useDevView.setState({ homes: !homes })}
      >
        {t('ui.dev.homes')}
      </Button>
    </>
  );
}
