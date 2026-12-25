import { describe, expect, it } from 'vitest';
import { type InstallEnv, installStateOf } from './install';

const env = (over: Partial<InstallEnv>): InstallEnv => ({
  native: false,
  standalone: false,
  userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/131.0',
  platform: 'Linux armv8l',
  maxTouchPoints: 5,
  ...over,
});

describe('installStateOf', () => {
  it('waits for the prompt where the browser has one', () => {
    expect(installStateOf(env({}))).toBe('none');
  });
  it('explains the Share menu on an iPhone and an iPad', () => {
    expect(
      installStateOf(env({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)', platform: 'iPhone' })),
    ).toBe('manual');
    expect(installStateOf(env({ userAgent: 'Mozilla/5.0 (Macintosh)', platform: 'MacIntel' }))).toBe(
      'manual',
    );
    expect(
      installStateOf(env({ userAgent: 'Mozilla/5.0 (Macintosh)', platform: 'MacIntel', maxTouchPoints: 0 })),
    ).toBe('none');
  });
  it('is installed as an app or in a shell', () => {
    expect(installStateOf(env({ standalone: true }))).toBe('installed');
    expect(installStateOf(env({ native: true }))).toBe('installed');
  });
});
