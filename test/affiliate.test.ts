import { describe, it, expect, beforeEach } from 'vitest';
import { buildProductLink } from '@/lib/affiliate';

beforeEach(() => { process.env.MRT_MYLINK_ID = '1234567'; });

describe('buildProductLink', () => {
  it('builds offers url with mylink_id and open_in_app', () => {
    const url = new URL(buildProductLink(3000009, 'clk1'));
    expect(url.pathname).toBe('/offers/3000009');
    expect(url.searchParams.get('mylink_id')).toBe('1234567');
    expect(url.searchParams.get('utm_content')).toBe('clk1');
    expect(url.searchParams.get('open_in_app')).toBe('true');
  });
});
