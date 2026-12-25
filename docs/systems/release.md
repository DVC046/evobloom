# Release

A release is a folder of static files with a name; putting one live, or an older one back, copies it to the host. Built by
M5.D4 (`tools/scripts/release.mjs`); the real host arrives with M5.G1.

| Command | Does |
| ------- | ---- |
| `pnpm release` | `check:fast`, a production build, packed into `releases/<id>/` (gitignored). Refuses uncommitted changes (`--dirty` packs a trial); `--skip-checks` where they just ran (CI) |
| `pnpm release:deploy [id]` | Puts a release live, the newest by default, and notes it in `releases/deploys.json`; `--to <folder>` instead of `releases/live` |
| `pnpm release:deploy --previous` | The rollback: the release that was live before (said twice, it comes back) |
| `pnpm release:serve [id]` | Serves what is live, or one packed release, on port `5493 + 10 × DEV_SLOT` (`--port`), this machine only |

## What is packed

The id is `<version>-<commit>`: the version in `apps/client/package.json`, which the title shows, raised by hand in a commit of its
own. `site/` is what the host serves; `site/release.json` says what is live (id, commit, profile version). `maps/` holds the source
maps, never served: keep them to read a player's stack trace. Packing fails when the service worker's list is not exactly the
files of the site: a missing one would stop every install.

The build takes `VITE_…` settings from the shell, then from this clone's `.env`. `pnpm release` says where
opted-in metrics go (`VITE_METRICS_URL`, metrics.md), or that there are none: read that line before a release for strangers.

## What the host must do

`release:serve` does all of it (`headersFor`), so a problem shows here first:

- HTTPS, at the root of its own domain (paths start with `/`; the service worker needs both).
- Names with a hash (`assets/`, `models/*.glb`) kept for good; everything else `no-cache`, `sw.js` above all: a kept one
  hides new releases.
- Text and models compressed; the right content types (`.webmanifest`, `.glb`); an honest 404, no rewriting to the page.

**A new host** is one entry in `HOSTS`, `(site, target) => void`: the new files first, then `index.html` and `sw.js` last, then the
old files removed, so a player who comes in between gets one whole version. The folder copy refuses a folder that holds
something other than a release. Its keys go in `.env`.

## Rollback

To a player a rollback is one more new version: the quiet notice, Restart, the old files whole (offline.md#updates). A release that raised
`PROFILE_VERSION` cannot be taken back this way: profiles it wrote are `newer` to the old one, which would play unsaved
(host.md#the-browsers-stores). `release:deploy` refuses it; release a fix instead (`--force` if unsaved play is the lesser harm).

## CI and testing

`ci.yml`, run by hand until M5.G1, packs the release after its checks and keeps it 30 days as an artifact; it deploys nothing.
`release.test.ts` (tools/validation) covers packing, deploying, the refusals and the server. `pnpm e2e release`, on a production build:
a player whose profile version 2 wrote visits release A, is given B, then A again by a rollback; each comes whole, the profile migrated and
kept. A and B are the same build under two names, since nothing was released before.
