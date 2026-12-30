import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';

const params = { value: new URLSearchParams() };
vi.mock('next/navigation', () => ({ useSearchParams: () => params.value }));

import { BackLink } from '@/components/BackLink';

afterEach(() => { params.value = new URLSearchParams(); });

describe('BackLink', () => {
  it('goes back to the home list by default', () => {
    render(<BackLink />);
    expect(screen.getByRole('link', { name: /목록으로/ })).toHaveAttribute('href', '/');
  });
  it('goes back to the Japan list when opened from it', () => {
    params.value = new URLSearchParams('from=japan');
    render(<BackLink />);
    expect(screen.getByRole('link', { name: /목록으로/ })).toHaveAttribute('href', '/japan');
  });
  it('ignores unknown origins', () => {
    params.value = new URLSearchParams('from=https://evil.example');
    render(<BackLink />);
    expect(screen.getByRole('link', { name: /목록으로/ })).toHaveAttribute('href', '/');
  });
});
