import { describe, expect, it } from 'vitest';
import { returnBand } from './visits';

describe('returnBand', () => {
  it('bands days since the last visit', () => {
    expect(returnBand(null, '2026-12-06')).toBe('new');
    expect(returnBand('junk', '2026-12-06')).toBe('new');
    expect(returnBand('2026-12-06', '2026-12-06')).toBe('same day');
    expect(returnBand('2026-12-05', '2026-12-06')).toBe('1 day');
    expect(returnBand('2026-11-30', '2026-12-06')).toBe('2-7 days');
    expect(returnBand('2026-11-10', '2026-12-06')).toBe('8-30 days');
    expect(returnBand('2026-01-01', '2026-12-06')).toBe('30+ days');
    expect(returnBand('2027-01-01', '2026-12-06')).toBe('new');
  });
});
