# Offline and installing

The web build installs and plays without a network (M5.D1, ADR 0009); the shells after the MVP are installed already.

## The service worker

`vite build` writes `sw.js` from `apps/client/src/platform/sw.js` (vite.config.ts, `offlinePlugin`): every file of the build but
the source maps, models too, kept in one cache named after their hash (`evobloom-<12 hex>`). Every page is that version's
`index.html`; a miss goes to the network; lookups ignore `Vary` (a server's `Vary: Origin` would split each module script). The
development server has no worker.

## Updates

A new version installs beside the old one and waits. `platform/offline.ts` puts it in `useUpdate`; `ui/UpdateNotice.tsx` says so at
the top of the title only (never in a run, nor over another screen's header), with Restart (`skip-waiting`, then a reload) and
Later. The new worker drops the old cache as it takes over, so a page never mixes two versions; another tab whose worker changed
under it reloads once it is out of a run and its result. A page coming back to the front asks for a new version.

## Installing, the screen, the icons

`platform/install.ts` keeps the browser's install prompt (Chrome, Edge, Android) for Settings' row "Play anywhere"; on an iPhone or
iPad the row says Share, then Add to Home Screen; installed, it says so. `platform/awake.ts` holds a screen wake lock while the
screen is `run`, taken again when the page comes back. `public/icons/`: the SVG and the PNGs drawn from it by
`node tools/scripts/icons.mjs` (32, 192, 512, maskable 192 and 512, Apple's 180); `manifest.webmanifest` and `index.html` name them.

## Testing

Project `build` (e2e/playwright.config.ts): the upright phone on a production build, `vite build` into
`.build/e2e-client-s<slot>` and `vite preview` on port `5497 + 10 × DEV_SLOT`; it runs only `*.build.spec.ts`, the other projects
never do. `pnpm e2e` starts only the servers its specs need (`E2E_SERVERS`: `dev`, `build`, both with `--all`); a build spec named
alone runs on `build` (`pnpm e2e offline`). A build has no dev handle: its specs drive the page as a player does.
`offline.build`: after one visit a run plays with the network off, every response from the service worker; a new version (its
`sw.js` rewritten on disk) waits through a run, shows on the title, and takes over whole. Installing on a real Android phone and an
iPhone: M5.G1.
