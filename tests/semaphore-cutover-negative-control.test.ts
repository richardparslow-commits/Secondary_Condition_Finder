import { describe, expect, it } from 'vitest';

describe('Semaphore cutover negative control — never merge', () => {
  it('intentionally fails using synthetic values', () => {
    expect('intentional-failure').toBe('expected-success');
  });
});
