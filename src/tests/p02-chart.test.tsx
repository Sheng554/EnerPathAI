import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ChartWithTable } from '@/components/evidence/ChartWithTable';
describe('signed lifecycle charts', () => {
  it('renders negative equity outflows below zero using non-negative SVG dimensions', () => {
    const { container } = render(<ChartWithTable title="Cashflow" unit="RM" categories={['Year 0','Year 1']} series={[{key:'cash',label:'Equity',color:'#000',values:[-120000,36181.26]}]} />);
    const bars = Array.from(container.querySelectorAll('rect'));
    expect(bars.every(bar => Number(bar.getAttribute('height')) >= 0)).toBe(true);
    expect(screen.getByText(/Year 0 · Equity/)).toHaveTextContent('-120,000');
    expect(Number(bars[0].getAttribute('y'))).toBeGreaterThan(Number(bars[1].getAttribute('y')));
    expect(container.textContent).toMatch(/-132K/);
  });
});
