# Lane D · Platform

What keeps the game on a device and lets us prove it: the host seam and the profile, run recording and replays, the
GameDriver and e2e, the balance runner, PWA and performance, metrics, builds, release, and the tools everybody uses. The
Android and desktop shells after the MVP.

**Owns:** `packages/host/**`, `apps/client/src/platform/**`, `apps/collector/**` (M5.D3), `e2e/fixtures/**`,
`tools/scripts/**`, `tools/work/**`, `.github/**`. **Shared hubs:** `package.json` scripts, `tools/validation/src/kinds.ts`,
`e2e/playwright.config.ts`.

**Golden rules that bite here:** local-first (ADR 0006): no server, no account, nothing leaves the device unless the player
opts in. The profile is versioned and migrated, never silently reset (ADR 0023). All input through a schema. Secrets only in
`.env`; never in logs.

**Replays are the backbone** (ADR 0002): a bug is a seed and a log; a playtest is a recorded run; the browser and Node must agree
on every hash. Measure before you optimise.

**Models to look at** (read, never edit): `underkeep/packages/host`, `e2e` and `tools/scripts` (driver, dev:phone, play, release);
`verdant_crown` for the PWA and the Capacitor shell.

**Verify:** unit tests for every op with the unfriendly cases first (old version, corrupt, too large, storage full);
`pnpm e2e smoke`; after a change to scripts: try them in a second clone.

**Docs you keep:** `docs/systems/host.md`, `testing.md`, `tooling.md`, `release.md`; docs/project/setup.md whenever a new
machine would stumble.

**Talks to:** A, whose runs you record and replay (rules version, cost) · C for what the client shows while it saves · the
director for the repository, the static host, the domain and legal texts.
