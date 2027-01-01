import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

const push = vi.fn();
let params = new URLSearchParams();
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }), useSearchParams: () => params }));

import { FilterBar } from '@/components/FilterBar';

describe('FilterBar', () => {
  beforeEach(() => { params = new URLSearchParams(); push.mockClear(); });

  it('pushes filters to the home path by default', () => {
    render(<FilterBar />);
    fireEvent.click(screen.getByRole('button', { name: '3일' }));
    expect(push).toHaveBeenLastCalledWith('/?period=3');
  });
  it('pushes filters to the given base path and can hide the date mode', () => {
    render(<FilterBar basePath="/japan" allowDateMode={false} />);
    expect(screen.queryByText('날짜로 찾기')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '4일' }));
    expect(push).toHaveBeenLastCalledWith('/japan?period=4');
  });
  it('uses tappable chips, not native selects, and marks the current choice', () => {
    render(<FilterBar basePath="/japan" allowDateMode={false} />);
    expect(document.querySelector('select')).toBeNull();
    expect(screen.getByRole('button', { name: '5일' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: '전체' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('group', { name: '기간' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: '예산' })).toBeInTheDocument();
  });
  it('sets and clears the budget', () => {
    params = new URLSearchParams('period=5&maxPrice=300000');
    render(<FilterBar basePath="/japan" allowDateMode={false} />);
    expect(screen.getByRole('button', { name: '30만 이하' })).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(screen.getByRole('button', { name: '20만 이하' }));
    expect(push).toHaveBeenLastCalledWith('/japan?period=5&maxPrice=200000');
    fireEvent.click(screen.getByRole('button', { name: '전체' }));
    expect(push).toHaveBeenLastCalledWith('/japan?period=5');
  });
});
