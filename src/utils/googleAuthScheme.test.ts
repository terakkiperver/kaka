import { describe, expect, it } from 'vitest';
import { googleIosUrlScheme } from './googleAuthScheme';

describe('googleIosUrlScheme', () => {
  it('reverses a standard iOS client id', () => {
    expect(
      googleIosUrlScheme('46822852146-abc.apps.googleusercontent.com')
    ).toBe('com.googleusercontent.apps.46822852146-abc');
  });

  it('returns null for empty or invalid ids', () => {
    expect(googleIosUrlScheme('')).toBeNull();
    expect(googleIosUrlScheme('not-a-google-client')).toBeNull();
  });
});
