import { describe, expect, it } from 'vitest';

// A plain script without types: imported by address so the type check does not look for them.
const script = new URL('../../scripts/dev-phone.mjs', import.meta.url).href;
const { isAnotherDevice, lanAddresses, macAdvice, pageUrl, windowsAdvice } = await import(script);

const v4 = (address: string, internal = false) => [{ family: 'IPv4', address, internal }];

describe('pnpm dev:phone', () => {
  it('prefers the home network over virtual machines and skips loopback and link-local', () => {
    const found = lanAddresses({
      'vEthernet (WSL)': v4('172.20.0.1'),
      Loopback: v4('127.0.0.1', true),
      Unplugged: v4('169.254.3.4'),
      'Wi-Fi': v4('192.168.1.20'),
    });
    expect(found.map((a: { address: string }) => a.address)).toEqual(['192.168.1.20', '172.20.0.1']);
  });

  it('opens the title, or the page asked for', () => {
    expect(pageUrl('10.0.0.2', 5490)).toBe('http://10.0.0.2:5490/');
    expect(pageUrl('10.0.0.2', 5490, '?play=first_pool')).toBe('http://10.0.0.2:5490/?play=first_pool');
    expect(pageUrl('10.0.0.2', 5490, '/?gallery')).toBe('http://10.0.0.2:5490/?gallery');
  });

  it('tells a phone from this machine', () => {
    const own = ['192.168.1.20'];
    expect(isAnotherDevice('::ffff:192.168.1.31', own)).toBe(true);
    for (const self of ['127.0.0.1', '::1', '::ffff:127.0.0.1', '::ffff:192.168.1.20', undefined])
      expect(isAnotherDevice(self, own)).toBe(false);
  });

  describe('the Windows firewall', () => {
    const state = (category: string, ...rules: { action: string; profile: string }[]) => ({
      alias: 'Wi-Fi',
      category,
      on: true,
      rules,
    });
    const allow = { action: 'Allow', profile: 'Private' };

    it('says nothing when a rule lets the phone in, or the firewall is off', () => {
      expect(windowsAdvice(state('Private', allow), 5490)).toEqual([]);
      expect(windowsAdvice({ ...state('Public'), on: false }, 5490)).toEqual([]);
    });

    it('on a public network: make it private, then allow the port', () => {
      const text = windowsAdvice(state('Public', { action: 'Block', profile: 'Public' }, allow), 5500).join(
        '\n',
      );
      expect(text).toContain('blocks Node on Public');
      expect(text).toContain('-NetworkCategory Private');
      expect(text).toContain('-LocalPort 5500');
    });

    it('a block beats an allow, and another allow would not help', () => {
      const text = windowsAdvice(state('Private', allow, { action: 'Block', profile: 'Any' }), 5490).join(
        '\n',
      );
      expect(text).toContain('Remove the block');
      expect(text).not.toContain('New-NetFirewallRule');
    });

    it('warns when no rule names the network', () => {
      expect(windowsAdvice(state('Private'), 5490)[0]).toContain('No Windows Firewall rule');
    });
  });

  it('reads the macOS firewall', () => {
    const open = 'Firewall is disabled. (State = 0)\nFirewall has block all state set to disabled.\n';
    const on = 'Firewall is enabled. (State = 1)\nFirewall has block all state set to disabled.\n';
    const all = 'Firewall is enabled. (State = 2)\nFirewall has block all state set to enabled.\n';
    expect(macAdvice(open)).toEqual([]);
    expect(macAdvice(on)[0]).toContain('choose Allow');
    expect(macAdvice(all)[0]).toContain('blocks all');
  });
});
