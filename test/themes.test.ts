import { describe, it, expect } from 'vitest';
import { themes } from '@/data/themes';

describe('themes', () => {
  it('every theme has title, description, valid period', () => {
    for (const t of Object.values(themes)) {
      expect(t.title.length).toBeGreaterThan(0);
      expect(t.description.length).toBeGreaterThan(0);
      expect(t.period).toBeGreaterThanOrEqual(3);
      expect(t.period).toBeLessThanOrEqual(7);
    }
  });
});
