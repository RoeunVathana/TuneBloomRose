import { describe, expect, it } from 'vitest';
import { formatDuration } from './utils';

describe('formatDuration', () => {
  it('formats seconds into mm:ss', () => {
    expect(formatDuration(0)).toBe('0:00');
    expect(formatDuration(18)).toBe('0:18');
    expect(formatDuration(125)).toBe('2:05');
  });

  it('handles invalid inputs gracefully', () => {
    expect(formatDuration(-5)).toBe('0:00');
    expect(formatDuration(Number.NaN)).toBe('0:00');
  });
});
