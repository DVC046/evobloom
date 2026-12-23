# Setting up a machine

## Every clone

1. **Node** 22.12 or newer (24 LTS recommended) and **pnpm 12**: `npm i -g pnpm@12`.
2. **Git** with **Git LFS** (`git lfs install` once per machine): the concept document, imported models and recorded
   audio are LFS files (`.gitattributes`).
3. Clone and install (collaboration.md#the-remote):

   ```bash
   git clone https://<your GitHub user>@github.com/DVC046/evobloom.git
   # a second clone on the same machine: … evobloom2
   cd evobloom
   git config user.name "<you>" && git config user.email "<your address>"
   pnpm install          # also: git hooks, a starting .env, the generated files
   ```

4. Edit `.env`: `DEV_NAME` (your handle), `DEV_SLOT` (0–3, unique on this machine), optional `DEV_LANE` (A–D).
5. Check: `pnpm check:fast`, then `pnpm dev` and open http://localhost:5490 (slot 0), `/?gallery` and `/?lang=qps`.

There is no database and no server before the MVP (ADR 0006): the browser keeps the profile.

## A phone

Touch is first-class. The browser's device view is good for layout; feel needs a real phone.

1. Stop `pnpm dev` (the same port), then `pnpm dev:phone`: the client on the network, its address as a QR code. Another page:
   `pnpm dev:phone "?play=first_pool&perf"`.
2. With the phone on the same Wi-Fi, scan the code with the camera (iPhone and Android) and open the link in Safari or Chrome.
   The terminal says `✔ a device got through` when the phone reaches this machine.

**When the page does not open:**

- **Nothing in the terminal:** the phone does not reach this machine. The same network, not a guest one (they keep devices
  apart), no VPN on either side, mobile data off. More than one address printed: try the others.
- **The Windows firewall:** the script reads its rules and prints what is missing. Usually the network is *Public*, or Node was
  refused once. The commands it prints need an administrator and open the port to the whole network: only on one you trust. On a
  machine or network that a company manages, ask its IT first, or use USB.
- **The macOS firewall:** System Settings → Network → Firewall → Options: allow `node`, and no "Block all incoming connections".
- **iPhone, in Chrome:** Settings → Privacy & Security → Local Network must allow it. Type `http://` when entering the address by hand.
- **A device got through but the page stays blank:** reload once (Vite prepares its modules on the first visit).

Plain http gives the **WebGL 2** renderer: WebGPU needs a secure context (ADR 0007); an iPhone plays that way. **Android by USB**
gives WebGPU and needs no firewall change: enable USB debugging, `adb reverse tcp:5490 tcp:5490` (this slot's port; or
`chrome://inspect/#devices`, *Port forwarding*), then open `http://localhost:5490` on the phone.

## e2e

Uses the installed Google Chrome (real GPU) locally; CI installs Chromium. `pnpm e2e smoke`. The default project is the
upright phone (390 × 844, touch); `--all` adds the small and the sideways phone, the tablet, the desktop and WebGL 2.

## Windows notes

- Keep `C:` from filling: put pnpm's store and `TEMP` on the project's drive.
- Run Vitest and `check:fast` from PowerShell: from Git Bash, tests can fail on `D:/` vs `d:/`.
- Playwright's web servers can outlive a run and hold their ports; the e2e teardown frees them.
- Vite caches a failed import: create a file before importing it while `pnpm dev` runs.
- Never edit client files during an e2e run (Vite reloads and the spec fails).
- Use the editor tool or a script file for multi-line edits: shell heredocs mangle backticks.
- No Python or Blender needed: every tool is Node (gltf-transform, sharp).
