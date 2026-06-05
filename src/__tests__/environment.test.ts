import { describe, expect, it } from 'vitest';
import { environment } from '../config/environment';

describe('environment', () => {
  it('has sane API timeouts', () => {
    expect(environment.api.timeout).toBeGreaterThan(0);
    expect(environment.api.storyGenerateTimeoutMs).toBeGreaterThanOrEqual(environment.api.timeout);
  });
});
