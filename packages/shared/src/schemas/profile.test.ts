import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, newProfile, Profile, Settings } from './profile';

describe('the settings', () => {
  it('keep a well-formed document', () => {
    expect(Settings.parse({ language: 'hu' })).toEqual({ ...DEFAULT_SETTINGS, language: 'hu' });
    expect(Settings.parse({ language: 'pt-BR' }).language).toBe('pt-BR');
  });

  it('fall back field by field for anything malformed', () => {
    expect(Settings.parse({})).toEqual(DEFAULT_SETTINGS);
    expect(Settings.parse({ language: 42 })).toEqual(DEFAULT_SETTINGS);
    expect(Settings.parse({ language: '<script>' })).toEqual(DEFAULT_SETTINGS);
    const kept = { ...DEFAULT_SETTINGS, music: 0, muted: true, quality: 'low', textSize: 'largest' };
    expect(Settings.parse(kept)).toEqual(kept);
    expect(Settings.parse({ ...kept, effects: 101, motion: 'fast' })).toEqual(kept);
  });
});

describe('the profile', () => {
  it('starts valid and empty', () => {
    expect(Profile.parse(newProfile())).toEqual(newProfile());
  });

  it('survives a malformed setting but not a malformed archive', () => {
    const profile = { ...newProfile(), insight: 12 };
    expect(Profile.parse({ ...profile, settings: { language: 42 } })).toEqual(profile);
    expect(Profile.safeParse({ ...profile, archive: 'gone' }).success).toBe(false);
    expect(Profile.safeParse({ ...profile, insight: -1 }).success).toBe(false);
  });
});
