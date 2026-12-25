// Installing the web build (docs/systems/client.md#offline): Chrome, Edge and Android offer a prompt
// the page keeps for the Settings row; Safari on iPhone and iPad installs from its Share menu, which the
// row explains; an installed game says so. The shells (after the MVP) are installed already.
import { create } from 'zustand';
import { isNative } from './platform';

/** `prompt`: the browser's own prompt is ready · `manual`: Share, then Add to Home Screen · `installed` · `none`. */
export type InstallState = 'prompt' | 'manual' | 'installed' | 'none';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export interface InstallEnv {
  native: boolean;
  /** The page runs as an installed app. */
  standalone: boolean;
  userAgent: string;
  platform: string;
  maxTouchPoints: number;
}

/** What the row can do before the browser has said anything. */
export function installStateOf(env: InstallEnv): InstallState {
  if (env.native || env.standalone) return 'installed';
  // An iPad says it is a Mac, one with a touch screen.
  const apple =
    /iPad|iPhone|iPod/.test(env.userAgent) || (env.platform === 'MacIntel' && env.maxTouchPoints > 1);
  return apple ? 'manual' : 'none';
}

function envOfThisPage(): InstallEnv {
  const nav = globalThis.navigator as (Navigator & { standalone?: boolean }) | undefined;
  return {
    native: isNative,
    standalone:
      globalThis.matchMedia?.('(display-mode: standalone)').matches === true || nav?.standalone === true,
    userAgent: nav?.userAgent ?? '',
    platform: nav?.platform ?? '',
    maxTouchPoints: nav?.maxTouchPoints ?? 0,
  };
}

export const useInstall = create<{ state: InstallState }>(() => ({ state: installStateOf(envOfThisPage()) }));

let prompt: BeforeInstallPromptEvent | null = null;

/** Keeps the browser's prompt for the row instead of its own banner; from the start, before it fires. */
export function watchInstall(target: EventTarget = globalThis): void {
  target.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    prompt = e as BeforeInstallPromptEvent;
    useInstall.setState({ state: 'prompt' });
  });
  target.addEventListener('appinstalled', () => {
    prompt = null;
    useInstall.setState({ state: 'installed' });
  });
}

/** Shows the browser's prompt; once only, as browsers allow. */
export async function install(): Promise<void> {
  const shown = prompt;
  if (!shown) return;
  prompt = null;
  await shown.prompt();
  const { outcome } = await shown.userChoice;
  useInstall.setState({ state: outcome === 'accepted' ? 'installed' : 'none' });
}
