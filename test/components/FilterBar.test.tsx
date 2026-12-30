import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

const push = vi.fn();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }), useSearchParams: () => new URLSearchParams() }));

import { FilterBar } from '@/components/FilterBar';

describe('FilterBar', () => {
  it('pushes filters to the home path by default', () => {
    render(<FilterBar />);
    fireEvent.change(screen.getByLabelText(/기간/), { target: { value: '3' } });
    expect(push).toHaveBeenLastCalledWith('/?period=3');
  });
  it('pushes filters to the given base path and can hide the date mode', () => {
    render(<FilterBar basePath="/japan" allowDateMode={false} />);
    expect(screen.queryByText('날짜로 찾기')).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/기간/), { target: { value: '4' } });
    expect(push).toHaveBeenLastCalledWith('/japan?period=4');
  });
});
