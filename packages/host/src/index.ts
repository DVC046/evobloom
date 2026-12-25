// The host seam (docs/systems/host.md): where the game keeps what lasts between runs. The browser keeps
// it on the device (ADR 0006); Capacitor and Electron hosts follow the MVP.
export { ASIDE_KEY, BrowserHost, type KeyStore, OLD_SETTINGS_KEY, PROFILE_KEY } from './browser-host';
export type { Changed, Finished, Host, Loaded, RunSummary, SaveProblem } from './host';
export { MemoryHost } from './memory-host';
export { type Migrated, migrate } from './migrate';
export { type Gains, NO_GAINS, type Recorded, type Refusal } from './ops';
export {
  adaptationsOf,
  isFirstRun,
  type ProfileStart,
  runStartOf,
  type StartContent,
  type StartOptions,
} from './start';
