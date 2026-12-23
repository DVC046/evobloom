// `pnpm dev:phone [address]` (docs/project/setup.md#a-phone): the game on the local network for a real phone.
// Starts Vite in this process on every interface, prints the page's address as a QR code, says when the
// firewall is in the way and when a phone gets through. `address` opens another page: `"?play=first_pool"`.
// It never changes the firewall: it prints what the person can run.
import { execFile, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { networkInterfaces } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = resolve(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
const client = join(root, 'apps', 'client');
const SETUP = 'docs/project/setup.md#a-phone';
/** With no phone by then, the likely reasons are printed once. */
const PATIENCE_MS = 60_000;

/** This machine's IPv4 addresses on the network, the likeliest first (a home or office LAN before VMs). */
export function lanAddresses(interfaces = networkInterfaces()) {
  const found = [];
  for (const [name, list] of Object.entries(interfaces)) {
    for (const a of list ?? []) {
      if (a.family !== 'IPv4' || a.internal || a.address.startsWith('169.254.')) continue;
      const virtual = /vEthernet|WSL|VirtualBox|VMware|Docker|Hyper-V|Loopback|vbox|utun|tailscale/i.test(
        name,
      );
      const home = /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a.address);
      found.push({ name, address: a.address, rank: (virtual ? 2 : 0) + (home ? 0 : 1) });
    }
  }
  return found.sort((a, b) => a.rank - b.rank);
}

/** The page's address; `page` is what follows the host, with or without its slash. */
export function pageUrl(address, port, page = '') {
  return `http://${address}:${port}/${page.replace(/^\//, '')}`;
}

/** Another device, not this machine through one of its own addresses. */
export function isAnotherDevice(remote, own) {
  const address = (remote ?? '').replace(/^::ffff:/, '');
  return address !== '' && address !== '::1' && !address.startsWith('127.') && !own.includes(address);
}

/**
 * What Windows' firewall does to a phone's connection, as lines to print (none: nothing in the way).
 * `state`: { alias, category, on, rules: [{ action, profile }] }, the enabled inbound rules for Node or the port.
 * A block rule beats every allow rule; with no rule at all Windows blocks, or asks once.
 */
export function windowsAdvice(state, port) {
  if (!state.on) return [];
  const here = state.rules.filter((r) => /any/i.test(r.profile) || r.profile.includes(state.category));
  const blocked = here.some((r) => r.action === 'Block');
  if (!blocked && here.some((r) => r.action === 'Allow')) return [];
  const lines = [
    blocked
      ? `⚠ Windows Firewall blocks Node on ${state.category} networks, and "${state.alias}" is one: a phone will find nothing.`
      : `⚠ No Windows Firewall rule lets a phone in on "${state.alias}" (${state.category}). If Windows asks, allow private networks.`,
  ];
  const isPublic = state.category === 'Public';
  if (isPublic || !blocked) lines.push('  On a network you trust, in PowerShell as administrator:');
  if (isPublic) {
    lines.push(`    Set-NetConnectionProfile -InterfaceAlias '${state.alias}' -NetworkCategory Private`);
  }
  if (isPublic || !blocked) {
    lines.push(
      `    New-NetFirewallRule -DisplayName 'EvoBloom dev ${port}' -Direction Inbound -Protocol TCP -LocalPort ${port} -Profile Private -Action Allow`,
    );
  } else {
    lines.push(
      '  Remove the block for Node in "Windows Defender Firewall with Advanced Security", Inbound Rules.',
    );
  }
  lines.push(`  Or leave the firewall alone and use USB (Android): ${SETUP}`);
  return lines;
}

/** What macOS' firewall does, from `socketfilterfw --getglobalstate --getblockall`. */
export function macAdvice(output) {
  if (
    /block all[^\n]*(enabled|state = 2)|state = 2/i.test(output) &&
    !/block all[^\n]*disabled/i.test(output)
  )
    return [
      '⚠ The macOS firewall blocks all incoming connections: System Settings, Network, Firewall, Options.',
    ];
  if (/state = 1|firewall is enabled/i.test(output))
    return ['· The macOS firewall is on: when it asks about "node", choose Allow.'];
  return [];
}

function output(file, args) {
  return new Promise((done) => {
    execFile(file, args, { encoding: 'utf8', timeout: 20_000, windowsHide: true }, (error, stdout) =>
      done(error ? '' : stdout),
    );
  });
}

/** The firewall's lines for this machine; empty when it is open, or when it cannot be read. */
async function firewallAdvice(address, port) {
  if (process.platform === 'darwin') {
    const tool = '/usr/libexec/ApplicationFirewall/socketfilterfw';
    return macAdvice((await output(tool, ['--getglobalstate'])) + (await output(tool, ['--getblockall'])));
  }
  if (process.platform !== 'win32') return [];
  const script = `
$ErrorActionPreference = 'SilentlyContinue'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$ip = Get-NetIPAddress -IPAddress '${address}' | Select-Object -First 1
$net = Get-NetConnectionProfile -InterfaceIndex $ip.InterfaceIndex | Select-Object -First 1
$category = [string]$net.NetworkCategory -replace 'DomainAuthenticated', 'Domain'
$filters = @(Get-NetFirewallApplicationFilter -Program '${process.execPath.replaceAll("'", "''")}')
$filters += @(Get-NetFirewallPortFilter -Protocol TCP | Where-Object { $_.LocalPort -contains '${port}' })
$rules = @($filters | Get-NetFirewallRule | Where-Object { [string]$_.Enabled -eq 'True' -and [string]$_.Direction -eq 'Inbound' } |
  ForEach-Object { @{ action = [string]$_.Action; profile = [string]$_.Profile } })
$on = [string](Get-NetFirewallProfile -Name $category).Enabled -eq 'True'
@{ alias = [string]$net.InterfaceAlias; category = $category; on = $on; rules = $rules } | ConvertTo-Json -Depth 3 -Compress`;
  const encoded = Buffer.from(script, 'utf16le').toString('base64');
  const text = await output('powershell.exe', ['-NoProfile', '-NonInteractive', '-EncodedCommand', encoded]);
  try {
    const state = JSON.parse(text);
    return state.category ? windowsAdvice(state, port) : [];
  } catch {
    return [];
  }
}

async function main() {
  const gen = spawnSync('pnpm gen', { cwd: root, shell: true, stdio: 'inherit' });
  if (gen.status !== 0) process.exit(gen.status ?? 1);

  // Vite and its config belong to the client; this script only opens it to the network.
  const vitePath = createRequire(join(client, 'package.json')).resolve('vite');
  const { createServer } = await import(pathToFileURL(vitePath).href);
  const { default: QRCode } = await import('qrcode');
  const server = await createServer({ root: client, server: { host: true } });
  const port = server.config.server.port;
  const addresses = lanAddresses();
  const own = addresses.map((a) => a.address);

  const seen = new Set();
  server.httpServer?.on('connection', (socket) => {
    if (!isAnotherDevice(socket.remoteAddress, own) || seen.has(socket.remoteAddress)) return;
    seen.add(socket.remoteAddress);
    console.log(`✔ a device got through: ${socket.remoteAddress.replace(/^::ffff:/, '')}`);
  });

  try {
    await server.listen();
  } catch (error) {
    console.error(`✖ ${error.message}\n  Is \`pnpm dev\` running in this clone? Stop it first.`);
    await server.close();
    process.exit(1);
  }

  const [best, ...others] = addresses;
  if (!best) {
    console.error('✖ no network address: is this machine on Wi-Fi or a cable?');
    await server.close();
    process.exit(1);
  }
  const page = process.argv[2] ?? '';
  const url = pageUrl(best.address, port, page);
  console.log(`\n${await QRCode.toString(url, { type: 'terminal', small: true })}`);
  console.log(`  On a phone on the same network: ${url}   (${best.name})`);
  for (const o of others) console.log(`  or: ${pageUrl(o.address, port, page)}   (${o.name})`);
  console.log(`  Plain http plays WebGL 2; WebGPU on Android goes over USB: ${SETUP}\n`);

  const advice = await firewallAdvice(best.address, port);
  for (const line of advice) console.log(line);
  setTimeout(() => {
    if (seen.size > 0) return;
    console.log(`· No phone yet. The same Wi-Fi, not a guest network, no VPN? The firewall? ${SETUP}`);
  }, PATIENCE_MS).unref();
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await main();
